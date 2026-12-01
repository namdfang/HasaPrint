// Dọn khẩn cấp file print-ready local quá cũ khi VPS đầy đĩa — cùng tiêu chí với cron
// PRINT-READY-CLEANUP (02:15 hàng ngày, xem cronjob/jobs/print-ready-cleanup.job.ts): ảnh
// isPrintReady + storage='local' có createdAt quá CUTOFF_DAYS ngày. Dùng khi cần dọn NGAY,
// không chờ cron (hoặc để kiểm tra cron có đang chạy hay không).
//
// mongosh KHÔNG có quyền xoá file trên đĩa -> script in ra các lệnh `rm -f` (đường dẫn TƯƠNG
// ĐỐI, ghép với $PRINT_READY_DIR ở shell) thay vì tự xoá, rồi mới $unset localPath/previewLocalPath
// trong DB để khớp thực tế trên đĩa (giống đúng logic uploadService.cleanupOldPrintReadyFiles).
//
// Chạy (CUTOFF_DAYS=0 nghĩa là dọn hết, kể cả file mới tạo hôm nay — chỉ dùng khi đĩa đã đầy khẩn cấp):
//   CUTOFF_DAYS=0 mongosh "$DB_URI" --quiet apps/api/scripts/cleanup-print-ready-files.js > /tmp/cleanup-print-ready.sh
//   PRINT_READY_DIR="$HOME/hasaprint-data/print-ready" bash /tmp/cleanup-print-ready.sh
//
// Idempotent: chạy lại nhiều lần không sao, lần sau sẽ không còn gì để dọn (localPath đã rỗng).

const cutoffDays = Number(process.env.CUTOFF_DAYS || 1);
const cutoff = new Date(Date.now() - cutoffDays * 24 * 60 * 60 * 1000);

const images = db.images
  .find(
    {
      isPrintReady: true,
      storage: 'local',
      localPath: { $exists: true, $ne: '' },
      createdAt: { $lte: cutoff },
    },
    { localPath: 1, previewLocalPath: 1 },
  )
  .toArray();

print(`#!/bin/bash`);
print(`# scanned=${images.length} images (createdAt <= ${cutoff.toISOString()}, CUTOFF_DAYS=${cutoffDays})`);
print(`set -uo pipefail`);
print(`PRINT_READY_DIR="\${PRINT_READY_DIR:-$HOME/hasaprint-data/print-ready}"`);

for (const image of images) {
  for (const relPath of [image.localPath, image.previewLocalPath]) {
    if (relPath) {
      print(`rm -f "$PRINT_READY_DIR/${relPath}"`);
    }
  }
}

const unsetResult = db.images.updateMany(
  {
    isPrintReady: true,
    storage: 'local',
    localPath: { $exists: true, $ne: '' },
    createdAt: { $lte: cutoff },
  },
  { $set: { localPath: '', previewLocalPath: '' } },
);

print(`echo "Done — deleted files for ${images.length} images; DB localPath cleared: ${unsetResult.modifiedCount}"`);
