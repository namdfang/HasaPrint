// Đồng bộ ảnh từ bucket R2 cũ của PrintVerse sang HasaPrint + gắn logo nhận diện (kiểu A: badge góc dưới phải).
// Tài liệu: documents/FunctionDescription/Scripts.md (mục hasaprint-brand-images).
//
// Chạy từ apps/api (cần node_modules của api: mongoose, sharp):
//   node scripts/hasaprint-brand-images.mjs backup [--dir <thư mục>] [--type ProductImage]
//       Tải ảnh GỐC của mọi image có bucket "printverse" từ OLD_CDN (mặc định https://cdn.printverse.press)
//       về <dir>/<key>, ghi <dir>/manifest.json. Chạy lại chỉ tải file còn thiếu.
//   node scripts/hasaprint-brand-images.mjs brand [--dir <thư mục>] [--limit N] [--ids id1,id2]
//       Gắn logo cho ảnh sản phẩm (ProductImage đang được products.imageIds dùng) từ bản backup,
//       ghi <dir>/branded/<imageId>.png để duyệt. Không đụng DB/R2.
//   node scripts/hasaprint-brand-images.mjs upload [--dry]
//       Đẩy lên bucket mới (AWS_S3_* đọc từ ENV_FILE, mặc định apps/api/.env.development):
//       - lưu trữ: mọi ảnh bucket "printverse" → cùng key (gốc + preview 500/thumb 200 webp tạo lại từ gốc);
//       - ảnh sản phẩm đang dùng (trừ kind "replace" trong pv-plan.json): bản branded/ thành image MỚI
//         (sourceImageId = id cũ). Tiến độ ghi vào <dir>/r2-migration.json (chạy lại bỏ qua phần đã đẩy),
//         xoá file thử trong test/, rồi tự chạy apply cho DB_URI.
//   node scripts/hasaprint-brand-images.mjs apply [--file <dir>/r2-migration.json]
//       Chỉ ghi DB theo file mapping (không upload): image cũ → bucket mới, chèn image branded, thay
//       products.imageIds, xoá cache Redis product*. Idempotent — dùng để áp lên DB production (DB_URI=... ENV_FILE=...).
//
// Biến môi trường: DB_URI (mặc định mongodb://127.0.0.1:27017/hasaprint), OLD_CDN, ENV_FILE,
//   BRAND_LOGO (mặc định apps/web/src/assets/images/hasaprint-logo.svg — thay logo chính thức rồi chạy lại brand).
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [, , cmd, ...rest] = process.argv;
const arg = (name, def) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : def;
};

const DB_URI = process.env.DB_URI || 'mongodb://127.0.0.1:27017/hasaprint?directConnection=true';
const OLD_CDN = (process.env.OLD_CDN || 'https://cdn.printverse.press').replace(/\/$/, '');
const DIR = path.resolve(arg('dir', path.join(os.homedir(), 'hasaprint-local', 'printverse-r2-backup')));
const LOGO = process.env.BRAND_LOGO || path.resolve(HERE, '../../web/src/assets/images/hasaprint-logo.svg');

const MIGRATION = path.resolve(arg('file', path.join(DIR, 'r2-migration.json')));
const ENV_FILE = process.env.ENV_FILE || path.resolve(HERE, '../.env.development');

function loadEnv() {
  const fromFile = {};
  try {
    for (const l of readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
      const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) fromFile[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  } catch {
    // không có file env → chỉ dùng process.env
  }
  return { ...fromFile, ...process.env };
}

const ID_ALPHA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const NANO_ALPHA = ID_ALPHA + 'abcdefghijklmnopqrstuvwxyz';
const rand = (n, alpha) => Array.from({ length: n }, () => alpha[crypto.randomInt(alpha.length)]).join('');
const sha1 = (buf) => crypto.createHash('sha1').update(buf).digest('hex');

const exists = (p) =>
  fs.stat(p).then(
    (s) => s.size > 0,
    () => false,
  );

async function backup(db) {
  const filter = { bucket: 'printverse', key: { $exists: true, $ne: '' } };
  const type = arg('type');
  if (type) filter.type = type;
  const images = await db
    .collection('images')
    .find(filter, { projection: { key: 1, type: 1, sha1: 1, fileName: 1, fileSize: 1, mimetype: 1 } })
    .toArray();
  console.log(`backup: ${images.length} ảnh → ${DIR}`);

  let done = 0;
  let skipped = 0;
  const failed = [];
  const queue = [...images];
  const worker = async () => {
    for (let img = queue.shift(); img; img = queue.shift()) {
      const out = path.join(DIR, img.key);
      if (await exists(out)) {
        skipped++;
        continue;
      }
      try {
        const res = await fetch(`${OLD_CDN}/${img.key}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await fs.mkdir(path.dirname(out), { recursive: true });
        await fs.writeFile(out, Buffer.from(await res.arrayBuffer()));
        done++;
        if (done % 25 === 0) console.log(`  … ${done} tải xong`);
      } catch (e) {
        failed.push({ _id: img._id, key: img.key, error: String(e.message || e) });
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));

  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(
    path.join(DIR, 'manifest.json'),
    JSON.stringify({ source: OLD_CDN, createdAt: new Date().toISOString(), images, failed }, null, 2),
  );
  console.log(`backup xong: tải mới ${done}, đã có ${skipped}, lỗi ${failed.length}`);
  failed.slice(0, 10).forEach((f) => console.log(`  lỗi ${f._id} ${f.key}: ${f.error}`));
}

const HASA_W = 192; // viewBox rộng khi chỉ giữ biểu tượng + chữ "Hasa" (bỏ "print")

/** Logo tĩnh "biểu tượng + Hasa": bỏ máy bay chuyển động (SMIL) + CSS media, bỏ nhóm chữ "print" + chấm chữ i. */
async function staticLogo(file = LOGO) {
  return (await fs.readFile(file, 'utf8'))
    .replace(/<style>[\s\S]*?<\/style>/g, '')
    .replace(/<g[^>]*class="fly[a-z]*"[^>]*>[\s\S]*?<\/g>/g, '')
    .replace(/<g stroke="#(?:0071E3|2997FF|[0-9A-Fa-f]{6})">(?:(?!<\/g>)[\s\S])*translate\(102\.25[\s\S]*?<\/g>/, '')
    .replace(/<circle cx="151\.75"[^>]*\/>/, '')
    .replace(/viewBox="-3 0 314 64"/, `viewBox="-3 0 ${HASA_W} 64"`);
}

/** PNG logo cho bước clean (in lên ngực áo): light = chữ đen, dark = chữ trắng. */
async function assets() {
  const out = path.join(DIR, 'assets');
  await fs.mkdir(out, { recursive: true });
  const dark = LOGO.replace(/hasaprint-logo\.svg$/, 'hasaprint-logo-dark.svg');
  for (const [name, file] of [['hasa-light', LOGO], ['hasa-dark', dark]]) {
    await sharp(Buffer.from(await staticLogo(file)), { density: 900 }).png().toFile(path.join(out, `${name}.png`));
  }
  console.log(`assets → ${out}`);
}

/** Badge kiểu A: viên trắng bo tròn, đổ bóng nhẹ, logo HasaPrint — góc dưới phải, rộng ~24% cạnh ngắn. */
async function makeBadge(logoSvg, size) {
  const short = Math.min(size.width, size.height);
  const logoW = Math.round(short * 0.17);
  const logoH = Math.round((logoW * 64) / HASA_W);
  const padX = Math.round(logoH * 0.5);
  const padY = Math.round(logoH * 0.32);
  const blur = Math.max(2, Math.round(logoH * 0.25));
  const w = logoW + padX * 2;
  const h = logoH + padY * 2;
  const m = blur * 2;
  const logoPng = await sharp(Buffer.from(logoSvg), { density: 600 }).resize(logoW, logoH, { fit: 'contain', background: '#0000' }).png().toBuffer();
  const pill = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w + m * 2}" height="${h + m * 2}">
      <defs><filter id="s" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${blur / 2}"/></filter></defs>
      <rect x="${m}" y="${m + blur / 3}" width="${w}" height="${h}" rx="${h / 2}" fill="#000" opacity="0.14" filter="url(#s)"/>
      <rect x="${m}" y="${m}" width="${w}" height="${h}" rx="${h / 2}" fill="#FFFFFF" fill-opacity="0.94" stroke="#000" stroke-opacity="0.06"/>
    </svg>`,
  );
  return {
    buffer: await sharp(pill).composite([{ input: logoPng, left: m + padX, top: m + padY }]).png().toBuffer(),
    width: w + m * 2,
    height: h + m * 2,
    margin: Math.round(short * 0.035) - m,
  };
}

export async function brandBuffer(input, logoSvg) {
  const img = sharp(input).rotate();
  const meta = await img.metadata();
  const size = { width: meta.width, height: meta.height };
  const badge = await makeBadge(logoSvg, size);
  return img
    .composite([
      {
        input: badge.buffer,
        left: Math.max(0, size.width - badge.width - badge.margin),
        top: Math.max(0, size.height - badge.height - badge.margin),
      },
    ])
    .png()
    .toBuffer();
}

async function brand(db) {
  const usedIds = await db.collection('products').distinct('imageIds');
  const only = arg('ids')?.split(',');
  const limit = Number(arg('limit', 0));
  let images = await db
    .collection('images')
    .find({ _id: { $in: only || usedIds }, type: 'ProductImage', bucket: 'printverse' }, { projection: { key: 1 } })
    .toArray();
  if (limit) images = images.slice(0, limit);
  const logo = await staticLogo();
  const outDir = path.join(DIR, 'branded');
  await fs.mkdir(outDir, { recursive: true });
  let ok = 0;
  const missing = [];
  for (const img of images) {
    // ưu tiên bản đã xoá dấu PrintVerse (bước clean), không có thì dùng bản gốc
    const cleaned = path.join(DIR, 'cleaned', `${img._id}.png`);
    const src = (await exists(cleaned)) ? cleaned : path.join(DIR, img.key);
    if (!(await exists(src))) {
      missing.push(img._id);
      continue;
    }
    await fs.writeFile(path.join(outDir, `${img._id}.png`), await brandBuffer(await fs.readFile(src), logo));
    ok++;
  }
  console.log(`brand xong: ${ok} ảnh → ${outDir}${missing.length ? ` · chưa backup ${missing.length} (chạy backup trước)` : ''}`);
}

async function variants(buf) {
  const img = sharp(buf);
  const preview = await img.clone().resize(500).webp({ quality: 100 }).toBuffer({ resolveWithObject: true });
  const thumb = await img.clone().resize(200).webp({ quality: 90 }).toBuffer({ resolveWithObject: true });
  return { preview, thumb };
}

async function upload(db) {
  const env = loadEnv();
  const bucket = env.AWS_S3_IMAGES_BUCKET_NAME;
  if (!bucket || bucket === 'printverse' || !env.AWS_S3_ACCESS_KEY_ID) throw new Error('Chưa cấu hình AWS_S3_* cho bucket HasaPrint');
  const dry = rest.includes('--dry');
  const coreRequire = createRequire(path.resolve(HERE, '../../../packages/core/package.json'));
  const { S3, PutObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } = coreRequire('@aws-sdk/client-s3');
  const s3 = new S3({
    endpoint: env.AWS_S3_ENDPOINT,
    region: env.AWS_S3_BUCKET_REGION || 'auto',
    forcePathStyle: true,
    credentials: { accessKeyId: env.AWS_S3_ACCESS_KEY_ID, secretAccessKey: env.AWS_S3_SECRET_ACCESS_KEY },
  });
  const put = (Key, Body, ContentType) => s3.send(new PutObjectCommand({ Bucket: bucket, Key, Body, ContentType }));

  const plan = JSON.parse(await fs.readFile(path.join(DIR, 'pv-plan.json'), 'utf8').catch(() => '{}'));
  const used = new Set(await db.collection('products').distinct('imageIds'));
  const images = await db.collection('images').find({ bucket: 'printverse', key: { $exists: true, $ne: '' } }).toArray();
  const m = JSON.parse(await fs.readFile(MIGRATION, 'utf8').catch(() => 'null')) || { bucket, archived: {}, branded: {} };
  m.bucket = bucket;

  const toArchive = images.filter((i) => !m.archived[i._id]);
  const toBrand = images.filter((i) => used.has(i._id) && plan[i._id]?.kind !== 'replace' && !m.branded[i._id]);
  console.log(`upload → ${bucket}: lưu trữ ${toArchive.length}/${images.length}, branded ${toBrand.length}${dry ? ' (dry-run, không ghi gì)' : ''}`);
  if (dry) return;

  const save = () => fs.writeFile(MIGRATION, JSON.stringify(m, null, 1));
  let n = 0;
  const run = async (list, fn) => {
    const q = [...list];
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        for (let x = q.shift(); x; x = q.shift()) {
          await fn(x);
          if (++n % 20 === 0) {
            console.log(`  … ${n}`);
            await save();
          }
        }
      }),
    );
  };

  // 1) lưu trữ bản gốc, giữ nguyên key — image cũ chỉ cần đổi bucket là dùng tiếp được
  await run(toArchive, async (img) => {
    const buf = await fs.readFile(path.join(DIR, img.key));
    const v = await variants(buf);
    const previewKey = img.previewKey || img.key.replace('images-original', 'images-preview').replace(/(_[^/_]+)?\.\w+$/, '.webp');
    const thumbKey = img.thumbKey || previewKey.replace('images-preview', 'images-thumb');
    await Promise.all([
      put(img.key, buf, img.mimetype || 'image/png'),
      put(previewKey, v.preview.data, 'image/webp'),
      put(thumbKey, v.thumb.data, 'image/webp'),
    ]);
    m.archived[img._id] = { previewKey, thumbKey, previewFileSize: v.preview.info.size, thumbFileSize: v.thumb.info.size };
  });

  // 2) bản đã xoá dấu PV + gắn logo → image mới
  await run(toBrand, async (img) => {
    const buf = await fs.readFile(path.join(DIR, 'branded', `${img._id}.png`));
    const meta = await sharp(buf).metadata();
    const v = await variants(buf);
    const d = new Date();
    const date = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`;
    const stem = rand(21, NANO_ALPHA);
    const key = `images-original/${date}/${stem}_${rand(10, NANO_ALPHA)}.png`;
    const previewKey = `images-preview/${date}/${stem}.webp`;
    const thumbKey = `images-thumb/${date}/${stem}.webp`;
    await Promise.all([put(key, buf, 'image/png'), put(previewKey, v.preview.data, 'image/webp'), put(thumbKey, v.thumb.data, 'image/webp')]);
    const now = new Date().toISOString();
    m.branded[img._id] = {
      _id: rand(16, ID_ALPHA),
      type: img.type,
      folderId: img.folderId || '',
      userId: img.userId,
      mimetype: 'image/png',
      region: 'auto',
      bucket,
      sha1: sha1(buf),
      status: img.status,
      fileName: img.fileName,
      key,
      width: meta.width,
      height: meta.height,
      dpi: meta.density || img.dpi,
      url: `${bucket}/${key}`,
      fileSize: buf.length,
      previewKey,
      previewWidth: v.preview.info.width,
      previewHeight: v.preview.info.height,
      previewQuality: 100,
      previewUrl: `${bucket}/${previewKey}`,
      previewFileSize: v.preview.info.size,
      thumbKey,
      thumbWidth: v.thumb.info.width,
      thumbHeight: v.thumb.info.height,
      thumbQuality: 90,
      thumbUrl: `${bucket}/${thumbKey}`,
      thumbFileSize: v.thumb.info.size,
      ...(img.color ? { color: img.color } : {}),
      sourceImageId: img._id,
      createdAt: now,
      updatedAt: now,
    };
  });
  await save();

  // 3) xoá file thử CDN
  const listed = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: 'test/' }));
  if (listed.Contents?.length) {
    await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: listed.Contents.map((o) => ({ Key: o.Key })) } }));
  }
  console.log(
    `upload xong: lưu trữ ${Object.keys(m.archived).length}, branded ${Object.keys(m.branded).length}, xoá ${listed.Contents?.length || 0} file test/ → ${MIGRATION}`,
  );
  await apply(db, m);
}

async function apply(db, given) {
  const m = given || JSON.parse(await fs.readFile(MIGRATION, 'utf8'));
  const images = db.collection('images');
  const swap = (u) => (typeof u === 'string' ? u.replace(/^printverse\//, `${m.bucket}/`) : u);

  let moved = 0;
  for (const [id, a] of Object.entries(m.archived)) {
    const img = await images.findOne({ _id: id, bucket: 'printverse' });
    if (!img) continue;
    await images.updateOne(
      { _id: id },
      {
        $set: {
          bucket: m.bucket,
          region: 'auto',
          url: swap(img.url),
          previewKey: a.previewKey,
          previewUrl: `${m.bucket}/${a.previewKey}`,
          previewFileSize: a.previewFileSize,
          thumbKey: a.thumbKey,
          thumbUrl: `${m.bucket}/${a.thumbKey}`,
          thumbFileSize: a.thumbFileSize,
          updatedAt: new Date(),
        },
      },
    );
    moved++;
  }

  let inserted = 0;
  const map = {};
  for (const [oldId, doc] of Object.entries(m.branded)) {
    map[oldId] = doc._id;
    const res = await images.updateOne(
      { _id: doc._id },
      { $setOnInsert: { ...doc, createdAt: new Date(doc.createdAt), updatedAt: new Date(doc.updatedAt) } },
      { upsert: true },
    );
    inserted += res.upsertedCount;
  }

  let products = 0;
  const affected = await db
    .collection('products')
    .find({ imageIds: { $in: Object.keys(map) } }, { projection: { imageIds: 1 } })
    .toArray();
  for (const p of affected) {
    await db.collection('products').updateOne({ _id: p._id }, { $set: { imageIds: p.imageIds.map((i) => map[i] || i), updatedAt: new Date() } });
    products++;
  }

  // xoá cache sản phẩm (ghi qua driver không đi qua trigger Mongoose)
  let cleared = 0;
  const env = loadEnv();
  if (env.REDIS_HOST) {
    try {
      const { createClient } = createRequire(import.meta.url)('redis');
      const r = createClient({
        socket: { host: env.REDIS_HOST, port: Number(env.REDIS_PORT || 6379) },
        password: env.REDIS_PASSWORD || undefined,
        database: Number(env.REDIS_DB || 0),
      });
      await r.connect();
      for await (const keys of r.scanIterator({ MATCH: 'product*', COUNT: 500 })) {
        const list = Array.isArray(keys) ? keys : [keys];
        if (list.length) cleared += await r.del(list);
      }
      await r.quit();
    } catch (e) {
      console.log(`  (không xoá được cache Redis: ${e.message} — xoá tay key product*)`);
    }
  }
  console.log(`apply xong: image đổi bucket ${moved}, image branded mới ${inserted}, sản phẩm cập nhật ${products}, cache xoá ${cleared}`);
}

const commands = { backup, assets, brand, upload, apply };
if (!commands[cmd]) {
  console.log('Dùng: node scripts/hasaprint-brand-images.mjs <backup|assets|brand|upload|apply> [--dir ...] — xem đầu file');
  process.exit(1);
}
await mongoose.connect(DB_URI);
try {
  await commands[cmd](mongoose.connection.db);
} finally {
  await mongoose.disconnect();
}
