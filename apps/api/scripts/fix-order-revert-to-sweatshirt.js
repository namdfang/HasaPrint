// Follow-up của fix-order-product-swap-seller-shipping.js (support case 11/2026):
// Order externalId=4218492712 (orderId TOPJPLSKLA2JB1XP) được yêu cầu GIỮ LẠI product
// `NCCD2PQSOIV9LTE8` (Unisex Crew Neck Sweatshirt) thay vì đổi sang JRDVKU11VY966A3O.
// Dùng chung mức shippingFee=5.5 như các order khác trong case này (theo yêu cầu, không phải
// Product.shippingFee mặc định của product này). basePrice/subTotal theo giá gốc variant
// Sand/2XL ($12.5) + shippingFee=5.5 => total=18.0. Idempotent: chạy lại nhiều lần ra cùng kết quả.
// Lệnh chạy: mongosh <DB_URI> apps/api/scripts/fix-order-revert-to-sweatshirt.js

const res = db.lineItems.updateOne(
  { _id: 'OQFLVMQ75IAA3Q0D' },
  {
    $set: {
      productId: 'NCCD2PQSOIV9LTE8',
      variantId: 'Q5Z5SPWZ56EG9XRJ',
      variantCode: 'VVHH9FGA',
      variantSku: 'PV-SW02-SND-2XL',
      providerSku: 'DF008-SAND-XXL',
      providerCode: 'PRINTIFY',
      optionNames: ['Color', 'Size'],
      options: ['Sand', '2XL'],
      variantLabel: 'Sand / 2XL',
      productTitle: 'Unisex Crew Neck Sweatshirt',
      productCode: '4123124124123',
      basePrice: 12.5,
      providerPrice: 0,
      printSideDelta: 0,
      shippingFee: 5.5,
      subTotal: 12.5,
      total: 12.5,
    },
  },
);
print(`lineItem matched=${res.matchedCount} modified=${res.modifiedCount}`);

db.orders.updateOne(
  { _id: 'TOPJPLSKLA2JB1XP' },
  { $set: { subTotal: 12.5, shippingFee: 5.5, extraItemFee: 0, total: 18.0 } },
);

print('=== VERIFY ===');
printjson(db.orders.findOne({ _id: 'TOPJPLSKLA2JB1XP' }, { subTotal: 1, shippingFee: 1, total: 1 }));
printjson(
  db.lineItems.findOne(
    { _id: 'OQFLVMQ75IAA3Q0D' },
    { productId: 1, variantId: 1, options: 1, basePrice: 1, subTotal: 1, total: 1, shippingFee: 1 },
  ),
);
