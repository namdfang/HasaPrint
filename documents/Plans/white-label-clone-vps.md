> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# White-label Clone — Deploy bản PrintVerse độc lập thứ 2

> **Mục tiêu:** Dùng cùng codebase PrintVerse, deploy thêm 1 **instance hoàn toàn độc lập** (VPS riêng, domain riêng, DB riêng) cho 1 brand/khách hàng khác, có **migrate toàn bộ data** từ bản prod hiện tại sang.
>
> **Tham chiếu bắt buộc đọc trước:** [deployment-ubuntu-vps.md](./deployment-ubuntu-vps.md) — tài liệu này CHỈ nêu phần khác biệt (delta), không lặp lại các bước setup VPS/Nginx/PM2 cơ bản.

---

## 1. Quyết định đã chốt (đừng đổi khi làm giữa đường)

| Vấn đề | Quyết định |
|---|---|
| Provider API / Telegram bot / SMTP | **Tách riêng hoàn toàn** cho instance mới — KHÔNG dùng chung credentials thật với instance hiện tại |
| Data | Migrate **toàn bộ** từ MongoDB prod hiện tại (không setup DB trống) |
| Branding (logo/title/mail-from) | Chỉ liệt kê checklist ở đây — **chưa sửa code**, tự làm sau khi cần |

---

## 2. Rủi ro lớn nhất — đọc trước khi restore data

Data migrate sang chứa **orders/transactions/provider-orders thật** đã từng gửi tới nhà cung cấp/khách hàng thật. Nếu instance mới khởi động với cron/BullMQ bật ngay (refresh tracking, scan email, gọi API provider...) mà lỡ còn sót credentials cũ (dùng chung với bản hiện tại) → **gọi trùng API tới provider thật, gửi trùng email khách thật, trừ/hoàn tiền trùng**.

Vì đã chọn "tách riêng credentials" nên rủi ro giảm nhiều, nhưng vẫn phải làm đúng **thứ tự**:

1. Tạo `.env.production` cho instance mới với **toàn bộ** Provider API keys, Telegram bot/channel, SMTP là giá trị **khác** bản hiện tại — điền xong rồi mới restore data.
2. Restore data xong, **trước khi `pm2 start`**, grep lại file env 1 lần để chắc chắn không còn copy nhầm giá trị cũ:
   ```bash
   # So sánh 2 file env — các dòng khác nhau phải bao gồm TẤT CẢ dòng Provider/Telegram/SMTP
   diff <(grep -E '^(TELEGRAM_|SMTP_|.*_API_KEY|.*_USERNAME|.*_PASSWORD|.*_API_TOKEN)' /path/to/old/.env.production) \
        <(grep -E '^(TELEGRAM_|SMTP_|.*_API_KEY|.*_USERNAME|.*_PASSWORD|.*_API_TOKEN)' apps/api/.env.production)
   ```
   Dòng nào **giống hệt** giá trị cũ (không phải chỉ giống tên biến) → dừng lại, chưa start PM2.
3. Start PM2 lần đầu, theo dõi `pm2 logs` ~5 phút xem cron (`BULLMQ_REFRESH_TRACKING_STATUS_CRON_TIME`...) có bắn request ra ngoài bất thường không.
4. Nếu muốn an toàn tuyệt đối: lần đầu start có thể tạm set `BULLMQ_REFRESH_TRACKING_STATUS_CRON_TIME=` (rỗng) + `BULLMQ_SCAN_TRANSACTION_EMAIL_CRON_TIME=` (rỗng) trong `.env.production`, verify API/Web chạy ổn, rồi mới điền lại cron time và `pm2 reload`.

---

## 3. Setup VPS mới — theo đúng Section 1–8 của `deployment-ubuntu-vps.md`

Không có gì khác: Ubuntu 22.04, Node 18, pnpm 8.6.10, PM2, Docker, Nginx, Certbot, MongoDB replica set `rs0` riêng (KHÔNG chia sẻ container Mongo với VPS cũ).

---

## 4. Env vars — cái gì PHẢI khác, cái gì có thể giữ nguyên dạng

Dựa trên `apps/api/.env.production.example`:

### 4.1 — BẮT BUỘC khác (an toàn/bảo mật + tránh đụng hệ thống thật)

| Nhóm | Biến | Lý do |
|---|---|---|
| Domain | `WEB_URL`, `DOMAIN_NAME`, `ALLOWED_ORIGINS` | Domain mới của brand mới |
| JWT | `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY` | Generate cặp key RSA mới (`openssl genrsa...`) — không tái sử dụng |
| Secrets | `MASTER_PASSWORD`, `DOWNLOAD_HMAC_SECRET`, `AES_256_SECRET`, `API_KEY_MASTER_KEY` | Secret riêng per-instance |
| Infra password | `REDIS_PASSWORD`, `RABBITMQ_URI` (user/pass) | Khớp với `docker-compose.yml` **của VPS mới** — không liên quan VPS cũ |
| R2/S3 | `AWS_S3_ACCESS_KEY_ID`, `AWS_S3_SECRET_ACCESS_KEY`, `AWS_S3_ENDPOINT`, `AWS_S3_IMAGES_BUCKET_NAME`, `CDN_URL`, `DOWNLOAD_IMAGE_STORAGE_URL`, `DOWNLOAD_IMAGE_CDN_URL` | Bucket R2 riêng — tránh 2 instance ghi đè ảnh/label lẫn nhau |
| **Telegram** | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`, `TELEGRAM_NOTIFICATION_CHANNEL_ID`, `TELEGRAM_SCAN_NOTIFICATION_CHANNEL_ID` | Đã chốt tách riêng — bot/channel khác hoàn toàn |
| **SMTP** | `SMTP_HOST/PORT/USER/USERNAME/PASSWORD/FROM`, `ADMIN_EMAIL` | Đã chốt tách riêng — tránh gửi email khách bằng sender account dùng chung |
| **Provider APIs** | Toàn bộ `FLASHSHIP_*`, `BURGER_PRINTS_*`, `BEEFUN_*`, `GEARMENT_*`, `MERCHIZE_*`, `CUSTOMCAT_*`, `PRINTIFY_*`, `US_FULFILL_*`, `HUB_FULFILL_*`, `DREAMSHIP_*`, `PRINTEES_*`, `ONOS_POD_*`, `PRINTCARE_*`, `PINGPONGX_*` | Đã chốt tách riêng — **cần tài khoản thật khác đăng ký với từng provider**, không phải chỉ đổi giá trị env (xem mục 6) |
| PayOS | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `TOPUP_URL_CALLBACK*` | Nếu brand mới dùng PayOS riêng |
| Google OAuth (email scan) | `GOAUTH_*` | Account Gmail scan riêng nếu dùng tính năng scan thanh toán qua email |
| Notion | `NOTION_TOKEN`, `NOTION_*_DATABASE_ID` | Nếu dùng tính năng đồng bộ Notion riêng cho brand mới |

### 4.2 — Có thể giữ cấu trúc giống, chỉ đổi tên/giá trị nội bộ

`DB_URI` (tên DB có thể giữ `printverse` hoặc đổi tên khác tùy ý — độc lập hoàn toàn, không liên quan DB cũ), `RABBITMQ_MAIN_EXCHANGE`, `APP_NAME`, `PORT` (nếu VPS riêng thì giữ `3007` cũng không sao vì không chung máy).

---

## 5. Data migration — VPS cũ → VPS mới (trực tiếp, không qua Mac)

Biến thể của Section 4.6 trong `deployment-ubuntu-vps.md` nhưng target là VPS mới thay vì Mac local.

```bash
# === Bước 1: Trên VPS CŨ — dump ra archive nén ===
ssh <user>@<VPS_CU_IP>
DB_URI_OLD=$(grep '^DB_URI=' /var/www/printverse/apps/api/.env.production | cut -d= -f2- | tr -d "'\"")
docker exec printverse-mongodb mongodump --uri="$DB_URI_OLD" \
  --archive=/tmp/clone-$(date +%Y%m%d).archive --gzip
docker cp printverse-mongodb:/tmp/clone-$(date +%Y%m%d).archive /tmp/
exit

# === Bước 2: Chuyển trực tiếp VPS cũ -> VPS mới (không qua máy local) ===
ssh <user>@<VPS_CU_IP> \
  "cat /tmp/clone-$(date +%Y%m%d).archive" | \
  ssh <user>@<VPS_MOI_IP> "cat > /tmp/clone-$(date +%Y%m%d).archive"
# Hoặc rsync nếu 2 VPS SSH được lẫn nhau:
# rsync -avzP /tmp/clone-*.archive <user>@<VPS_MOI_IP>:/tmp/

# === Bước 3: Trên VPS MỚI — restore vào DB riêng của instance mới ===
ssh <user>@<VPS_MOI_IP>
docker cp /tmp/clone-*.archive printverse-mongodb:/tmp/
docker exec -it printverse-mongodb mongorestore \
  --archive=/tmp/clone-*.archive --gzip \
  --db=<ten-db-moi> --drop
  # Nếu DB_URI mới dùng tên DB khác tên cũ, PHẢI thêm:
  # --nsFrom='printverse.*' --nsTo='<ten-db-moi>.*'

# === Bước 4: Verify ===
docker exec -it printverse-mongodb mongosh
use <ten-db-moi>
db.users.countDocuments()
db.orders.countDocuments()
exit

# === Bước 5: Cleanup archive tạm cả 2 VPS ===
docker exec printverse-mongodb rm -f /tmp/clone-*.archive
rm -f /tmp/clone-*.archive
```

> `rs.initiate()` cho replica set `rs0` của VPS mới phải làm **trước** bước restore (theo Section 4 của doc base) — nếu chưa làm sẽ gặp lỗi `Transaction numbers are only allowed on a replica set`.

> **KHÔNG chạy `pnpm seed`** sau khi restore — data roles/permissions/users đã có sẵn từ bản dump, seed chỉ dùng để refresh order status, không tạo initial data (xem Section 5 doc base).

---

## 6. Provider API — cần làm việc thật với từng nhà cung cấp

Khác với infra (Telegram/SMTP có thể tự tạo bot/account mới trong vài phút), **Provider API credentials không tự generate được** — mỗi provider (Flashship, Gearment, Printify, CustomCat...) gắn với 1 tài khoản business thật đã ký hợp đồng/đăng ký riêng. Trước khi go-live instance mới:

- [ ] Xác nhận brand mới có **tài khoản riêng** ở từng provider muốn dùng (không phải chỉ đổi API key trong cùng 1 account — SKU/stock/quota của account cũ sẽ bị dùng chung nếu lỡ tái dùng account).
- [ ] Nếu brand mới **không có đủ account riêng cho mọi provider** → quyết định: provider nào tạm disable ở instance mới (Products/variants gắn provider đó sẽ không gửi được đơn), hoặc tạm dùng chung có kiểm soát (rủi ro, không khuyến nghị theo quyết định ở mục 1).
- [ ] ORBIT (nếu dùng) hỗ trợ multi-account qua `ORBIT_ACCOUNTS` + switch `orbit_active_account` (xem memory `orbit-fulfillment-api.md`) — có thể thêm account brand mới vào cùng config thay vì tách instance, tùy mô hình vận hành.

---

## 7. Branding checklist (chỉ liệt kê — chưa sửa)

| Vị trí | Nội dung hiện tại | File |
|---|---|---|
| Tab title | `PrintVerse — Premium Print & Fulfillment` | `apps/web/index.html:8` |
| Favicon | `Print2.png` (link trong head) + `apps/web/src/assets/images/favicon.png` | `apps/web/index.html:5` |
| Logo | `apps/web/src/assets/images/logo.svg` | dùng ở `shell/`, `layouts/mainLayout/` |
| Mail "from" | `no-reply@printverse.press` | `apps/api/src/modules/mail/mail.module.ts:36` |
| Domain mẫu trong template | `printverse.press` | `apps/api/.env.production.example` (WEB_URL, DOMAIN_NAME, ALLOWED_ORIGINS, DB_URI) |
| Text "PrintVerse" rải trong UI | ~25 file (CommandPalette, TopNav, ContactFloatingButton, ProductGuidelines, DocsSidebar, tools/*, pages/about, pages/register...) | `apps/web/src/**` — grep `printverse` (case-insensitive) để ra full list khi cần sửa |
| **Mã đơn hàng** | `ORDER_CODE_PREFIX = 'PV_'`, `DROPSHIP_ORDER_CODE_PREFIX`/`STOCK_ORDER_CODE_PREFIX = 'PS_'` | `packages/shared/constants/order.ts`, `dropship-order.ts`, `stock-order.ts` — **đây là constant code, giống nhau cho cả 2 instance vì dùng chung codebase**. Muốn brand mới có prefix khác → phải sửa code (ảnh hưởng ngược cả bản hiện tại nếu không tách biến theo env) → cân nhắc kỹ, không phải việc đổi env đơn giản. |

---

## 8. Checklist tổng kết

- [ ] VPS mới setup xong theo `deployment-ubuntu-vps.md` Section 1–3
- [ ] Docker infra (Mongo/Redis/RabbitMQ) riêng, bind `127.0.0.1`, `rs.initiate()` đã chạy
- [ ] `.env.production` instance mới: JWT keys mới, R2 bucket mới, Telegram bot mới, SMTP mới, Provider API credentials **thật của account riêng**
- [ ] Diff env cũ/mới (mục 2, bước 2) — xác nhận không sót giá trị cũ
- [ ] Data migrate theo mục 5, verify count documents khớp bản gốc
- [ ] Start PM2 lần đầu, theo dõi log, cân nhắc tắt cron tạm thời (mục 2, bước 4)
- [ ] Nginx + SSL domain mới
- [ ] Provider nào chưa có account riêng → đã quyết định disable hay xử lý thế nào (mục 6)
- [ ] Branding (mục 7) — làm khi brand/logo/domain thật đã chốt

---

## 9. Tài liệu liên quan

- [deployment-ubuntu-vps.md](./deployment-ubuntu-vps.md) — base setup VPS, chi tiết từng bước
- [Infrastructure.md](../Architecture/Infrastructure.md) — env vars đầy đủ
- Memory `orbit-fulfillment-api.md` — multi-account pattern cho ORBIT nếu không muốn tách instance cho provider này
