#!/bin/bash
# HasaPrint — VPS deploy script (chạy trên VPS, từ repo root)
# Lần đầu setup xem: documents/Plans/deployment-ubuntu-vps.md
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")" && pwd)"
WEB_DEST="/var/www/hasaprint-web"

# Chống tràn RAM khi build trên VPS (Mongo/Redis/RabbitMQ/API vẫn đang chạy):
# - BUILD_HEAP_MB giới hạn heap V8 của MỖI process build (Node mặc định cho phình ~4GB → OOM đơ máy).
#   Build thiếu RAM sẽ FAIL với "heap out of memory" thay vì kéo sập cả server — chỉnh qua env nếu cần.
#   Default 1536MB (10/2026: 1024MB không đủ trên VPS hiện tại, phải luôn truyền tay BUILD_HEAP_MB=1536 mới
#   chạy được — nâng default để khỏi phải gõ lại mỗi lần). Nếu vẫn OOM: BUILD_HEAP_MB=1024 ./deploy.sh để hạ lại
#   — và XEM swapfile ở documents/Plans/deployment-ubuntu-vps.md §9.1.
# - nice -n 15: build nhường CPU cho API đang phục vụ request.
# - turbo --concurrency=1: build tuần tự từng package (shared → app), không chạy song song ngốn gấp đôi RAM.
# - NODE_OPTIONS áp cả cho bước "pnpm install" vì postinstall của 1 số package (sharp, canvas...) rebuild native
#   addon bằng node-gyp, có thể spike RAM không kém bước build nếu không cap.
BUILD_HEAP_MB="${BUILD_HEAP_MB:-1536}"
BUILD_ENV=(env NODE_OPTIONS="--max-old-space-size=${BUILD_HEAP_MB}")

cd "$REPO_DIR"

API_PORT=$(grep -E '^PORT=' apps/api/.env.production | head -1 | cut -d= -f2 | tr -d '"' || true)
API_PORT=${API_PORT:-3007}

DEPLOY_T0=$(date +%s)

# Đo thời gian từng bước — gọi step_start trước, step_end "<tên bước>" sau (10/2026: tìm bottleneck thật
# trên VPS, free -h/nproc khác hẳn máy dev nên không đoán được bước nào tốn RAM/thời gian nhất nếu không đo).
STEP_T0=0
step_start() { STEP_T0=$(date +%s); }
step_end() { echo "   ⏱  $1: $(( $(date +%s) - STEP_T0 ))s"; }

echo "→ Host: $(nproc) CPU core(s), RAM: $(free -h | awk '/^Mem:/{print $3"/"$2" used, "$7" available"}')"

echo "→ [1/6] Pulling latest code..."
step_start
git fetch origin main
git reset --hard origin/main
step_end "git pull"

echo "→ [2/6] Checking deps..."
# Bỏ qua "pnpm install" nếu pnpm-lock.yaml không đổi từ lần deploy trước (đa số lần deploy không thêm lib mới) —
# đỡ hẳn 1 bước tốn RAM/CPU (install + rebuild native addon). Hash lưu ngoài git (gitignore), nằm cạnh repo nên
# "git reset --hard" không xoá. node_modules thiếu (lần đầu, hoặc bị dọn tay) → vẫn install dù hash khớp.
LOCK_HASH_FILE="$REPO_DIR/.deploy-lockfile-hash"
NEW_LOCK_HASH=$(sha256sum pnpm-lock.yaml | awk '{print $1}')
OLD_LOCK_HASH=$(cat "$LOCK_HASH_FILE" 2>/dev/null || echo "")

step_start
if [ "$NEW_LOCK_HASH" = "$OLD_LOCK_HASH" ] && [ -d "$REPO_DIR/node_modules" ]; then
  echo "  pnpm-lock.yaml không đổi — skip install."
else
  echo "  pnpm-lock.yaml đổi (hoặc node_modules thiếu) — installing (heap cap ${BUILD_HEAP_MB}MB)..."
  nice -n 15 "${BUILD_ENV[@]}" pnpm install --frozen-lockfile --prefer-offline
  echo "$NEW_LOCK_HASH" > "$LOCK_HASH_FILE"
fi
step_end "pnpm install (hoặc skip)"

echo "→ [3-4/6] Building API + Web (heap cap ${BUILD_HEAP_MB}MB)..."
# Gộp 2 lệnh build cũ (build:api rồi build:web) thành 1 lần gọi turbo: tránh tính hash + build lại
# packages/shared 2 lần (mỗi build:xxx trước đây tự chạy turbo riêng). Vẫn --concurrency=1 nên không
# tăng RAM, chỉ đỡ overhead khởi động turbo 2 lần.
# FORCE_BUILD=1 ./deploy.sh để bỏ qua turbo cache hoàn toàn (chẩn đoán khi nghi ngờ build bị stale) —
# mặc định tắt vì cache giúp tránh build lại không cần thiết trên VPS yếu RAM.
TURBO_FORCE_FLAG=()
if [ "${FORCE_BUILD:-0}" = "1" ]; then
  echo "  FORCE_BUILD=1 — bỏ qua turbo cache, build lại toàn bộ."
  TURBO_FORCE_FLAG=(--force)
fi
step_start
nice -n 15 "${BUILD_ENV[@]}" pnpm turbo run build --filter=./apps/api --filter=./apps/web --concurrency=1 "${TURBO_FORCE_FLAG[@]}"
step_end "build API+Web (turbo)"

echo "→ [5/6] Reloading API (PM2 zero-downtime)..."
step_start
cd "$REPO_DIR/apps/api"
NODE_ENV=production pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save
step_end "pm2 reload"

echo "→ [6/6] Deploying Web static files..."
step_start
sudo cp -rT "$REPO_DIR/apps/web/dist-prod/" "$WEB_DEST/"
sudo chown -R www-data:www-data "$WEB_DEST"
step_end "copy web static"

echo "→ Health check (port $API_PORT)..."
sleep 3
# API chưa có endpoint /health — bất kỳ HTTP response nào (kể cả 404) chứng tỏ process sống
HTTP_CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${API_PORT}/api/v1" || echo 000)
if [ "$HTTP_CODE" != "000" ]; then
  echo "✅ Deploy complete — API is up (HTTP $HTTP_CODE) — tổng thời gian: $(( $(date +%s) - DEPLOY_T0 ))s"
else
  echo "❌ API health check FAILED — không kết nối được port ${API_PORT}"
  pm2 logs "$(grep -E '^APP_NAME=' apps/api/.env.production | cut -d= -f2 || echo hasaprint-api)" --lines 30 --nostream || true
  exit 1
fi
