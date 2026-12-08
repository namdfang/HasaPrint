// Sinh lại SKU public cho toàn bộ sản phẩm theo dạng {TYPECODE}-{COLOR}-{SIZE} (vd TEE01-SGREY-2XL).
// - Loại sản phẩm đoán theo category rồi title (guessProductType trong packages/shared), không tin productType cũ.
// - typeCode đã đúng dạng mới (TEE01...) thì giữ nguyên → chạy lại nhiều lần vẫn ra cùng kết quả.
// - SKU cũ được lưu vào variant.legacySku để import đơn bằng SKU cũ vẫn khớp trong thời gian chuyển tiếp.
// - Không đụng providerSku (factory SKU) và SKU đã lưu trong đơn cũ (order item snapshot).
// - Bỏ qua (chỉ báo cáo) sản phẩm chưa chuyển sang variant Color × Size, sản phẩm không đoán được loại,
//   sản phẩm có 2 biến thể ra trùng SKU.
//
// Chạy thử (không ghi DB, xuất CSV đối chiếu):  cd apps/api && node scripts/regen-public-sku.js
// Ghi thật:                                   cd apps/api && node scripts/regen-public-sku.js --apply
// DB lấy từ env DB_URI, không có thì đọc DB_URI trong apps/api/.env rồi .env.development.
// Tuỳ chọn: --out <file.csv> (mặc định regen-public-sku-report.csv ở thư mục đang đứng).

/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { buildPublicSku, guessProductType, PRODUCT_TYPE_ABBR } = require('shared');

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const outIdx = args.indexOf('--out');
const OUT = path.resolve(outIdx >= 0 ? args[outIdx + 1] : 'regen-public-sku-report.csv');

function readDbUri() {
  if (process.env.DB_URI) return process.env.DB_URI;
  for (const file of ['.env', '.env.development']) {
    const full = path.resolve(file);
    if (!fs.existsSync(full)) continue;
    const match = fs.readFileSync(full, 'utf8').match(/^DB_URI=(.*)$/m);
    if (match && match[1].trim()) return match[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('Không tìm thấy DB_URI (env hoặc apps/api/.env / .env.development)');
}

const csvCell = (v) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const notDeleted = { $or: [{ deletedAt: { $exists: false } }, { deletedAt: null }] };

async function main() {
  await mongoose.connect(readDbUri());
  const db = mongoose.connection.db;

  const categories = await db.collection('categories').find({}, { projection: { name: 1 } }).toArray();
  const categoryName = new Map(categories.map((c) => [String(c._id), c.name]));

  const products = await db
    .collection('products')
    .find(notDeleted, { projection: { title: 1, categoryId: 1, optionNames: 1, productType: 1, typeCode: 1, createdAt: 1 } })
    .sort({ createdAt: 1 })
    .toArray();

  // Số đang dùng theo từng từ loại (giữ typeCode đã đúng dạng mới, kể cả của sản phẩm đã xoá để không cấp trùng)
  const allWithCode = await db.collection('products').find({ typeCode: { $exists: true, $ne: '' } }, { projection: { typeCode: 1 } }).toArray();
  const usedNumbers = new Map();
  const words = Object.values(PRODUCT_TYPE_ABBR);
  for (const p of allWithCode) {
    const m = /^([A-Z]+)(\d+)$/.exec(p.typeCode);
    if (!m || !words.includes(m[1])) continue;
    if (!usedNumbers.has(m[1])) usedNumbers.set(m[1], new Set());
    usedNumbers.get(m[1]).add(Number(m[2]));
  }
  const nextCode = (word) => {
    if (!usedNumbers.has(word)) usedNumbers.set(word, new Set());
    const used = usedNumbers.get(word);
    let n = 1;
    while (used.has(n)) n++;
    used.add(n);
    return `${word}${String(n).padStart(2, '0')}`;
  };

  const rows = [];
  const plans = [];
  const summary = { ok: 0, skipOptions: 0, skipType: 0, conflict: 0, variantsChanged: 0 };

  for (const product of products) {
    const category = categoryName.get(String(product.categoryId)) || '';
    const base = { title: product.title, category, oldTypeCode: product.typeCode || '' };
    const productVariants = await db
      .collection('productVariants')
      .find({ productId: { $in: [product._id, String(product._id)] }, ...notDeleted }, { projection: { sku: 1, legacySku: 1, options: 1 } })
      .toArray();

    const names = (product.optionNames || []).map((n) => String(n).trim().toLowerCase());
    const colorIdx = names.findIndex((n) => n === 'color' || n === 'colors');
    const sizeIdx = names.indexOf('size');
    if (names.length !== 2 || colorIdx < 0 || sizeIdx < 0) {
      summary.skipOptions++;
      rows.push({ status: 'BỎ QUA: chưa chuyển sang Color × Size (' + (product.optionNames || []).join(' / ') + ')', ...base, variants: productVariants.length });
      continue;
    }

    const type = guessProductType(category, product.title) || product.productType;
    const word = type && PRODUCT_TYPE_ABBR[type];
    if (!word) {
      summary.skipType++;
      rows.push({ status: 'BỎ QUA: không đoán được loại (thêm rule vào guessProductType)', ...base, variants: productVariants.length });
      continue;
    }

    const keep = new RegExp(`^${word}\\d+$`).test(product.typeCode || '');
    const typeCode = keep ? product.typeCode : nextCode(word);

    const items = productVariants.map((v) => ({
      id: v._id,
      color: v.options[colorIdx] || '',
      size: v.options[sizeIdx] || '',
      oldSku: v.sku || '',
      legacySku: v.legacySku,
      newSku: buildPublicSku(typeCode, v.options[colorIdx] || '', v.options[sizeIdx] || ''),
    }));

    const count = new Map();
    for (const it of items) count.set(it.newSku, (count.get(it.newSku) || 0) + 1);
    const dupes = [...count].filter(([, c]) => c > 1).map(([sku]) => sku);

    const status = dupes.length ? 'TRÙNG SKU — sửa bảng COLOR_CODE rồi chạy lại' : 'OK';
    if (dupes.length) summary.conflict++;
    else summary.ok++;

    for (const it of items) {
      const changed = it.oldSku !== it.newSku;
      if (changed && !dupes.length) summary.variantsChanged++;
      rows.push({
        status: dupes.includes(it.newSku) ? 'TRÙNG SKU' : status,
        ...base,
        productType: type,
        newTypeCode: typeCode,
        color: it.color,
        size: it.size,
        oldSku: it.oldSku,
        newSku: it.newSku,
        changed: changed ? 'x' : '',
      });
    }

    if (!dupes.length) plans.push({ product, type, typeCode, items });
  }

  const header = ['status', 'title', 'category', 'productType', 'oldTypeCode', 'newTypeCode', 'color', 'size', 'oldSku', 'newSku', 'changed', 'variants'];
  const csv = [header.join(','), ...rows.map((r) => header.map((h) => csvCell(r[h])).join(','))].join('\n');
  fs.writeFileSync(OUT, '﻿' + csv, 'utf8');

  console.log(`Sản phẩm: ${products.length} | OK: ${summary.ok} | trùng SKU: ${summary.conflict} | chưa Color×Size: ${summary.skipOptions} | không rõ loại: ${summary.skipType}`);
  console.log(`Biến thể đổi SKU: ${summary.variantsChanged}`);
  console.log(`Báo cáo: ${OUT}`);

  if (!APPLY) {
    console.log('Chạy thử — chưa ghi gì vào DB. Thêm --apply để ghi.');
    await mongoose.disconnect();
    return;
  }

  const now = new Date();
  for (const { product, type, typeCode, items } of plans) {
    // updatedAt mới để cache danh sách sản phẩm (key theo products last-updated-at) tự hết hiệu lực
    await db.collection('products').updateOne({ _id: product._id }, { $set: { typeCode, productType: type, updatedAt: now } });
    const ops = items
      .filter((it) => it.oldSku !== it.newSku)
      .map((it) => ({
        updateOne: {
          filter: { _id: it.id },
          update: { $set: { sku: it.newSku, updatedAt: now, ...(it.oldSku && !it.legacySku ? { legacySku: it.oldSku } : {}) } },
        },
      }));
    if (ops.length) await db.collection('productVariants').bulkWrite(ops);
  }
  console.log(`Đã ghi ${plans.length} sản phẩm.`);
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
