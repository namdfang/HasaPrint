/* Restore 2 sản phẩm (T-shirt + Wash) lên DB đích. Idempotent: xoá sạch variant cũ của 2 product rồi insert lại.
   Chạy:  MONGO_URI="mongodb://user:pass@host:27017/printverse?authSource=admin" node restore-products.cjs
   Kèm file products-bundle.json cùng thư mục. Backup DB trước khi chạy!  (thêm DRY=1 để chỉ kiểm tra)  */
const mongoose = require('mongoose');
const fs = require('fs');
const URI = process.env.MONGO_URI;
const DRY = process.env.DRY === '1';
if (!URI) { console.error('❌ Thiếu MONGO_URI'); process.exit(1); }

const bundle = JSON.parse(fs.readFileSync(__dirname + '/products-bundle.json', 'utf8'));
const DATE_FIELDS = ['createdAt', 'updatedAt', 'deletedAt'];
const revive = doc => { for (const f of DATE_FIELDS) if (typeof doc[f] === 'string') doc[f] = new Date(doc[f]); return doc; };

(async () => {
  await mongoose.connect(URI);
  const db = mongoose.connection.db;
  const ids = bundle.productIds;

  // 1) Kiểm tra dependency tồn tại trên DB đích
  const provOk = await db.collection('providers').countDocuments({ _id: { $in: bundle.deps.providerIds } });
  const catOk = await db.collection('categories').countDocuments({ _id: { $in: bundle.deps.categoryIds } });
  const imgOk = await db.collection('images').countDocuments({ _id: { $in: bundle.deps.imageIds } });
  console.log(`deps trên đích -> providers ${provOk}/${bundle.deps.providerIds.length} | categories ${catOk}/${bundle.deps.categoryIds.length} | images ${imgOk}/${bundle.deps.imageIds.length}`);
  if (provOk < bundle.deps.providerIds.length) console.warn('⚠ Thiếu provider — provider của variant sẽ không resolve.');
  if (catOk < bundle.deps.categoryIds.length) console.warn('⚠ Thiếu category.');
  if (imgOk < bundle.deps.imageIds.length) console.warn('⚠ Thiếu image doc — ảnh có thể không hiện (cần transfer ảnh + file R2 riêng).');

  if (DRY) { console.log(`\n[DRY] sẽ thay ${bundle.products.length} products + ${bundle.variants.length} variants cho productIds ${ids.join(', ')}`); await mongoose.disconnect(); return; }

  // 2) Xoá variant cũ (mọi trạng thái) + product cũ của 2 sản phẩm
  const delV = await db.collection('productVariants').deleteMany({ productId: { $in: ids } });
  const delP = await db.collection('products').deleteMany({ _id: { $in: ids } });
  console.log(`đã xoá cũ -> variants ${delV.deletedCount}, products ${delP.deletedCount}`);

  // 3) Insert mới
  await db.collection('products').insertMany(bundle.products.map(revive));
  await db.collection('productVariants').insertMany(bundle.variants.map(revive));
  console.log(`đã insert -> products ${bundle.products.length}, variants ${bundle.variants.length}`);

  // 4) Kiểm tra
  for (const id of ids) {
    const n = await db.collection('productVariants').countDocuments({ productId: id, deletedAt: { $exists: false } });
    const p = await db.collection('products').findOne({ _id: id }, { projection: { title: 1, 'providers.variantCount': 1, minPrice: 1, maxPrice: 1 } });
    console.log(`  ${id} "${p?.title}" -> live variants ${n}, providerVariantCount ${p?.providers?.[0]?.variantCount}, price ${p?.minPrice}-${p?.maxPrice}`);
  }
  await mongoose.disconnect();
  console.log('\n✅ DONE. Nhớ: FLUSH Redis product cache trên prod + restart API.');
})().catch(e => { console.error(e); process.exit(1); });
