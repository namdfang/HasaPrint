import { BadRequestException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import axios from 'axios';
import FormData from 'form-data';
import { promises as fs } from 'fs';
import createHttpsProxyAgent from 'https-proxy-agent';
import os from 'os';
import path from 'path';
import type { Logger } from 'winston';

import { SystemConfigService } from '../system-config/system-config.service';

type ProxyAgent = ReturnType<typeof createHttpsProxyAgent>;

// Tài khoản orbit mặc định (cặp env ORBIT_USERNAME/ORBIT_PASSWORD gốc). Record orbitUploads cũ
// không có field `account` được tính thuộc tài khoản này.
export const ORBIT_DEFAULT_ACCOUNT = 'main';

// Key system-config: tài khoản orbit đang ACTIVE — mọi lượt đẩy + trạng thái "đã đẩy" đều tính theo tài khoản này.
// SuperAdmin switch trong Tools > Settings, hiệu lực ngay (SystemConfigService tự cập nhật cache).
export const ORBIT_ACTIVE_ACCOUNT_KEY = 'orbit_active_account';

interface OrbitAccount {
  key: string;
  username: string;
  password: string;
}

// Kết quả upload 1 ảnh lên orbit (data trong response).
export interface OrbitUploadedImage {
  id: string;
  imageUrl: string;
  imageName: string; // = filename BỎ đuôi — tên dùng khi lên đơn bên orbit
  thumbnailPath?: string;
  imageDpi?: number;
  imageWidthCm?: number;
  imageHeightCm?: number;
  // Các field dưới đây upload trả về và saveUpload cần gửi lại nguyên vẹn.
  imageWidth?: number;
  imageHeight?: number;
  imageSize?: number;
  imageArea?: number;
  imageFormat?: string;
}

// Kèm raw response gốc (JSON string) để lưu lại cho admin đối chiếu.
export interface OrbitUploadResult {
  image: OrbitUploadedImage;
  raw: string;
}

// Error có đính raw response từ orbit (body JSON hoặc message axios) — caller lưu lại để check.
export class OrbitUploadError extends Error {
  constructor(
    message: string,
    public readonly raw: string,
  ) {
    super(message);
  }
}

// Client hệ thống fulfillment ngoài (host ở env ORBIT_BASE_URL): login lấy token (cache tới gần hết hạn, chỉ login lại khi
// hết hạn/bị từ chối) + upload design/mockup. Upload RẤT chậm (443KB ~ 4.7 phút) -> timeout dài, caller phải chạy nền.
// Multi-account: 'main' từ ORBIT_USERNAME/ORBIT_PASSWORD + tài khoản thêm từ ORBIT_ACCOUNTS; token cache THEO TỪNG
// tài khoản. Caller resolve tài khoản active 1 lần cho cả lượt đẩy rồi truyền accountKey vào uploadImage.
@Injectable()
export class OrbitService {
  constructor(
    private readonly systemConfigService: SystemConfigService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  private tokens = new Map<string, { value: string; expiresAt: number }>();

  // Proxy Mỹ để upload nhanh hơn (route VN -> orbit/Tencent COS rất chậm). Xoay vòng khi proxy hiện tại lỗi.
  private proxyAgents: ProxyAgent[] | null = null;

  private proxyIndex = 0;

  private get config() {
    return {
      baseUrl: (process.env.ORBIT_BASE_URL || '').replace(/\/+$/, ''),
      // Danh sách proxy dạng "host:port:user:pass" phân tách bằng dấu phẩy (ORBIT_PROXIES). Rỗng = kết nối trực tiếp.
      proxies: (process.env.ORBIT_PROXIES || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
  }

  // Danh sách tài khoản: 'main' (ORBIT_USERNAME/ORBIT_PASSWORD) + tài khoản thêm từ env ORBIT_ACCOUNTS
  // (JSON: [{"key":"acc2","username":"...","password":"..."}]). Key trùng -> giữ tài khoản khai báo trước.
  private accounts(): OrbitAccount[] {
    const list: OrbitAccount[] = [
      {
        key: ORBIT_DEFAULT_ACCOUNT,
        username: process.env.ORBIT_USERNAME || '',
        password: process.env.ORBIT_PASSWORD || '',
      },
    ];

    try {
      const extras = JSON.parse(process.env.ORBIT_ACCOUNTS || '[]') as Array<Partial<OrbitAccount>>;

      for (const item of Array.isArray(extras) ? extras : []) {
        if (item?.key && item?.username && item?.password && !list.some((a) => a.key === item.key)) {
          list.push({ key: String(item.key), username: String(item.username), password: String(item.password) });
        }
      }
    } catch {
      // ORBIT_ACCOUNTS sai định dạng JSON -> chỉ còn tài khoản main
    }

    return list;
  }

  accountKeys(): string[] {
    return this.accounts().map((a) => a.key);
  }

  private accountByKey(key: string): OrbitAccount {
    const account = this.accounts().find((a) => a.key === key);

    if (!account) {
      throw new InternalServerErrorException(`Không có tài khoản orbit '${key}' trong cấu hình (env ORBIT_ACCOUNTS)`);
    }

    return account;
  }

  // Tài khoản đang active (system-config) — thiếu/không còn trong env thì rơi về 'main'.
  async resolveActiveAccountKey(): Promise<string> {
    const active = await this.systemConfigService.get<string>(ORBIT_ACTIVE_ACCOUNT_KEY, ORBIT_DEFAULT_ACCOUNT);

    return active && this.accountKeys().includes(active) ? active : ORBIT_DEFAULT_ACCOUNT;
  }

  async setActiveAccountKey(key: string): Promise<string> {
    if (!this.accountKeys().includes(key)) {
      throw new BadRequestException(`Tài khoản orbit '${key}' không tồn tại trong cấu hình`);
    }

    await this.systemConfigService.set(
      ORBIT_ACTIVE_ACCOUNT_KEY,
      key,
      'Tài khoản orbit đang active: mọi lượt đẩy design + trạng thái "đã đẩy" tính theo tài khoản này',
    );

    return key;
  }

  // Agent proxy theo offset (worker song song truyền offset khác nhau -> mỗi luồng 1 proxy, tận dụng tối đa vì
  // tốc độ orbit bị cap THEO TỪNG KẾT NỐI). undefined = không cấu hình proxy -> đi trực tiếp.
  private agentAt(offset: number): ProxyAgent | undefined {
    if (this.proxyAgents === null) {
      this.proxyAgents = this.config.proxies.map((raw) => {
        const [host, port, user, pass] = raw.split(':');

        return createHttpsProxyAgent(`http://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}`);
      });
    }

    if (this.proxyAgents.length === 0) {
      return undefined;
    }

    return this.proxyAgents[(this.proxyIndex + offset) % this.proxyAgents.length];
  }

  // Proxy hiện tại lỗi -> dịch cả dãy sang proxy kế tiếp cho các request sau.
  private rotateProxy(): void {
    if (this.proxyAgents && this.proxyAgents.length > 1) {
      this.proxyIndex += 1;
    }
  }

  // Options mạng chung: đi qua proxy theo offset nếu có (proxy:false để axios không tự đọc env HTTP_PROXY).
  private networkOptions(offset = 0): { httpsAgent?: ProxyAgent; proxy: false } {
    return { httpsAgent: this.agentAt(offset), proxy: false };
  }

  private static readonly DEBUG_CURL_TEMP_TTL_MS = 60 * 60 * 1000; // 1h — đủ để copy lệnh curl chạy tay

  private static readonly COMMON_HEADERS = {
    Accept: 'application/json, text/plain, */*',
    'X-Requested-With': 'XMLHttpRequest',
    'X-Time-Zone': 'UTC+8',
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36',
  };

  // Bật bằng env ORBIT_LOG_CURL=true -> mỗi lượt login/upload/saveUpload log ra nguyên lệnh curl (host, headers,
  // path file tạm) để chạy tay trên VPS, so tốc độ với lượt app gọi (tìm nguyên nhân chậm: network hay server orbit).
  // Token/password orbit sẽ lộ trong log winston -> chỉ bật tạm lúc debug rồi tắt lại.
  private get debugCurlEnabled(): boolean {
    return process.env.ORBIT_LOG_CURL === 'true';
  }

  private static shQuote(value: string): string {
    return `'${value.replace(/'/g, `'\\''`)}'`;
  }

  private logLoginCurl(url: string, account: OrbitAccount): void {
    if (!this.debugCurlEnabled) {
      return;
    }

    const curl = [
      'curl -X POST',
      OrbitService.shQuote(url),
      '-H',
      OrbitService.shQuote('Content-Type: application/json'),
      '-d',
      OrbitService.shQuote(JSON.stringify({ username: account.username, password: account.password, clientId: 'WEB' })),
    ].join(' ');

    this.logger.info({ message: 'ORBIT_DEBUG_CURL login', curl });
  }

  // Dọn rác lazy (gọi mỗi lần ghi file debug mới, không cần timer) — tránh quên tắt ORBIT_LOG_CURL làm
  // /tmp/orbit-debug phình vô hạn (mỗi lượt đẩy ghi 1 ảnh gốc ~50-65MB, đã từng gây đầy đĩa VPS 25GB).
  private async cleanupDebugCurlTemp(dir: string): Promise<void> {
    try {
      const entries = await fs.readdir(dir);
      const now = Date.now();

      await Promise.all(
        entries.map(async (name) => {
          const filePath = path.join(dir, name);
          const stat = await fs.stat(filePath).catch(() => null);

          if (stat && now - stat.mtimeMs > OrbitService.DEBUG_CURL_TEMP_TTL_MS) {
            await fs.unlink(filePath).catch(() => void 0);
          }
        }),
      );
    } catch {
      // dir chưa tồn tại -> không có gì để dọn
    }
  }

  // Ghi buffer ra file tạm (curl -F cần path thật) rồi log lệnh curl upload tương ứng.
  private async logUploadCurl(url: string, token: string, buffer: Buffer, fileName: string): Promise<void> {
    if (!this.debugCurlEnabled) {
      return;
    }

    try {
      const dir = path.join(os.tmpdir(), 'orbit-debug');
      await fs.mkdir(dir, { recursive: true });
      await this.cleanupDebugCurlTemp(dir);
      const filePath = path.join(dir, `${Date.now()}-${fileName}`);
      await fs.writeFile(filePath, buffer);

      const curl = [
        'curl -X POST',
        OrbitService.shQuote(url),
        '-H',
        OrbitService.shQuote(`Authorization: ${token}`),
        '-H',
        OrbitService.shQuote('X-Requested-With: XMLHttpRequest'),
        '-H',
        OrbitService.shQuote('Accept: application/json, text/plain, */*'),
        '-F',
        OrbitService.shQuote(`file=@${filePath};type=image/png`),
      ].join(' ');

      this.logger.info({ message: 'ORBIT_DEBUG_CURL upload', curl, filePath, fileSize: buffer.length });
    } catch (error) {
      this.logger.info({ message: 'ORBIT_DEBUG_CURL upload log thất bại', error: (error as Error).message });
    }
  }

  private logSaveUploadCurl(url: string, token: string, body: unknown): void {
    if (!this.debugCurlEnabled) {
      return;
    }

    const curl = [
      'curl -X POST',
      OrbitService.shQuote(url),
      '-H',
      OrbitService.shQuote(`Authorization: ${token}`),
      '-H',
      OrbitService.shQuote('Content-Type: application/json'),
      '-d',
      OrbitService.shQuote(JSON.stringify(body)),
    ].join(' ');

    this.logger.info({ message: 'ORBIT_DEBUG_CURL saveUpload', curl });
  }

  private async login(account: OrbitAccount): Promise<string> {
    const { baseUrl } = this.config;

    if (!baseUrl) {
      throw new InternalServerErrorException('ORBIT_BASE_URL is not configured');
    }

    if (!account.username || !account.password) {
      throw new InternalServerErrorException(`Chưa cấu hình username/password cho tài khoản orbit '${account.key}'`);
    }

    this.logLoginCurl(`${baseUrl}/auth/api/auth/login`, account);

    const { data } = await axios.post(
      `${baseUrl}/auth/api/auth/login`,
      { username: account.username, password: account.password, clientId: 'WEB' },
      {
        headers: { ...OrbitService.COMMON_HEADERS, 'Content-Type': 'application/json', Origin: baseUrl, Referer: `${baseUrl}/` },
        timeout: 30_000,
        ...this.networkOptions(),
      },
    );

    if (!data?.successful || !data?.data?.token) {
      throw new InternalServerErrorException(`Orbit login thất bại (${account.key}): ${data?.message || 'unknown'}`);
    }

    // Trừ 60s an toàn để không dùng token sát giờ hết hạn.
    const token = { value: data.data.token, expiresAt: Date.now() + (Number(data.data.expire || 86_400) - 60) * 1000 };
    this.tokens.set(account.key, token);

    return token.value;
  }

  private async getToken(account: OrbitAccount): Promise<string> {
    const token = this.tokens.get(account.key);

    if (token && Date.now() < token.expiresAt) {
      return token.value;
    }

    return await this.login(account);
  }

  // Host API funds (trade/orderFunds) — tách riêng với host upload (ORBIT_BASE_URL) vì khác subdomain.
  private get fundsBaseUrl(): string {
    return (process.env.ORBIT_FUNDS_BASE_URL || this.config.baseUrl).replace(/\/+$/, '');
  }

  // Date -> 'YYYY-MM-DD HH:mm:ss' theo wall-clock UTC+8 (orbit dùng X-Time-Zone: UTC+8).
  private static fmtOrbitTime(date: Date): string {
    return new Date(date.getTime() + 8 * 3_600_000).toISOString().slice(0, 19).replace('T', ' ');
  }

  // Lấy base cost (realTotalAmount) nhiều đơn orbit theo platformOid (= externalId đơn HasaPrint) trong khoảng
  // [from, to]. Dùng lại token login hiện có (getToken), gọi sang host funds. Trả Map platformOid -> realTotalAmount.
  // platformOidList nhận tối đa ~100 id/lần (pageSize 100) nên caller nên chunk ≤ 100.
  async fetchOrderFundsByPlatformOids(
    accountKey: string,
    platformOids: string[],
    from: Date,
    to: Date,
  ): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    const ids = [...new Set(platformOids.filter(Boolean))];

    if (ids.length === 0) {
      return result;
    }

    const token = await this.getToken(this.accountByKey(accountKey));
    const url = `${this.fundsBaseUrl}/trade/orderFunds/funds/pageList`;
    const startTime = OrbitService.fmtOrbitTime(from);
    const endTime = OrbitService.fmtOrbitTime(to);
    const headers = {
      ...OrbitService.COMMON_HEADERS,
      'Content-Type': 'application/json',
      Authorization: token,
      Origin: this.fundsBaseUrl,
      Referer: `${this.fundsBaseUrl}/`,
    };

    const pageSize = 100;
    let pageIndex = 1;
    let pages = 1;

    do {
      const body = {
        time: [startTime, endTime],
        startTime,
        endTime,
        platformOidList: ids,
        orderType: 2,
        pageIndex,
        pageSize,
      };
      // eslint-disable-next-line no-await-in-loop
      const { data } = await axios.post(url, body, { headers, timeout: 30_000, ...this.networkOptions() });

      if (!data?.successful) {
        throw new InternalServerErrorException(
          `Orbit funds pageList lỗi (${accountKey}): ${data?.message || 'unknown'}`,
        );
      }

      const records: Array<{ platformOid?: string; realTotalAmount?: number }> = data?.data?.records || [];

      for (const rec of records) {
        if (!rec?.platformOid) {
          continue;
        }

        const amount = Number(rec.realTotalAmount) || 0;
        result.set(rec.platformOid, (result.get(rec.platformOid) || 0) + amount);
      }

      pages = Number(data?.data?.pages) || 1;
      pageIndex += 1;
    } while (pageIndex <= pages);

    return result;
  }

  // Raw body từ 1 lỗi bất kỳ (response HTTP lỗi của axios, hoặc message mạng/timeout).
  private static rawFromError(error: unknown): string {
    if (error instanceof OrbitUploadError) {
      return error.raw;
    }

    const body = (error as { response?: { data?: unknown } })?.response?.data;

    if (body !== undefined) {
      try {
        return typeof body === 'string' ? body : JSON.stringify(body);
      } catch {
        // body không stringify được -> rơi xuống message
      }
    }

    return (error as Error)?.message ?? 'unknown error';
  }

  private async doUpload(
    buffer: Buffer,
    fileName: string,
    token: string,
    proxyOffset = 0,
    signal?: AbortSignal,
  ): Promise<OrbitUploadResult> {
    const form = new FormData();
    form.append('file', buffer, { filename: fileName, contentType: 'image/png' });

    const uploadUrl = `${this.config.baseUrl}/trade/online/trade/limited/upload?maxHeight=100&maxWidth=80&checkTransparent=false&duplicateCheck=true&mustExists=false`;

    await this.logUploadCurl(uploadUrl, token, buffer, fileName);

    const { data } = await axios.post(uploadUrl, form, {
      headers: {
        ...OrbitService.COMMON_HEADERS,
        ...form.getHeaders(),
        Authorization: token,
        Referer: `${this.config.baseUrl}/`,
      },
      timeout: 30 * 60_000, // 30 phút — upload sang orbit cực chậm
      maxBodyLength: Number.POSITIVE_INFINITY,
      maxContentLength: Number.POSITIVE_INFINITY,
      signal, // hủy đẩy -> abort ngay request đang chạy
      ...this.networkOptions(proxyOffset),
    });

    const raw = JSON.stringify(data ?? null);

    if (!data?.successful || !data?.data?.successFlag || !data?.data?.imageUrl) {
      throw new OrbitUploadError(
        `Orbit upload thất bại (${fileName}): ${data?.data?.errorMsg || data?.message || 'unknown'}`,
        raw,
      );
    }

    return { image: data.data as OrbitUploadedImage, raw };
  }

  // saveUpload: bước BẮT BUỘC sau upload — upload chỉ đưa file vào vùng tạm COS (manufacture/), phải save thì
  // ảnh mới thực sự có trong thư viện orbit (search/lên đơn được). Body = mảng field lấy nguyên từ response upload.
  private async doSaveUpload(
    image: OrbitUploadedImage,
    token: string,
    proxyOffset = 0,
    signal?: AbortSignal,
  ): Promise<string> {
    const saveUrl = `${this.config.baseUrl}/trade/online/trade/saveUpload`;
    const saveBody = [
      {
        imageCode: image.imageName,
        imageName: image.imageName,
        imageUrl: image.imageUrl,
        imageWidth: image.imageWidth,
        imageHeight: image.imageHeight,
        imageSize: image.imageSize,
        imageDpi: image.imageDpi,
        imageArea: image.imageArea,
        imageFormat: image.imageFormat,
        imageFolderId: '-1',
        successFlag: true,
        imageSourceUrl: image.imageUrl,
        thumbnailPath: image.thumbnailPath,
        scaleStatus: '1',
      },
    ];

    this.logSaveUploadCurl(saveUrl, token, saveBody);

    const { data } = await axios.post(saveUrl, saveBody, {
      headers: {
        ...OrbitService.COMMON_HEADERS,
        'Content-Type': 'application/json',
        Authorization: token,
        Origin: this.config.baseUrl,
        Referer: `${this.config.baseUrl}/`,
      },
      timeout: 60_000,
      signal,
      ...this.networkOptions(proxyOffset),
    });

    const raw = JSON.stringify(data ?? null);

    if (!data?.successful) {
      throw new OrbitUploadError(
        `Orbit saveUpload thất bại (${image.imageName}): ${data?.message || data?.errorCode || 'unknown'}`,
        raw,
      );
    }

    return raw;
  }

  private static safeParse(raw: string): unknown {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }

  // Gộp raw response của 2 bước upload + save vào 1 JSON để admin đối chiếu cả hai.
  private static combineRaw(uploadRaw: string, saveRaw: string): string {
    return JSON.stringify({ upload: OrbitService.safeParse(uploadRaw), save: OrbitService.safeParse(saveRaw) });
  }

  private async uploadWithRetry(
    account: OrbitAccount,
    buffer: Buffer,
    fileName: string,
    proxyOffset = 0,
    signal?: AbortSignal,
  ): Promise<OrbitUploadResult> {
    const token = await this.getToken(account);

    try {
      return await this.doUpload(buffer, fileName, token, proxyOffset, signal);
    } catch (firstError) {
      if (signal?.aborted) {
        throw firstError; // bị hủy chủ động -> không retry
      }

      try {
        this.rotateProxy(); // lỗi có thể do proxy chết/chậm -> đổi proxy trước khi thử lại
        const freshToken = await this.login(account);

        return await this.doUpload(buffer, fileName, freshToken, proxyOffset, signal);
      } catch (error) {
        throw error instanceof OrbitUploadError
          ? error
          : new OrbitUploadError(
              `Orbit upload thất bại (${fileName}): ${(error as Error).message}`,
              OrbitService.rawFromError(error),
            );
      }
    }
  }

  // Đẩy 1 ảnh lên orbit trọn vẹn = upload (retry 1 lần, xoay proxy + login lại) + saveUpload (retry 1 lần).
  // CHỈ khi cả hai bước thành công mới trả về — saveUpload fail thì coi như CHƯA có trên hệ thống orbit.
  // accountKey: tài khoản orbit đích (caller resolve tài khoản active 1 lần cho cả lượt đẩy rồi truyền vào).
  // proxyOffset: worker song song truyền index để mỗi luồng đi 1 proxy khác nhau. Lỗi cuối luôn là OrbitUploadError kèm raw.
  // signal: abort -> hủy ngay request đang chạy (nút "Hủy đẩy").
  async uploadImage(
    accountKey: string,
    buffer: Buffer,
    fileName: string,
    proxyOffset = 0,
    signal?: AbortSignal,
  ): Promise<OrbitUploadResult> {
    const account = this.accountByKey(accountKey);
    const uploaded = await this.uploadWithRetry(account, buffer, fileName, proxyOffset, signal);

    let saveRaw: string;

    try {
      saveRaw = await this.doSaveUpload(uploaded.image, await this.getToken(account), proxyOffset, signal);
    } catch (firstError) {
      if (signal?.aborted) {
        throw firstError;
      }

      try {
        this.rotateProxy();
        saveRaw = await this.doSaveUpload(uploaded.image, await this.login(account), proxyOffset, signal);
      } catch (error) {
        throw new OrbitUploadError(
          error instanceof OrbitUploadError
            ? error.message
            : `Orbit saveUpload thất bại (${fileName}): ${(error as Error).message}`,
          OrbitService.combineRaw(uploaded.raw, OrbitService.rawFromError(error)),
        );
      }
    }

    return { image: uploaded.image, raw: OrbitService.combineRaw(uploaded.raw, saveRaw) };
  }
}
