// Đẩy danh mục sản phẩm từ DB local lên DB khác (production): thay toàn bộ sản phẩm bên đích bằng sản phẩm bên nguồn.
//
// 1) Local:  cd apps/api && node scripts/sync-catalog.js export [--skip-hidden] [--out catalog-export.json.gz]
//    Xuất sản phẩm chưa xoá (giữ nguyên trạng thái Active/Inactive/Hidden; --skip-hidden bỏ sản phẩm đang ẩn),
//    biến thể chưa xoá của chúng, ảnh sản phẩm được tham chiếu, category, provider được dùng.
// 2) Chép file lên VPS (scp), rồi trên VPS:
//    cd /var/www/hasaprint/apps/api && NODE_ENV=production node scripts/sync-catalog.js import /tmp/catalog-export.json.gz
//    Mặc định CHẠY THỬ: in DB đích + số liệu sẽ đổi. Thêm --apply để ghi.
//
// Khi --apply, phía đích:
// - Soft-delete (deletedAt) mọi sản phẩm + biến thể KHÔNG có trong file → khôi phục được bằng cách gỡ deletedAt.
// - Ghi đè (theo _id) product, productVariant, image, category có trong file; updatedAt sản phẩm = lúc chạy để cache Redis
//   danh sách sản phẩm (key theo products last-updated-at) tự hết hạn.
// - Provider: chỉ thêm nếu đích chưa có _id đó, không ghi đè cấu hình provider của đích.
// - KHÔNG đụng bảng giá (price_groups, price_group_items, modifier_prices, customer_prices), user, đơn, system config.
//   Script chỉ báo số dòng giá / cấu hình còn trỏ tới sản phẩm cũ để admin xử lý tay.
//
// DB: env DB_URI, không có thì đọc DB_URI trong .env.$NODE_ENV → .env.production → .env.development → .env (thư mục apps/api).
// Chạy trước khi import: backup DB đích (scripts/backup_mongo.sh) và deploy code mới nhất lên VPS.

/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const mongoose = require('mongoose');

const { EJSON } = mongoose.mongo.BSON;
const [cmd, ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(name);
const opt = (name, fallback) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : fallback;
};

function readDbUri() {
  if (process.env.DB_URI) return process.env.DB_URI;
  const files = [process.env.NODE_ENV && `.env.${process.env.NODE_ENV}`, '.env.production', '.env.development', '.env'].filter(Boolean);
  for (const file of files) {
    const full = path.resolve(file);
    if (!fs.existsSync(full)) continue;
    const match = fs.readFileSync(full, 'utf8').match(/^DB_URI=(.*)$/m);
    if (match && match[1].trim()) return match[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('Không tìm thấy DB_URI');
}

const notDeleted = { $or: [{ deletedAt: { $exists: false } }, { deletedAt: null }] };
const ids = (docs) => docs.map((d) => d._id);

async function connect() {
  const uri = readDbUri();
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const host = uri.replace(/\/\/[^@]*@/, '//***@').replace(/\?.*$/, '');
  console.log(`DB: ${host} (database "${db.databaseName}")`);
  return db;
}

async function exportCatalog() {
  const db = await connect();
  const productFilter = flag('--skip-hidden') ? { ...notDeleted, isHidden: { $ne: true } } : notDeleted;
  const products = await db.collection('products').find(productFilter).toArray();
  const productIds = ids(products);
  const variants = await db
    .collection('productVariants')
    .find({ productId: { $in: [...productIds, ...productIds.map(String)] }, ...notDeleted })
    .toArray();

  const categories = await db.collection('categories').find(notDeleted).toArray();
  const imageIds = new Set();
  for (const doc of [...products, ...categories]) {
    for (const id of doc.imageIds || []) imageIds.add(id);
    if (doc.imageId) imageIds.add(doc.imageId);
  }
  const images = await db.collection('images').find({ _id: { $in: [...imageIds] } }).toArray();

  const providerIds = new Set(variants.map((v) => v.providerId).filter(Boolean));
  for (const p of products) for (const pr of p.providers || []) if (pr.providerId) providerIds.add(pr.providerId);
  const providers = await db.collection('providers').find({ _id: { $in: [...providerIds] } }).toArray();

  const out = path.resolve(opt('--out', 'catalog-export.json.gz'));
  const payload = { exportedAt: new Date(), products, productVariants: variants, images, categories, providers };
  fs.writeFileSync(out, zlib.gzipSync(EJSON.stringify(payload, { relaxed: false })));

  const hidden = products.filter((p) => p.isHidden).length;
  console.log(`Sản phẩm: ${products.length} (đang ẩn: ${hidden}) | biến thể: ${variants.length} | ảnh: ${images.length} | category: ${categories.length} | provider: ${providers.length}`);
  const missingImages = imageIds.size - images.length;
  if (missingImages) console.log(`⚠ ${missingImages} ảnh được tham chiếu nhưng không có trong collection images`);
  console.log(`File: ${out}`);
}

const COLLECTIONS = { categories: 'categories', images: 'images', products: 'products', productVariants: 'productVariants', providers: 'providers' };
const idStr = (v) => (v && v._bsontype === 'ObjectId' ? v.toHexString() : typeof v === 'string' ? v : null);

// Thay mọi giá trị id (chuỗi/ObjectId) có trong idMap, ở bất kỳ độ sâu nào (_id, categoryId, imageIds, parentId, providerId...).
function replaceIds(node, idMap) {
  if (Array.isArray(node)) return node.map((v) => replaceIds(v, idMap));
  const s = idStr(node);
  if (s !== null) return idMap.has(s) ? idMap.get(s) : node;
  if (node && typeof node === 'object' && !(node instanceof Date) && !node._bsontype) {
    for (const k of Object.keys(node)) node[k] = replaceIds(node[k], idMap);
  }
  return node;
}

// Unique index của đích (vd categories.name/code, images.key, products.code, productVariants.code): bản ghi của file trùng
// giá trị với một bản ghi của đích (kể cả đã xoá) nhưng khác _id → dùng _id của đích, rồi đổi mọi chỗ tham chiếu trong file.
// Kiểm tra hết TRƯỚC khi ghi để không còn ghi dở dang giữa chừng.
async function remapUniqueConflicts(db, data) {
  const idMap = new Map();
  const remaps = [];
  for (const [key, name] of Object.entries(COLLECTIONS)) {
    const docs = data[key] || [];
    const indexes = await db.collection(name).indexes().catch(() => []); // collection chưa tồn tại ở đích
    const fields = indexes
      .filter((ix) => ix.unique && !ix.partialFilterExpression && Object.keys(ix.key).length === 1 && !ix.key._id)
      .map((ix) => Object.keys(ix.key)[0]);
    if (!docs.length || !fields.length) continue;
    const lookups = {};
    for (const f of fields) {
      const values = [...new Set(docs.map((d) => d[f]).filter((v) => v !== undefined && v !== null))];
      const hits = await db.collection(name).find({ [f]: { $in: values } }, { projection: { [f]: 1 } }).toArray();
      lookups[f] = new Map(hits.map((h) => [h[f], h._id]));
    }
    const taken = new Map(docs.map((d) => [idStr(d._id), `_id ${idStr(d._id)} trong file`]));
    for (const doc of docs) {
      const id = idStr(doc._id);
      const targets = new Map();
      for (const f of fields) {
        const hit = lookups[f].get(doc[f]);
        if (hit !== undefined && idStr(hit) !== id) targets.set(idStr(hit), { raw: hit, field: f });
      }
      if (!targets.size) continue;
      const label = doc.name || doc.title || doc.code || doc.key || id;
      if (targets.size > 1) throw new Error(`${name} "${label}" trùng unique với ${targets.size} bản ghi khác nhau ở đích — sửa tay trước khi import`);
      const [[toStr, { raw, field }]] = [...targets];
      if (taken.has(toStr)) throw new Error(`${name}: "${label}" và "${taken.get(toStr)}" cùng trùng bản ghi ${toStr} của đích — sửa tay trước khi import`);
      taken.set(toStr, label);
      idMap.set(id, raw);
      remaps.push({ collection: name, field, label, from: id, to: toStr });
    }
  }
  if (idMap.size) for (const key of Object.keys(COLLECTIONS)) data[key] = replaceIds(data[key] || [], idMap);
  return remaps;
}

async function importCatalog(file) {
  if (!file || !fs.existsSync(file)) throw new Error('Thiếu file export: node scripts/sync-catalog.js import <file.json.gz>');
  const data = EJSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'), { relaxed: false });
  const apply = flag('--apply');
  const db = await connect();
  console.log(`File xuất lúc ${new Date(data.exportedAt).toISOString()}: ${data.products.length} sản phẩm, ${data.productVariants.length} biến thể`);

  const remaps = await remapUniqueConflicts(db, data);

  const newProductIds = new Set(data.products.map((p) => String(p._id)));
  const newVariantIds = new Set(data.productVariants.map((v) => String(v._id)));

  const targetProducts = await db.collection('products').find(notDeleted, { projection: { title: 1 } }).toArray();
  const toRetire = targetProducts.filter((p) => !newProductIds.has(String(p._id)));
  const retireIds = ids(toRetire);
  const variantsToRetire = await db
    .collection('productVariants')
    .countDocuments({ productId: { $in: [...retireIds, ...retireIds.map(String)] }, ...notDeleted });
  const existingProviders = new Set(ids(await db.collection('providers').find({}, { projection: { _id: 1 } }).toArray()).map(String));
  const providersToAdd = data.providers.filter((p) => !existingProviders.has(String(p._id)));
  const overlap = targetProducts.length - toRetire.length;

  console.log(`\nĐích đang có ${targetProducts.length} sản phẩm chưa xoá.`);
  console.log(`- Soft-delete: ${toRetire.length} sản phẩm (${variantsToRetire} biến thể) không có trong file`);
  toRetire.slice(0, 50).forEach((p) => console.log(`    · ${p._id}  ${p.title}`));
  if (toRetire.length > 50) console.log(`    · … và ${toRetire.length - 50} sản phẩm khác`);
  console.log(`- Ghi đè/thêm: ${data.products.length} sản phẩm (${overlap} trùng _id với đích), ${data.productVariants.length} biến thể, ${data.images.length} ảnh, ${data.categories.length} category`);
  console.log(`- Provider thêm mới: ${providersToAdd.length ? providersToAdd.map((p) => p.name).join(', ') : 'không'}`);
  if (remaps.length) {
    console.log(`- Trùng unique index với đích nhưng khác _id → dùng _id của đích: ${remaps.length}`);
    const byColl = remaps.reduce((acc, r) => ((acc[r.collection] = (acc[r.collection] || 0) + 1), acc), {});
    console.log(`    ${Object.entries(byColl).map(([c, n]) => `${c}: ${n}`).join(' · ')}`);
    remaps.slice(0, 20).forEach((r) => console.log(`    · ${r.collection}.${r.field} ${r.label}: ${r.from} → ${r.to}`));
    if (remaps.length > 20) console.log(`    · … và ${remaps.length - 20} bản ghi khác`);
  }

  // Những thứ KHÔNG được đổi nhưng còn trỏ tới sản phẩm/biến thể cũ
  const priceItems = await db.collection('price_group_items').countDocuments({ variantId: { $nin: [...newVariantIds] } });
  const modifierPrices = await db.collection('modifier_prices').countDocuments({ productId: { $nin: [...newProductIds] }, ...notDeleted });
  const usersLimited = await db.collection('users').countDocuments({ visibleProductIds: { $elemMatch: { $nin: [...newProductIds] } } });
  const targetCategories = await db.collection('categories').find(notDeleted, { projection: { name: 1 } }).toArray();
  const newCategoryIds = new Set(data.categories.map((c) => String(c._id)));
  const extraCategories = targetCategories.filter((c) => !newCategoryIds.has(String(c._id)));
  console.log('\nKhông đổi, cần xem lại sau khi import:');
  console.log(`- price_group_items trỏ tới biến thể không có trong file: ${priceItems} (giá theo nhóm của sản phẩm mới phải nhập lại trên đích)`);
  console.log(`- modifier_prices của sản phẩm không có trong file: ${modifierPrices}`);
  console.log(`- user bị giới hạn catalog (visibleProductIds) có sản phẩm cũ: ${usersLimited}`);
  console.log(`- category chỉ có ở đích (giữ nguyên): ${extraCategories.length}${extraCategories.length ? ' — ' + extraCategories.map((c) => c.name).join(', ') : ''}`);

  if (!apply) {
    console.log('\nChạy thử — chưa ghi gì. Thêm --apply để ghi.');
    return;
  }

  const now = new Date();
  if (retireIds.length) {
    await db.collection('products').updateMany({ _id: { $in: retireIds } }, { $set: { deletedAt: now, updatedAt: now } });
    await db
      .collection('productVariants')
      .updateMany({ productId: { $in: [...retireIds, ...retireIds.map(String)] }, ...notDeleted }, { $set: { deletedAt: now } });
  }

  const replaceAll = async (name, docs, patch = {}) => {
    if (!docs.length) return;
    await db.collection(name).bulkWrite(
      docs.map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: { ...doc, ...patch }, upsert: true } })),
      { ordered: false },
    );
  };
  await replaceAll('categories', data.categories);
  await replaceAll('images', data.images);
  await replaceAll('productVariants', data.productVariants);
  await replaceAll('products', data.products, { updatedAt: now });
  if (providersToAdd.length) await db.collection('providers').insertMany(providersToAdd);

  console.log(`\nĐã ghi. Soft-delete ${toRetire.length} sản phẩm cũ, ghi ${data.products.length} sản phẩm.`);
  console.log('Tiếp theo: pm2 restart API (hoặc xoá cache Redis product*) rồi mở Catalog kiểm tra.');
}

(async () => {
  try {
    if (cmd === 'export') await exportCatalog();
    else if (cmd === 'import') await importCatalog(rest.find((a) => !a.startsWith('--')));
    else console.log('Dùng: node scripts/sync-catalog.js export [--skip-hidden] [--out file] | import <file> [--apply]');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
