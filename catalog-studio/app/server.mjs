// Catalog Studio — giao diện local để tạo/sửa sản phẩm từ ảnh phôi, xem ảnh dựng ngay, nhờ Claude Code sửa theo prompt.
// Chạy: pnpm studio  (hoặc node catalog-studio/app/server.mjs) → http://localhost:2010. Chỉ nghe 127.0.0.1.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
const STUDIO = path.resolve(APP_DIR, '..');
const ROOT = path.resolve(STUDIO, '..');
const { build, iconPaths, PHOSPHOR_DEFS, ICONS, MODELS } = require(path.join(ROOT, 'apps/api/scripts/catalog-studio/build.js'));

const PORT = Number(process.env.STUDIO_PORT) || 2010;
const SPECS = path.join(STUDIO, 'specs');
const INBOX = path.join(STUDIO, 'inbox');
const OUT = path.join(STUDIO, 'out');
const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';
const CLAUDE_MODEL = process.env.STUDIO_MODEL || 'sonnet';
const CATEGORY_SOURCES = ['http://localhost:3007/api/v1/categories/all', 'https://api.hasaprint.com/api/v1/categories/all'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json' };
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

for (const d of [SPECS, INBOX, OUT]) fs.mkdirSync(d, { recursive: true });

const busy = new Map(); // slug → 'build' | 'ai'
let categoryCache = null;

const specFile = (slug) => path.join(SPECS, `${slug}.json`);
const readSpec = (slug) => JSON.parse(fs.readFileSync(specFile(slug), 'utf8'));
const writeSpec = (slug, spec) => fs.writeFileSync(specFile(slug), `${JSON.stringify(spec, null, 2)}\n`);
const mtime = (f) => (fs.existsSync(f) ? Math.round(fs.statSync(f).mtimeMs) : 0);

function slugify(name) {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'product'
  );
}

function productState(slug) {
  let spec = null;
  let error = null;
  try {
    spec = readSpec(slug);
  } catch (e) {
    error = `spec lỗi: ${e.message}`;
  }
  const dir = path.join(OUT, slug);
  return {
    slug,
    spec,
    error,
    busy: busy.get(slug) || null,
    sourceUrl: spec?.image ? `/files/inbox/${path.basename(spec.image)}?t=${mtime(path.resolve(SPECS, spec.image))}` : null,
    images: ['01-thumbnail.png', '02-clean.png', 'cutout.png']
      .filter((f) => fs.existsSync(path.join(dir, f)))
      .map((f) => ({ name: f, url: `/files/out/${slug}/${f}?t=${mtime(path.join(dir, f))}` })),
    builtAt: mtime(path.join(dir, 'product.json')),
    specAt: mtime(specFile(slug)),
  };
}

function listProducts() {
  return fs
    .readdirSync(SPECS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5))
    .map((slug) => {
      const s = productState(slug);
      return { slug, title: s.spec?.title || slug, thumb: s.images.find((i) => i.name === '01-thumbnail.png')?.url || s.sourceUrl, busy: s.busy, specAt: s.specAt };
    })
    .sort((a, b) => b.specAt - a.specAt);
}

async function categories() {
  if (categoryCache) return categoryCache;
  for (const url of CATEGORY_SOURCES) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const data = (await r.json()).data || [];
      const parents = new Set(data.map((c) => c.parentId).filter(Boolean));
      categoryCache = data
        .filter((c) => !parents.has(c._id))
        .map((c) => ({ name: c.name, parent: c.parent?.name || '' }))
        .sort((a, b) => `${a.parent}${a.name}`.localeCompare(`${b.parent}${b.name}`));
      return categoryCache;
    } catch {
      /* thử nguồn tiếp theo */
    }
  }
  return [];
}

async function runBuild(slug) {
  busy.set(slug, 'build');
  try {
    await build(specFile(slug));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message.replace(/^[^:]+\.json: /, '') };
  } finally {
    busy.delete(slug);
  }
}

function claudePrompt(slug, mode, userPrompt, cats) {
  const spec = readSpec(slug);
  const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
  const lines = [
    'Bạn đang làm việc trong Catalog Studio của HasaPrint (dựng sản phẩm từ ảnh phôi trơn).',
    'Đọc catalog-studio/README.md để nắm định dạng spec, quy tắc đặt tên, mẫu mô tả và icon.',
    `File cần sửa: ${rel(specFile(slug))}. Ảnh phôi: ${rel(path.resolve(SPECS, spec.image))}.`,
    fs.existsSync(path.join(OUT, slug, '01-thumbnail.png')) ? `Ảnh đã dựng hiện tại (xem nếu yêu cầu liên quan tới hình): ${rel(path.join(OUT, slug, '01-thumbnail.png'))}, ${rel(path.join(OUT, slug, '02-clean.png'))}.` : '',
    `Category hợp lệ (chỉ chọn trong danh sách, dùng đúng tên): ${cats.map((c) => c.name).join(', ') || '(không lấy được — giữ nguyên category)'}.`,
    'Có thể chỉnh thêm các trường chỉ dùng khi dựng ảnh: layout.scale (0.5–1.3, mặc định 1), layout.offsetX / layout.offsetY (px trên ảnh 1200, âm = sang trái / lên trên), rembgModel (isnet-general-use | u2net | birefnet-general | silueta; đổi model = tách nền lại).',
    'Quy tắc: CHỈ sửa đúng file spec ở trên, giữ JSON hợp lệ, giữ nguyên slug và image. Không chạy lệnh, không sửa file khác. Nội dung sản phẩm viết tiếng Anh. Chữ trên thẻ VIẾT HOA, line1 ≤ 15 ký tự, line2 ≤ 18 ký tự, thẻ thứ 3 luôn là Clock + số ngày sản xuất.',
  ];
  if (mode === 'fill') {
    lines.push(
      'Nhiệm vụ: xem ảnh phôi rồi điền spec. GIỮ NGUYÊN mọi trường người dùng đã điền (khác rỗng/0). Điền title, category, badges, description, printGuide (nếu hợp lý), madeIn nếu trống.',
      'KHÔNG đoán price, colors, sizes, productionTime nếu đang trống/0 — để nguyên và ghi vào notes "Cần điền: …". Thông số đoán từ kiến thức chung (chất liệu, cách in) ghi vào notes dạng "Cần xác nhận: …".',
    );
  }
  if (userPrompt) lines.push(`Yêu cầu của người dùng: ${userPrompt}`);
  lines.push('Server sẽ tự dựng lại ảnh ngay sau khi bạn sửa xong — không cần nhắc việc dựng lại. Đây là chỉnh dữ liệu, không cần dòng "Doc:". Xong thì trả lời 1–3 câu tiếng Việt tóm tắt đã sửa gì.');
  return lines.filter(Boolean).join('\n');
}

function runClaude(prompt) {
  return new Promise((resolve) => {
    const args = ['-p', '--model', CLAUDE_MODEL, '--output-format', 'json', '--permission-mode', 'acceptEdits', '--disallowedTools', 'Bash', '--allowedTools', 'Read', 'Edit', 'Write'];
    const child = spawn(CLAUDE_BIN, args, { cwd: ROOT, windowsHide: true, shell: process.platform === 'win32' });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill(), 5 * 60 * 1000);
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', (e) => {
      clearTimeout(timer);
      resolve({ ok: false, message: `Không chạy được Claude Code (${e.message}). Kiểm tra lệnh "claude" có trong PATH hoặc đặt CLAUDE_BIN.` });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      try {
        const json = JSON.parse(stdout);
        resolve({ ok: !json.is_error, message: json.result || '(không có phản hồi)', cost: json.total_cost_usd });
      } catch {
        resolve({ ok: false, message: (stderr || stdout || `Claude thoát với mã ${code}`).slice(0, 800) });
      }
    });
    child.stdin.end(prompt);
  });
}

function emptySpec(slug, imageName) {
  return {
    slug,
    title: '',
    image: `../inbox/${imageName}`,
    madeIn: 'US',
    category: '',
    productionTime: [1, 2],
    shippingTime: [3, 7],
    colors: [],
    sizes: [],
    price: 0,
    badges: [
      { icon: 'Stack', line1: '', line2: '' },
      { icon: 'Printer', line1: '', line2: '' },
      { icon: 'Clock', line1: '1–2 DAYS', line2: 'PRODUCTION' },
    ],
    description: '',
    layout: { scale: 1, offsetX: 0, offsetY: 0 },
  };
}

const readBody = (req, limit = 30 * 1024 * 1024) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('File quá lớn (tối đa 30MB)'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

const send = (res, status, data) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
};

function serveFile(res, file) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'Not found' });
  res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}

function safeJoin(base, ...parts) {
  const p = path.resolve(base, ...parts);
  return p.startsWith(base + path.sep) ? p : null;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);

    // Giao diện
    if (req.method === 'GET' && (url.pathname === '/' || ['app.js', 'style.css'].includes(parts[0]))) {
      return serveFile(res, path.join(APP_DIR, url.pathname === '/' ? 'index.html' : parts[0]));
    }
    if (req.method === 'GET' && parts[0] === 'files') {
      const base = parts[1] === 'inbox' ? INBOX : parts[1] === 'out' ? OUT : null;
      const file = base && safeJoin(base, ...parts.slice(2));
      return file ? serveFile(res, file) : send(res, 404, { error: 'Not found' });
    }
    if (req.method === 'GET' && parts[0] === 'icons' && /^[A-Za-z]+$/.test(parts[1] || '') && fs.existsSync(path.join(PHOSPHOR_DEFS, `${parts[1]}.es.js`))) {
      const paths = iconPaths(parts[1]).map((d) => `<path d="${d}"/>`).join('');
      res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'max-age=3600' });
      return res.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor">${paths}</svg>`);
    }

    if (parts[0] !== 'api') return send(res, 404, { error: 'Not found' });

    if (req.method === 'GET' && parts[1] === 'meta') {
      return send(res, 200, { categories: await categories(), icons: ICONS, models: MODELS });
    }
    if (req.method === 'GET' && parts[1] === 'products' && !parts[2]) return send(res, 200, listProducts());

    // Tạo sản phẩm mới từ ảnh: body = bytes ảnh, header x-filename
    if (req.method === 'POST' && parts[1] === 'products' && !parts[2]) {
      const filename = decodeURIComponent(req.headers['x-filename'] || 'product.png');
      const ext = path.extname(filename).toLowerCase();
      if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) return send(res, 400, { error: 'Chỉ nhận ảnh PNG/JPG/WEBP' });
      const base = slugify(filename);
      let slug = base;
      for (let i = 2; fs.existsSync(specFile(slug)); i++) slug = `${base}-${i}`;
      fs.writeFileSync(path.join(INBOX, `${slug}${ext}`), await readBody(req));
      writeSpec(slug, emptySpec(slug, `${slug}${ext}`));
      return send(res, 201, productState(slug));
    }

    const slug = parts[2];
    if (parts[1] !== 'products' || !slug || !SLUG_RE.test(slug) || !fs.existsSync(specFile(slug))) return send(res, 404, { error: 'Không thấy sản phẩm' });

    if (req.method === 'GET' && !parts[3]) return send(res, 200, productState(slug));

    if (busy.has(slug)) return send(res, 409, { error: busy.get(slug) === 'ai' ? 'Claude đang xử lý sản phẩm này' : 'Đang dựng ảnh' });

    // Lưu spec rồi dựng ảnh
    if (req.method === 'PUT' && !parts[3]) {
      const spec = JSON.parse((await readBody(req, 2 * 1024 * 1024)).toString('utf8'));
      const current = readSpec(slug);
      writeSpec(slug, { ...spec, slug, image: current.image });
      const result = await runBuild(slug);
      return send(res, 200, { ...result, product: productState(slug) });
    }

    // Nhờ Claude Code sửa / tự điền, xong dựng lại
    if (req.method === 'POST' && parts[3] === 'ai') {
      const { prompt = '', mode = 'edit', spec } = JSON.parse((await readBody(req, 2 * 1024 * 1024)).toString('utf8'));
      if (spec) writeSpec(slug, { ...spec, slug, image: readSpec(slug).image });
      if (mode !== 'fill' && !prompt.trim()) return send(res, 400, { error: 'Nhập yêu cầu cho Claude' });
      busy.set(slug, 'ai');
      let ai;
      try {
        ai = await runClaude(claudePrompt(slug, mode, prompt.trim(), await categories()));
      } finally {
        busy.delete(slug);
      }
      try {
        readSpec(slug);
      } catch (e) {
        return send(res, 200, { ok: false, ai, error: `Claude làm hỏng JSON spec: ${e.message}`, product: productState(slug) });
      }
      const result = await runBuild(slug);
      return send(res, 200, { ...result, ai, product: productState(slug) });
    }

    if (req.method === 'DELETE' && !parts[3]) {
      const spec = readSpec(slug);
      fs.rmSync(specFile(slug), { force: true });
      fs.rmSync(path.join(OUT, slug), { recursive: true, force: true });
      const img = safeJoin(INBOX, path.basename(spec.image || ''));
      if (img) fs.rmSync(img, { force: true });
      return send(res, 200, { ok: true });
    }

    return send(res, 405, { error: 'Method not allowed' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
});

server.listen(PORT, '127.0.0.1', () => console.log(`Catalog Studio → http://localhost:${PORT}`));
