// Xoá order + lineItems theo externalId. Logs nằm trong field `logs` embedded của order nên tự mất theo.
// orbitUploads KHÔNG xoá — dedupe theo sourceUrl xuyên order, không gắn riêng 1 order nào.
// Chạy preview trước (CONFIRM_DELETE=false mặc định) để soát đúng order rồi mới đổi true và chạy lại.
// Lệnh chạy: mongosh mongodb://localhost:27017/hasaprint apps/api/scripts/delete-orders-by-external-id.js

const EXTERNAL_IDS = [
  '577632224568185477',
  '577632065201214230',
  '577632359757484718',
  '577631827375002353',
  '577631979556737825',
];

const CONFIRM_DELETE = false; // đổi thành true sau khi soát kỹ phần preview dưới

const matchedOrders = db.orders
  .find(
    { externalId: { $in: EXTERNAL_IDS } },
    { externalId: 1, userId: 1, status: 1, createdAt: 1 },
  )
  .toArray();

print(`Tìm thấy ${matchedOrders.length}/${EXTERNAL_IDS.length} externalId khớp order trong DB:`);
matchedOrders.forEach((o) => {
  print(`  _id=${o._id} externalId=${o.externalId} userId=${o.userId} status=${o.status} createdAt=${o.createdAt}`);
});

const foundExternalIds = matchedOrders.map((o) => o.externalId);
const notFound = EXTERNAL_IDS.filter((id) => !foundExternalIds.includes(id));
if (notFound.length) {
  print(`KHÔNG tìm thấy order cho externalId: ${notFound.join(', ')}`);
}

const orderIds = matchedOrders.map((o) => o._id);
const lineItemCount = db.lineItems.countDocuments({ orderId: { $in: orderIds.map(String) } });
print(`Sẽ xoá kèm ${lineItemCount} lineItems thuộc các order trên.`);

if (!CONFIRM_DELETE) {
  print('\nCONFIRM_DELETE=false -> CHƯA xoá gì. Soát kỹ danh sách trên, đổi CONFIRM_DELETE=true rồi chạy lại để xoá thật.');
} else {
  const lineItemsDeleted = db.lineItems.deleteMany({ orderId: { $in: orderIds.map(String) } });
  const ordersDeleted = db.orders.deleteMany({ externalId: { $in: EXTERNAL_IDS } });
  print(`\nĐã xoá orders: ${ordersDeleted.deletedCount}`);
  print(`Đã xoá lineItems: ${lineItemsDeleted.deletedCount}`);
}
