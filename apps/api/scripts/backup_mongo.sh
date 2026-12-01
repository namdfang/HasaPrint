#!/bin/bash
set -euo pipefail

# ============ CONFIG ============
USER_NAME="namdfang"
BACKUP_DIR="/home/$USER_NAME/db_backups"
CONTAINER_NAME="hasaprint-mongodb"
DB_NAME="hasaprint"

# Google Drive (rclone remote) — để trống GDRIVE_REMOTE="" nếu không dùng nữa
# Tắt (10/2026): VPS hiện tại không có remote "ggdrive" trong rclone config (mất sau sự cố khôi phục dữ liệu),
# để nguyên sẽ làm script fail ở bước này mỗi đêm (set -euo pipefail) dù phần R2 — bước quan trọng — đã chạy xong.
GDRIVE_REMOTE=""
GDRIVE_DIR="backupDbHasaPrint"

# Cloudflare R2 (rclone remote tên "r2", xem hướng dẫn setup trong documents/Plans/deployment-ubuntu-vps.md)
# Bucket riêng PRIVATE cho backup — KHÔNG dùng bucket ảnh public "hasaprint"
R2_REMOTE="r2"
R2_BUCKET_PATH="hasaprint-db-backup/mongo"
R2_RETENTION_DAYS=30

RETENTION_DAYS=7 # giữ file local
DATE=$(date +%Y-%m-%d_%H-%M-%S)
# ================================

mkdir -p "$BACKUP_DIR"
BACKUP_FILE="$BACKUP_DIR/mongo_${DB_NAME}_${DATE}.archive.gz"

echo "[$(date)] ⏳ Starting mongodump for $DB_NAME"

docker exec "$CONTAINER_NAME" mongodump --db="$DB_NAME" --archive --gzip > "$BACKUP_FILE"

if [ ! -s "$BACKUP_FILE" ]; then
  echo "❌ Backup file is empty — failed"
  rm -f "$BACKUP_FILE"
  exit 1
fi

SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
echo "✅ Dump OK — $BACKUP_FILE ($SIZE)"

echo "⏫ Uploading to R2 ($R2_REMOTE:$R2_BUCKET_PATH)..."
rclone copy "$BACKUP_FILE" "$R2_REMOTE:$R2_BUCKET_PATH" -v

echo "🧹 Cleaning R2 backups older than $R2_RETENTION_DAYS days..."
rclone delete "$R2_REMOTE:$R2_BUCKET_PATH" --min-age "${R2_RETENTION_DAYS}d" -v || true

if [ -n "$GDRIVE_REMOTE" ]; then
  echo "⏫ Uploading to Drive..."
  rclone copy "$BACKUP_FILE" "$GDRIVE_REMOTE:$GDRIVE_DIR" -v
fi

echo "🧹 Cleaning local files older than $RETENTION_DAYS days..."
find "$BACKUP_DIR" -type f -name "mongo_${DB_NAME}_*.archive.gz" -mtime +$RETENTION_DAYS -exec rm {} \;

echo "[$(date)] 🎉 Done"
