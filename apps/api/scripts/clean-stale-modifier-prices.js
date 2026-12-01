// Dọn các entry modifier override (modifier_prices) có name KHÔNG còn tồn tại trong
// Product.modifiers mặc định — data cũ trước variation-refactor còn printSide "front"/"back"
// làm seller thấy option lạ trên trang product detail (code hiện tại đã lọc ở BE resolveModifiers,
// script này dọn hẳn data gốc). Idempotent — chạy lại bất kỳ lúc nào cũng an toàn.
// Chạy local: mongosh mongodb://localhost:27017/hasaprint apps/api/scripts/clean-stale-modifier-prices.js
// Chạy VPS:   docker exec -i hasaprint-mongodb mongosh hasaprint < apps/api/scripts/clean-stale-modifier-prices.js

const TYPES = ['printSide', 'printType', 'shippingMethod'];
let updated = 0;
let deleted = 0;

db.modifier_prices.find({ deletedAt: null }).forEach((row) => {
  const product = db.products.findOne({ _id: row.productId }, { modifiers: 1 });

  if (!product) {
    // Product đã bị xoá → row override vô nghĩa
    db.modifier_prices.updateOne({ _id: row._id }, { $set: { deletedAt: new Date() } });
    deleted++;
    print(`DELETE (product not found) ${row.scope}/${row.ownerId} product=${row.productId}`);
    return;
  }

  const base = product.modifiers || {};
  const set = {};
  const removedNames = [];
  let remaining = 0;

  for (const type of TYPES) {
    const overrideList = (row.modifiers && row.modifiers[type]) || [];
    if (overrideList.length === 0) continue;

    const baseNames = new Set(((base[type]) || []).map((m) => m.name));
    const kept = overrideList.filter((m) => baseNames.has(m.name));
    remaining += kept.length;

    if (kept.length !== overrideList.length) {
      overrideList.filter((m) => !baseNames.has(m.name)).forEach((m) => removedNames.push(`${type}:${m.name}`));
      set[`modifiers.${type}`] = kept;
    }
  }

  if (removedNames.length === 0) return;

  if (remaining === 0) {
    db.modifier_prices.updateOne({ _id: row._id }, { $set: { deletedAt: new Date() } });
    deleted++;
    print(`DELETE (empty after clean) ${row.scope}/${row.ownerId} product=${row.productId} removed=[${removedNames.join(', ')}]`);
  } else {
    db.modifier_prices.updateOne({ _id: row._id }, { $set: set });
    updated++;
    print(`CLEAN ${row.scope}/${row.ownerId} product=${row.productId} removed=[${removedNames.join(', ')}]`);
  }
});

print(`Updated rows: ${updated}, soft-deleted rows: ${deleted}`);
