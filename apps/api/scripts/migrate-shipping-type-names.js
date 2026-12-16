// Đổi tên shipping type: 'Ship By Label' → 'Customer Label', 'Ship By Seller' → 'Factory Label'
// ở Product.modifiers, override giá theo khách (modifier_prices) và line item đã tạo.
// Chạy TRƯỚC khi khởi động code mới (code mới chỉ nhận tên mới trong DB). Idempotent.
// Option SHIPPING TYPE cũ trong productVariants.options giữ nguyên (code vẫn đọc được tên cũ ở đó).
// Chạy local: mongosh mongodb://localhost:27017/hasaprint apps/api/scripts/migrate-shipping-type-names.js
// Chạy VPS:   docker exec -i hasaprint-mongodb mongosh hasaprint < apps/api/scripts/migrate-shipping-type-names.js

const RENAMES = [
  ['Ship By Label', 'Customer Label'],
  ['Ship By Seller', 'Factory Label'],
];

for (const [from, to] of RENAMES) {
  const filter = { 'modifiers.shippingMethod.name': from };
  const update = { $set: { 'modifiers.shippingMethod.$[m].name': to } };
  const options = { arrayFilters: [{ 'm.name': from }] };

  const products = db.products.updateMany(filter, update, options);
  const prices = db.modifier_prices.updateMany(filter, update, options);
  const lineItems = db.lineItems.updateMany({ shippingMethod: from }, { $set: { shippingMethod: to } });

  print(
    `${from} → ${to}: products ${products.modifiedCount}, modifier_prices ${prices.modifiedCount}, lineItems ${lineItems.modifiedCount}`,
  );
}
