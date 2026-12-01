// Fix data cho 1 nhóm order cụ thể (support case 11/2026): đổi productId/variantId của
// 4 lineItem đang trỏ sai sang product `JRDVKU11VY966A3O` (giữ nguyên Color/Size cũ),
// tính lại basePrice/subTotal theo printSide delta của product mới, đồng bộ shippingMethod
// 'Ship By Seller' + cộng thêm shippingFee=5.5 (lấy từ Product.modifiers.shippingMethod)
// vào total của cả 7 order liên quan (4 order đổi product + 3 order đã đúng product từ trước).
// Hardcode orderId/lineItemId/variantId — CHỈ dùng lại cho đúng case này, không generic.
// Idempotent: chạy lại nhiều lần ra cùng kết quả (set giá trị tuyệt đối, không $inc).
// Lệnh chạy: mongosh <DB_URI> apps/api/scripts/fix-order-product-swap-seller-shipping.js

const swaps = [
  {
    orderId: '1VWC9JU7D1L0G9RG',
    lineItemId: 'PUO1EC014Q5SCC3Q',
    variantId: 'A6UBU7GI6EWIXOMC',
    variantCode: '9I0B61PW',
    variantSku: 'PV-TS03-SND-L',
    options: ['Sand', 'L'],
    price: 6.5,
    printSideDelta: 2.8, // '2 side'
  },
  {
    orderId: 'TOPJPLSKLA2JB1XP',
    lineItemId: 'OQFLVMQ75IAA3Q0D',
    variantId: 'APJS8R1IZ0LNRU2E',
    variantCode: '3WEIXA7B',
    variantSku: 'PV-TS03-SND-2XL',
    options: ['Sand', '2XL'],
    price: 7,
    printSideDelta: 0, // '1 side'
  },
  {
    orderId: 'B555MS0F5L43QDHG',
    lineItemId: 'U5L42K61V5F7AR1W',
    variantId: 'A6UBU7GI6EWIXOMC',
    variantCode: '9I0B61PW',
    variantSku: 'PV-TS03-SND-L',
    options: ['Sand', 'L'],
    price: 6.5,
    printSideDelta: 0,
  },
  {
    orderId: 'CC18VJRYI2JA39N2',
    lineItemId: '238RUU9ZGUWA3IYT',
    variantId: 'IH6XKTQQH4U5GWCW',
    variantCode: '9XAGCGG1',
    variantSku: 'PV-TS03-SND-XL',
    options: ['Sand', 'XL'],
    price: 6.5,
    printSideDelta: 0,
  },
];

const NEW_PRODUCT_ID = 'JRDVKU11VY966A3O';
const PRODUCT_TITLE = 'Gildan 5000 T-shirt (Print Size 38x58cm)';
const PRODUCT_CODE = '213213213213';
const PROVIDER_CODE = 'PRINTIFY';
const SHIPPING_FEE = 5.5;

for (const s of swaps) {
  const basePrice = Number((s.price + s.printSideDelta).toFixed(2));
  const res = db.lineItems.updateOne(
    { _id: s.lineItemId },
    {
      $set: {
        productId: NEW_PRODUCT_ID,
        variantId: s.variantId,
        variantCode: s.variantCode,
        variantSku: s.variantSku,
        providerSku: '',
        providerCode: PROVIDER_CODE,
        optionNames: ['Color', 'Size'],
        options: s.options,
        variantLabel: s.options.join(' / '),
        productTitle: PRODUCT_TITLE,
        productCode: PRODUCT_CODE,
        basePrice: basePrice,
        providerPrice: 0,
        printSideDelta: s.printSideDelta,
        shippingFee: SHIPPING_FEE,
        subTotal: basePrice,
        total: basePrice,
      },
    },
  );
  print(`${s.orderId} lineItem matched=${res.matchedCount} modified=${res.modifiedCount}`);
}

// 3 order còn lại đã đúng product từ trước — chỉ đồng bộ shippingFee snapshot trên lineItem
const alreadyCorrect = [
  'AJE2QDV0RJWDAE50',
  'TQ8SXTR0AT7DY013',
  'UBYP2M0XIR3O14I6',
  'BQP6686F9NLDD9PI',
];
db.lineItems.updateMany(
  { _id: { $in: alreadyCorrect } },
  { $set: { shippingFee: SHIPPING_FEE } },
);

// Rollup lại subTotal/shippingFee/total cấp order từ lineItems
const orderIds = [
  '1VWC9JU7D1L0G9RG',
  'TOPJPLSKLA2JB1XP',
  'B555MS0F5L43QDHG',
  'CC18VJRYI2JA39N2',
  '3N1QIS990K9QZJRD',
  '48VTMABUTQWX88WO',
  'PVU0OMRQ4WMJH0CZ',
];

for (const orderId of orderIds) {
  const items = db.lineItems.find({ orderId: orderId }).toArray();
  const subTotal = items.reduce((sum, li) => sum + (li.subTotal || 0), 0);
  const extraItemFee = items.reduce((sum, li) => sum + (li.extraItemFee || 0), 0);
  const total = Number((subTotal + SHIPPING_FEE + extraItemFee).toFixed(2));
  db.orders.updateOne(
    { _id: orderId },
    {
      $set: {
        subTotal: Number(subTotal.toFixed(2)),
        shippingFee: SHIPPING_FEE,
        extraItemFee: extraItemFee,
        total: total,
      },
    },
  );
}

print('=== VERIFY ===');
printjson(
  db.orders
    .find({ _id: { $in: orderIds } }, { subTotal: 1, shippingFee: 1, total: 1 })
    .toArray(),
);
