// Follow-up của fix-order-product-swap-seller-shipping.js (support case 11/2026):
// Order externalId=4211218909 (orderId PVU0OMRQ4WMJH0CZ) có 2 line item — cộng thêm
// extraItemFee=$4.5 vào item thứ 2 (BQP6686F9NLDD9PI, Ash/M) theo yêu cầu.
// subTotal cấp order giữ nguyên (chỉ tính basePrice*qty, không gồm extraItemFee);
// total = subTotal(13) + shippingFee(5.5) + extraItemFee(4.5) = 23.0.
// Idempotent: chạy lại nhiều lần ra cùng kết quả.
// Lệnh chạy: mongosh <DB_URI> apps/api/scripts/fix-order-add-extra-item-fee.js

const EXTRA_ITEM_FEE = 4.5;

const res = db.lineItems.updateOne(
  { _id: 'BQP6686F9NLDD9PI' },
  { $set: { extraItemFee: EXTRA_ITEM_FEE, total: Number((6.5 + EXTRA_ITEM_FEE).toFixed(2)) } },
);
print(`lineItem matched=${res.matchedCount} modified=${res.modifiedCount}`);

const orderId = 'PVU0OMRQ4WMJH0CZ';
const items = db.lineItems.find({ orderId: orderId }).toArray();
const subTotal = items.reduce((sum, li) => sum + (li.basePrice || 0), 0);
const extraItemFee = items.reduce((sum, li) => sum + (li.extraItemFee || 0), 0);
const shippingFee = 5.5;
const total = Number((subTotal + shippingFee + extraItemFee).toFixed(2));

db.orders.updateOne(
  { _id: orderId },
  { $set: { subTotal: subTotal, shippingFee: shippingFee, extraItemFee: extraItemFee, total: total } },
);

print('=== VERIFY ===');
printjson(db.orders.findOne({ _id: orderId }, { subTotal: 1, shippingFee: 1, extraItemFee: 1, total: 1 }));
printjson(
  db.lineItems
    .find({ orderId: orderId }, { basePrice: 1, extraItemFee: 1, shippingFee: 1, total: 1 })
    .toArray(),
);
