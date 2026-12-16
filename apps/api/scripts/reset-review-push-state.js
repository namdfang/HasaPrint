// Reset TOÀN BỘ trạng thái soát đơn + đẩy design/mockup lên orbit + bản resize print-ready để test lại từ đầu.
// GIỮ NGUYÊN: order.status, artwork/mockup gốc, logs.
// Chạy: mongosh mongodb://localhost:27017/hasaprint apps/api/scripts/reset-review-push-state.js
// SAU ĐÓ xoá file print-ready trên disk: rm -rf $PRINT_READY_DIR/* (mặc định ~/hasaprint-data/print-ready/*)

const orders = db.orders.updateMany(
  {},
  {
    $unset: {
      reviewStatus: '',
      reviewedAt: '',
      designPushStatus: '',
      designPushAccount: '',
      designPushError: '',
      designPushProgress: '',
      designPushedAt: '',
    },
  },
);

const lineItems = db.lineItems.updateMany(
  {},
  { $unset: { reviewStatus: '', reviewedById: '', reviewedAt: '', reviewNote: '' } },
);

// Xoá record đẩy orbit — reset luôn dedupe (lần đẩy sau sẽ upload + saveUpload lại từ đầu).
const orbitUploads = db.orbitUploads.deleteMany({});

// Gỡ dấu "đã đẩy" trên ảnh (print-ready/artwork từng được set remoteName/remoteUrl).
const images = db.images.updateMany(
  { $or: [{ remoteName: { $exists: true } }, { remoteUrl: { $exists: true } }, { remotePushedAt: { $exists: true } }] },
  { $unset: { remoteName: '', remoteUrl: '', remotePushedAt: '' } },
);

// Reset bản resize print-ready: gỡ map trên line item + xoá ImageEntity print-ready (doc có localPath).
// Nhớ xoá thêm file trên disk (xem hướng dẫn đầu file) — DB không tự xoá được file.
const printReadyMaps = db.lineItems.updateMany(
  { printReadyImageIds: { $exists: true } },
  { $unset: { printReadyImageIds: '' } },
);
const printReadyImages = db.images.deleteMany({ localPath: { $exists: true } });

print(`orders reset:            ${orders.modifiedCount}/${orders.matchedCount}`);
print(`lineItems reset:         ${lineItems.modifiedCount}/${lineItems.matchedCount}`);
print(`orbitUploads xoá:         ${orbitUploads.deletedCount}`);
print(`images gỡ remote:        ${images.modifiedCount}/${images.matchedCount}`);
print(`lineItems gỡ print-ready: ${printReadyMaps.modifiedCount}`);
print(`images print-ready xoá:   ${printReadyImages.deletedCount}`);
