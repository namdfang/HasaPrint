import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { BadRequestException, Injectable } from '@nestjs/common';
import axios from 'axios';
import type { IFile } from 'core';
import type {
  ResImage,
  StudioAi,
  StudioAiResult,
  StudioMeta,
  StudioPush,
  StudioRender,
  StudioRenderResult,
  StudioSettings,
} from 'shared';
import { ImageType, myNanoid, StudioSettingsZod } from 'shared';
import sharp from 'sharp';

import { ApiConfigService } from '@/shared/services';

import { UploadService } from '../upload/upload.service';
import type { UserDocument } from '../user/user.entity';

const execFileAsync = promisify(execFile);

// Bộ dựng ảnh dùng chung với script CLI + Studio local (apps/api/scripts/catalog-studio/build.js). API luôn chạy với cwd = apps/api.
interface IStudioRenderer {
  renderBranded: (
    spec: Omit<StudioSettings, 'rembgModel' | 'removeBackground'>,
    cutout: Buffer,
    options?: { original?: boolean },
  ) => Promise<Buffer>;
  renderClean: (cutout: Buffer) => Promise<Buffer>;
  removeBackground: (input: string, output: string, model: string) => Promise<void>;
  iconExists: (name: string) => boolean;
  ICONS: string[];
  MODELS: string[];
  REMBG_BIN: string;
}

const WORK_DIR = path.join(os.tmpdir(), 'hasaprint-studio');
const CACHE_TTL_MS = 3 * 24 * 60 * 60 * 1000;
const PROBE_TTL_MS = 5 * 60 * 1000;
const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';
const CLAUDE_MODEL = process.env.STUDIO_MODEL || 'sonnet';
const CLAUDE_TIMEOUT_MS = 4 * 60 * 1000;

const sha1 = (data: Buffer | string) => createHash('sha1').update(data).digest('hex');
const toDataUrl = (buf: Buffer, mime: string) => `data:${mime};base64,${buf.toString('base64')}`;
const fromDataUrl = (url: string) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const toJpeg = (buf: Buffer) => sharp(buf).jpeg({ quality: 90 }).toBuffer();

// Dựng ảnh chuẩn từ ảnh phôi ngay trong trang Edit Product (SuperAdmin): tách nền (rembg) → khung thương hiệu + nền trơn
// → xem trước → đẩy ảnh đạt lên R2 thành ProductImage. Nhờ Claude chỉ có khi máy chạy API có Claude Code CLI (thường là local).
@Injectable()
export class CatalogStudioService {
  private renderer?: IStudioRenderer;

  private probes = new Map<string, { ok: boolean; at: number }>();

  private lastCleanup = 0;

  constructor(
    private readonly uploadService: UploadService,
    private readonly configService: ApiConfigService,
  ) {}

  private getRenderer(): IStudioRenderer {
    if (!this.renderer) {
      const file = path.resolve(process.cwd(), 'scripts/catalog-studio/build.js');

      if (!fs.existsSync(file)) {
        throw new BadRequestException(`Không thấy bộ dựng ảnh ${file}`);
      }

      // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
      this.renderer = require(file) as IStudioRenderer;
    }

    return this.renderer;
  }

  private async probe(key: string, bin: string, args: string[]): Promise<boolean> {
    const cached = this.probes.get(key);

    if (cached && Date.now() - cached.at < PROBE_TTL_MS) {
      return cached.ok;
    }

    let ok: boolean;

    try {
      await execFileAsync(bin, args, { windowsHide: true, timeout: 20_000, shell: process.platform === 'win32' });
      ok = true;
    } catch {
      ok = false;
    }

    this.probes.set(key, { ok, at: Date.now() });

    return ok;
  }

  async getMeta(): Promise<StudioMeta> {
    const r = this.getRenderer();
    const [rembg, claude] = await Promise.all([
      this.probe('rembg', r.REMBG_BIN, ['--help']),
      this.probe('claude', CLAUDE_BIN, ['--version']),
    ]);

    return { icons: r.ICONS, models: r.MODELS, rembg, claude };
  }

  private cleanupWorkDir() {
    fs.mkdirSync(WORK_DIR, { recursive: true });

    if (Date.now() - this.lastCleanup < 60 * 60 * 1000) {
      return;
    }

    this.lastCleanup = Date.now();

    for (const name of fs.readdirSync(WORK_DIR)) {
      const file = path.join(WORK_DIR, name);

      try {
        if (Date.now() - fs.statSync(file).mtimeMs > CACHE_TTL_MS) {
          fs.rmSync(file, { recursive: true, force: true });
        }
      } catch {
        // file đang được dùng ở request khác — để lần sau dọn
      }
    }
  }

  // Ảnh nguồn: data URL (ảnh chọn từ máy) hoặc link ảnh sản phẩm trên CDN của hệ thống.
  private async loadSource(source: string): Promise<Buffer> {
    if (source.startsWith('data:')) {
      return fromDataUrl(source);
    }

    const allowed = new Set(['cdn.hasaprint.com']);

    try {
      allowed.add(new URL(this.configService.cdn.url).host);
    } catch {
      // CDN_URL chưa cấu hình — chỉ cho cdn.hasaprint.com
    }

    const url = new URL(source);

    if (url.protocol !== 'https:' || !allowed.has(url.host)) {
      throw new BadRequestException('Chỉ dựng từ ảnh trên CDN của HasaPrint hoặc ảnh chọn từ máy');
    }

    const cacheFile = path.join(WORK_DIR, `url-${sha1(source)}`);

    if (fs.existsSync(cacheFile)) {
      return fs.readFileSync(cacheFile);
    }

    const resp = await axios.get(source, {
      responseType: 'arraybuffer',
      timeout: 30_000,
      maxContentLength: 30 * 1024 * 1024,
    });
    const buf = Buffer.from(resp.data as ArrayBuffer);
    fs.writeFileSync(cacheFile, buf);

    return buf;
  }

  // Ảnh đã trong suốt (PNG tách nền sẵn) thì dùng luôn, không cần rembg.
  private async getCutout(source: Buffer, model: string): Promise<Buffer> {
    const key = sha1(source);
    const cutoutFile = path.join(WORK_DIR, `cut-${key}-${model}.png`);

    if (fs.existsSync(cutoutFile)) {
      return fs.readFileSync(cutoutFile);
    }

    const img = sharp(source);
    const meta = await img.metadata();

    if (!meta.width || !meta.height) {
      throw new BadRequestException('Không đọc được ảnh nguồn');
    }

    if (meta.hasAlpha) {
      const { channels } = await img.stats();

      if (channels[3] && channels[3].min < 250) {
        return sharp(source).png().toBuffer();
      }
    }

    const r = this.getRenderer();

    if (!(await this.probe('rembg', r.REMBG_BIN, ['--help']))) {
      throw new BadRequestException(
        'Máy chủ chưa cài rembg để tách nền. Cài rembg (xem catalog-studio/README.md) hoặc dùng ảnh PNG đã tách nền sẵn.',
      );
    }

    const inputFile = path.join(WORK_DIR, `src-${key}.png`);
    await sharp(source).rotate().png().toFile(inputFile);

    try {
      await r.removeBackground(inputFile, cutoutFile, model);
    } catch (error) {
      throw new BadRequestException(`Tách nền thất bại: ${(error as Error).message.slice(0, 300)}`);
    }

    return fs.readFileSync(cutoutFile);
  }

  async render(dto: StudioRender): Promise<StudioRenderResult> {
    this.cleanupWorkDir();
    const r = this.getRenderer();
    const { badges, madeIn, layout, rembgModel, removeBackground } = dto.settings;
    const badIcon = badges.find((b) => !r.iconExists(b.icon));

    if (badIcon) {
      throw new BadRequestException(`Icon "${badIcon.icon}" không có trong Phosphor`);
    }

    const source = await this.loadSource(dto.source);

    // Tắt tách nền: ghép nguyên ảnh gốc vào khung, không bóng đổ, không dựng ảnh nền trơn
    if (!removeBackground) {
      const thumbnail = await r.renderBranded({ badges, madeIn, layout }, source, { original: true });
      return { thumbnail: toDataUrl(await toJpeg(thumbnail), 'image/jpeg'), clean: null };
    }

    const cutout = await this.getCutout(source, rembgModel);
    const [thumbnail, clean] = await Promise.all([
      r.renderBranded({ badges, madeIn, layout }, cutout),
      r.renderClean(cutout),
    ]);

    return {
      thumbnail: toDataUrl(await toJpeg(thumbnail), 'image/jpeg'),
      clean: toDataUrl(await toJpeg(clean), 'image/jpeg'),
    };
  }

  async ai(dto: StudioAi): Promise<StudioAiResult> {
    if (!(await this.probe('claude', CLAUDE_BIN, ['--version']))) {
      throw new BadRequestException(
        'Máy chạy API không có Claude Code CLI — chỉ dùng được "Nhờ Claude" khi chạy local.',
      );
    }

    this.cleanupWorkDir();
    const source = await this.loadSource(dto.source);
    const jobDir = path.join(WORK_DIR, `ai-${myNanoid(10)}`);
    fs.mkdirSync(jobDir, { recursive: true });
    await sharp(source).rotate().resize(1200, 1200, { fit: 'inside' }).png().toFile(path.join(jobDir, 'source.png'));

    const { ICONS } = this.getRenderer();
    const prompt = [
      'Bạn chỉnh thông số dựng ảnh đại diện sản phẩm HasaPrint. Ảnh 1200×1200: logo trái trên, nhãn MADE IN phải trên,',
      '3 thẻ ở cột trái, sản phẩm đứng trên vòm xanh bên phải.',
      'Dùng Read xem ảnh phôi ./source.png nếu cần. Không sửa file nào.',
      `Sản phẩm: ${dto.title || '(chưa có tên)'}`,
      dto.description ? `Mô tả (HTML): ${dto.description.slice(0, 4000)}` : '',
      `Thông số hiện tại (JSON): ${JSON.stringify(dto.settings)}`,
      'Quy tắc:',
      `- badges: đúng 3 thẻ; icon chọn trong: ${ICONS.join(', ')}.`,
      '- Chữ thẻ IN HOA tiếng Anh, line1 ≤ 15 ký tự, line2 ≤ 18 ký tự. Thẻ 3 là số ngày sản xuất, giữ nguyên.',
      '- layout.scale 0.5–1.3 (cỡ sản phẩm), layout.offsetX/offsetY −300..300 px (dương = sang phải/xuống).',
      '- rembgModel: isnet-general-use | u2net | birefnet-general | silueta (đổi khi tách nền xấu).',
      '- Không bịa thông số kỹ thuật không thấy trên ảnh/mô tả.',
      `Yêu cầu của người dùng: ${dto.prompt}`,
      'Trả lời DUY NHẤT một khối JSON, không kèm chữ nào khác: {"settings": <toàn bộ thông số mới>, "message": "<1–2 câu tiếng Việt nói đã đổi gì>"}',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const raw = await this.runClaude(prompt, jobDir);
      const match = raw.match(/{[\S\s]*}/);

      if (!match) {
        throw new BadRequestException(`Claude không trả JSON: ${raw.slice(0, 300)}`);
      }

      const parsed = JSON.parse(match[0]) as { settings?: unknown; message?: unknown };
      const settings = StudioSettingsZod.safeParse(parsed.settings);

      if (!settings.success) {
        throw new BadRequestException(`Claude trả thông số không hợp lệ: ${settings.error.message.slice(0, 300)}`);
      }

      // Thẻ 3 luôn do form tính từ số ngày sản xuất; bật/tắt tách nền do người dùng chọn
      settings.data.badges[2] = dto.settings.badges[2];
      settings.data.removeBackground = dto.settings.removeBackground;

      return { settings: settings.data, message: typeof parsed.message === 'string' ? parsed.message : 'Đã cập nhật.' };
    } finally {
      fs.rmSync(jobDir, { recursive: true, force: true });
    }
  }

  private runClaude(prompt: string, cwd: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const args = [
        '-p',
        '--model',
        CLAUDE_MODEL,
        '--output-format',
        'json',
        '--allowedTools',
        'Read',
        '--disallowedTools',
        'Bash',
        'Edit',
        'Write',
      ];
      const child = spawn(CLAUDE_BIN, args, { cwd, windowsHide: true, shell: process.platform === 'win32' });
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => child.kill(), CLAUDE_TIMEOUT_MS);
      child.stdout.on('data', (d: Buffer) => {
        stdout += d.toString();
      });
      child.stderr.on('data', (d: Buffer) => {
        stderr += d.toString();
      });
      child.on('error', (e) => {
        clearTimeout(timer);
        reject(new BadRequestException(`Không chạy được Claude Code: ${e.message}`));
      });
      child.on('close', (code) => {
        clearTimeout(timer);

        try {
          const json = JSON.parse(stdout) as { result?: string; is_error?: boolean };

          if (json.is_error) {
            reject(new BadRequestException(`Claude báo lỗi: ${(json.result || '').slice(0, 300)}`));
          } else {
            resolve(json.result || '');
          }
        } catch {
          reject(new BadRequestException((stderr || stdout || `Claude thoát với mã ${code}`).slice(0, 500)));
        }
      });
      child.stdin.end(prompt);
    });
  }

  async push(user: UserDocument, dto: StudioPush): Promise<ResImage[]> {
    return Promise.all(dto.images.map((dataUrl) => this.pushOne(user, dataUrl)));
  }

  private async pushOne(user: UserDocument, dataUrl: string): Promise<ResImage> {
    const buffer = await sharp(fromDataUrl(dataUrl))
      .flatten({ background: '#ffffff' })
      .resize(1200, 1200, { fit: 'contain', background: '#ffffff' })
      .withMetadata({ density: 72 })
      .jpeg({ quality: 92 })
      .toBuffer();
    const file: IFile = {
      encoding: '7bit',
      buffer,
      fieldname: 'file',
      mimetype: 'image/jpeg',
      originalname: `studio-${myNanoid(10)}.jpg`,
      size: buffer.byteLength,
    };

    return this.uploadService.uploadImage(ImageType.ProductImage, file, user);
  }
}
