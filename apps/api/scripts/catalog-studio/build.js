#!/usr/bin/env node
/**
 * Catalog Studio — từ 1 ảnh phôi + spec JSON, dựng bộ sản phẩm chuẩn HasaPrint để nhập qua tab Tools → Catalog Studio.
 *
 *   cd apps/api && node scripts/catalog-studio/build.js ../../catalog-studio/specs/<slug>.json [...]
 *
 * Định dạng spec: xem catalog-studio/README.md. Đường dẫn `image` tính từ thư mục chứa spec.
 * Bước: tách nền bằng rembg (cache ở out/<slug>/cutout.png, xoá để tách lại) → dựng ảnh.
 * Kết quả ở catalog-studio/out/<slug>/: 01-thumbnail.png (khung thương hiệu), 02-clean.png (nền trơn), product.json.
 * Icon thẻ: tên file trong @phosphor-icons/react/dist/defs (vd Clock, Printer, TShirt).
 */
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(__dirname, '../../../..');
const OUT_DIR = path.join(ROOT, 'catalog-studio/out');
const REMBG_BIN = process.env.REMBG_BIN || 'C:/Users/Admin/hasaprint-local/rembg-venv/Scripts/rembg.exe';
const REMBG_MODEL = process.env.REMBG_MODEL || 'isnet-general-use';
const PHOSPHOR_DEFS = path.join(ROOT, 'apps/web/node_modules/@phosphor-icons/react/dist/defs');
const LOGO_FILE = path.join(ROOT, 'apps/web/src/assets/images/hasaprint-logo.svg');

const SIZE = 1200;
const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function iconPaths(name) {
  const src = fs.readFileSync(path.join(PHOSPHOR_DEFS, `${name}.es.js`), 'utf8');
  const bold = src.split('"bold"')[1].split(/\]\s*,\s*\[/)[0];
  return [...bold.matchAll(/d: "([^"]+)"/g)].map((m) => m[1]);
}

// Logo bản tĩnh: bỏ <style> và lớp máy bay chuyển động (librsvg không hiểu media query).
function staticLogo() {
  return fs
    .readFileSync(LOGO_FILE, 'utf8')
    .replace(/<style>[\s\S]*?<\/style>/, '')
    .replace(/<g[^>]*class="flyl"[^>]*>[\s\S]*?<\/g>/g, '')
    .replace(/class="stilll"/g, '');
}

function badgeSvg({ icon, line1, line2 }, x, y) {
  const w = 400;
  const h = 150;
  const textW = w - 150;
  const fit = (text, max, ratio) => Math.min(max, Math.floor(textW / Math.max(1, text.length * ratio)));
  const s1 = fit(line1, 30, 0.6);
  const s2 = fit(line2 || '', 22, 0.58);
  const paths = iconPaths(icon)
    .map((d) => `<path d="${d}" fill="#FFFFFF"/>`)
    .join('');
  return `
  <g transform="translate(${x} ${y})">
    <rect width="${w}" height="${h}" rx="34" fill="#FFFFFF" fill-opacity="0.92" filter="url(#cardShadow)"/>
    <circle cx="80" cy="${h / 2}" r="46" fill="url(#iconGrad)"/>
    <g transform="translate(56 ${h / 2 - 24}) scale(${48 / 256})">${paths}</g>
    <text x="146" y="${line2 ? h / 2 - 4 : h / 2 + s1 / 3}" font-family="${FONT}" font-size="${s1}" font-weight="700" fill="#1D1D1F" letter-spacing="0.5">${esc(line1)}</text>
    ${line2 ? `<text x="146" y="${h / 2 + s2 + 6}" font-family="${FONT}" font-size="${s2}" font-weight="600" fill="#6E6E73" letter-spacing="1">${esc(line2)}</text>` : ''}
  </g>`;
}

function madeInSvg(country) {
  const flag =
    country === 'US'
      ? `<g transform="translate(22 15)"><clipPath id="fc"><rect width="42" height="28" rx="5"/></clipPath><g clip-path="url(#fc)">${Array.from(
          { length: 7 },
          (_, i) => `<rect y="${i * 4}" width="42" height="2" fill="#E0242B"/><rect y="${i * 4 + 2}" width="42" height="2" fill="#FFFFFF"/>`,
        ).join('')}<rect width="19" height="15" fill="#2B3A8C"/></g></g>`
      : '';
  const label = `MADE IN ${country}`;
  const w = 100 + label.length * 15;
  return `
  <g transform="translate(${SIZE - 60 - w} 62)">
    <rect width="${w}" height="58" rx="29" fill="#FFFFFF" fill-opacity="0.9" filter="url(#cardShadow)"/>
    ${flag}
    <text x="${flag ? 78 : 26}" y="38" font-family="${FONT}" font-size="22" font-weight="700" fill="#1D1D1F" letter-spacing="1.5">${esc(label)}</text>
  </g>`;
}

function backgroundSvg(spec) {
  const arch = { x: 470, y: 190, w: 670, h: SIZE - 190 };
  const r = arch.w / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F5FAFF"/><stop offset="0.55" stop-color="#E4F0FF"/><stop offset="1" stop-color="#CFE3FF"/>
    </linearGradient>
    <linearGradient id="archGrad" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#9FD0FF"/><stop offset="0.6" stop-color="#5AA9FF"/><stop offset="1" stop-color="#2F86F0"/>
    </linearGradient>
    <linearGradient id="iconGrad" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="#4AA8FF"/><stop offset="1" stop-color="#0060D0"/>
    </linearGradient>
    <radialGradient id="archGlow" cx="0.35" cy="0.2" r="0.8">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="60"/></filter>
    <filter id="cardShadow" x="-20%" y="-30%" width="140%" height="170%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#0A3A7A" flood-opacity="0.12"/></filter>
  </defs>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#bg)"/>
  <circle cx="1080" cy="140" r="230" fill="#5AC8FA" opacity="0.35" filter="url(#blur)"/>
  <circle cx="120" cy="1120" r="260" fill="#0071E3" opacity="0.14" filter="url(#blur)"/>
  <path d="M${arch.x} ${arch.y + r}A${r} ${r} 0 0 1 ${arch.x + arch.w} ${arch.y + r}V${arch.y + arch.h}H${arch.x}Z" fill="url(#archGrad)" opacity="0.85"/>
  <path d="M${arch.x} ${arch.y + r}A${r} ${r} 0 0 1 ${arch.x + arch.w} ${arch.y + r}V${arch.y + arch.h}H${arch.x}Z" fill="url(#archGlow)"/>
  <path d="M${arch.x + 40} ${arch.y + r}A${r - 40} ${r - 40} 0 0 1 ${arch.x + arch.w - 40} ${arch.y + r}" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="3"/>
  ${madeInSvg(spec.madeIn || 'US')}
  ${spec.badges.slice(0, 3).map((b, i) => badgeSvg(b, 56, 360 + i * 190)).join('')}
  <text x="60" y="1146" font-family="${FONT}" font-size="22" font-weight="600" fill="#0071E3" fill-opacity="0.75" letter-spacing="2">HASAPRINT.COM</text>
</svg>`;
}

function shadowSvg(w) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 160}" height="120"><defs><filter id="s" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="18"/></filter></defs><ellipse cx="${(w + 160) / 2}" cy="60" rx="${w / 2}" ry="22" fill="#0A2A5A" opacity="0.28" filter="url(#s)"/></svg>`,
  );
}

const REQUIRED = ['slug', 'title', 'image', 'category', 'description', 'productionTime', 'colors', 'sizes', 'price', 'badges'];

function validate(spec, file) {
  const missing = REQUIRED.filter((k) => spec[k] === undefined || spec[k] === '' || (Array.isArray(spec[k]) && !spec[k].length));
  if (missing.length) throw new Error(`${path.basename(file)}: thiếu ${missing.join(', ')}`);
  if (!/^[a-z0-9-]+$/.test(spec.slug)) throw new Error(`${path.basename(file)}: slug chỉ gồm a-z, 0-9, "-"`);
  if (spec.badges.length !== 3) throw new Error(`${path.basename(file)}: cần đúng 3 badges`);
  for (const b of spec.badges) {
    if (!iconExists(b.icon)) throw new Error(`${path.basename(file)}: icon "${b.icon}" không có trong Phosphor`);
  }
}

// original = true: ảnh gốc chưa tách nền — giữ nguyên khung ảnh (không trim viền) và không vẽ bóng đổ.
async function productLayer(cutoutFile, box, align, original = false) {
  const base = original ? sharp(cutoutFile).rotate() : sharp(cutoutFile).trim({ threshold: 10 });
  const product = await base.resize(Math.round(box.w), Math.round(box.h), { fit: 'inside' }).png().toBuffer();
  const { width, height } = await sharp(product).metadata();
  const left = Math.round(box.x + (box.w - width) / 2);
  const top = Math.round(align === 'bottom' ? box.y + box.h - height : box.y + (box.h - height) / 2);
  if (original) return [{ input: product, left, top }];
  const shadowW = Math.round(width * 0.8);
  return [
    { input: shadowSvg(shadowW), left: Math.round(left + width / 2 - (shadowW + 160) / 2), top: top + height - 70 },
    { input: product, left, top },
  ];
}

// Vùng đặt sản phẩm trên ảnh 1, neo ở đáy giữa vòm. layout.scale (0.5–1.3) phóng to/thu nhỏ, offsetX/offsetY dịch (px trên ảnh 1200).
function brandedBox(layout = {}) {
  const scale = Math.min(1.3, Math.max(0.5, Number(layout.scale) || 1));
  const w = Math.min(650 * scale, 680); // không lấn sang cột thẻ bên trái (thẻ kết thúc ở x≈456)
  const h = 850 * scale;
  const cx = 825 + (Number(layout.offsetX) || 0);
  const bottom = 1060 + (Number(layout.offsetY) || 0);
  return { x: cx - w / 2, y: bottom - h, w, h };
}

// sharp không cho composite vượt khung: cắt phần tràn ra ngoài ảnh.
async function clampLayers(layers) {
  const out = [];
  for (const layer of layers) {
    const meta = await sharp(layer.input).metadata();
    const x0 = Math.max(0, -layer.left);
    const y0 = Math.max(0, -layer.top);
    const w = Math.min(meta.width - x0, SIZE - Math.max(0, layer.left));
    const h = Math.min(meta.height - y0, SIZE - Math.max(0, layer.top));
    if (w <= 0 || h <= 0) continue;
    const input = x0 || y0 || w < meta.width || h < meta.height ? await sharp(layer.input).extract({ left: x0, top: y0, width: w, height: h }).png().toBuffer() : layer.input;
    out.push({ input, left: Math.max(0, layer.left), top: Math.max(0, layer.top) });
  }
  return out;
}

// Ảnh 1: khung thương hiệu (logo, MADE IN, 3 thẻ, vòm). Sản phẩm bên phải, đè lên vòm.
// cutout: đường dẫn file hoặc Buffer PNG đã tách nền (hoặc ảnh gốc khi không tách nền). Trả về Buffer PNG 1200×1200.
// options.original = true: cutout là ảnh gốc chưa tách nền → ghép nguyên khung, không bóng đổ.
async function renderBranded(spec, cutout, options = {}) {
  const logo = await sharp(Buffer.from(staticLogo()), { density: 300 }).resize({ width: 340 }).png().toBuffer();
  const product = await clampLayers(await productLayer(cutout, brandedBox(spec.layout), 'bottom', options.original === true));
  return sharp(Buffer.from(backgroundSvg(spec)))
    .composite([{ input: logo, left: 56, top: 60 }, ...product])
    .png()
    .toBuffer();
}

// Ảnh 2: nền sáng trơn, sản phẩm ở giữa — để seller xem phôi rõ.
async function renderClean(cutout) {
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><defs><radialGradient id="g" cx="0.5" cy="0.42" r="0.75"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#EEF1F5"/></radialGradient></defs><rect width="${SIZE}" height="${SIZE}" fill="url(#g)"/></svg>`;
  return sharp(Buffer.from(bg))
    .composite(await productLayer(cutout, { x: 150, y: 130, w: 900, h: 940 }, 'center'))
    .png()
    .toBuffer();
}

async function removeBackground(input, output, model = REMBG_MODEL) {
  await execFileAsync(REMBG_BIN, ['i', '-m', model, input, output], { windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
}

const iconExists = (name) => /^[A-Za-z0-9]+$/.test(name) && fs.existsSync(path.join(PHOSPHOR_DEFS, `${name}.es.js`));

// Tách nền; cache theo model (out/<slug>/cutout.png + cutout.model). Đổi spec.rembgModel → tách lại.
async function ensureCutout(spec, specFile, dir) {
  const cutoutFile = path.join(dir, 'cutout.png');
  const modelFile = path.join(dir, 'cutout.model');
  const model = spec.rembgModel || REMBG_MODEL;
  const cachedModel = fs.existsSync(modelFile) ? fs.readFileSync(modelFile, 'utf8').trim() : REMBG_MODEL;
  if (fs.existsSync(cutoutFile) && cachedModel === model) return cutoutFile;

  const input = path.resolve(path.dirname(specFile), spec.image);
  if (!fs.existsSync(input)) throw new Error(`Không thấy ảnh ${input}`);
  await removeBackground(input, cutoutFile, model);
  fs.writeFileSync(modelFile, model);
  return cutoutFile;
}

async function build(specFile) {
  const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
  validate(spec, specFile);
  const dir = path.join(OUT_DIR, spec.slug);
  fs.mkdirSync(dir, { recursive: true });

  const cutoutFile = await ensureCutout(spec, specFile, dir);
  const images = ['01-thumbnail.png', '02-clean.png'];
  fs.writeFileSync(path.join(dir, images[0]), await renderBranded(spec, cutoutFile));
  fs.writeFileSync(path.join(dir, images[1]), await renderClean(cutoutFile));

  const { image: _source, layout: _layout, rembgModel: _model, ...product } = spec;
  fs.writeFileSync(path.join(dir, 'product.json'), `${JSON.stringify({ ...product, images }, null, 2)}\n`);
  return dir;
}

// Icon gợi ý cho thẻ và model rembg hỗ trợ (Studio local + bảng "Dựng ảnh chuẩn" ở Edit Product).
const ICONS = ['Clock', 'TShirt', 'Ruler', 'Printer', 'Stack', 'Thermometer', 'Sparkle', 'Package', 'Leaf', 'Drop', 'ShieldCheck', 'Feather', 'Coffee', 'Snowflake', 'Sun', 'Heart', 'Star', 'Scissors', 'PaintBrush', 'Palette', 'Truck', 'Lightning', 'Baby', 'Dog', 'Gift', 'House', 'Flag', 'Image', 'Cube', 'Diamond'];
const MODELS = ['isnet-general-use', 'u2net', 'birefnet-general', 'silueta'];

module.exports = {
  build,
  validate,
  iconPaths,
  iconExists,
  renderBranded,
  renderClean,
  removeBackground,
  ICONS,
  MODELS,
  REMBG_BIN,
  REMBG_MODEL,
  ROOT,
  OUT_DIR,
  PHOSPHOR_DEFS,
};

if (require.main === module) {
  (async () => {
    const files = process.argv.slice(2);
    if (!files.length) {
      console.error('Usage: build.js <spec.json> [...]');
      process.exit(1);
    }
    let failed = 0;
    for (const f of files) {
      try {
        const dir = await build(path.resolve(f));
        console.log(`✓ ${path.relative(ROOT, dir)}`);
      } catch (e) {
        failed += 1;
        console.error(`✗ ${e.message}`);
      }
    }
    process.exit(failed ? 1 : 0);
  })();
}
