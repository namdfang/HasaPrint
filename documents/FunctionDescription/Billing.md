# Billing (Wallet & Payments) — Function Description

> **Folder:** `apps/web/src/pages/billing/`
> **Backend:** `apps/api/src/modules/transaction/`

---

## 1. Overview

Module **Billing** quản lý ví điện tử (P-Wallet) và thanh toán trong hệ thống HasaPrint. Bao gồm:
- **Wallet (TopUp)**: Nạp tiền vào ví qua nhiều phương thức
- **Payments**: Lịch sử thanh toán đơn hàng và hoàn tiền

---

## 2. Cấu trúc Files

### Frontend
```
pages/billing/
├── wallet/
│   ├── index.tsx              → Trang quản lý topup (Seller view)
│   ├── ManagerTopUp.tsx       → Trang quản lý topup (Admin/Accountant view)
│   └── TopUpList.tsx          → Component bảng danh sách topup (reusable)
└── payments/
    ├── Payments.tsx            → Lịch sử thanh toán (Seller view)
    └── PaymentManager.tsx      → Lịch sử thanh toán (Admin view)

components/Orders/ordersTable/
└── TopUpModal.tsx              → Modal topup đầy đủ (component chính)
```

**Giao diện TopUpModal (redesign):** Bố cục **2 cột** (width 840) — trái là **rail sáng kiểu apple.com** (tile `rounded-[22px] bg-surface-subtle`, điểm sáng xanh góc phải, icon tròn xanh; số "Nạp thêm" 32px xanh `primary-600`; "Số dư sau khi nạp" và ô email nằm trong tile trắng `shadow-card`) hiển thị Số dư hiện tại + **Nạp thêm (live)** + **Số dư sau khi nạp** + **ô email Pingpong `dmng1904@gmail.com` (nổi bật, có `CopyButton`)** — `PINGPONG_EMAIL`; phải là form: ô số tiền lớn có `$` + **chip chọn nhanh** ($50/$100/$200/$500/$1000, `QUICK_AMOUNTS`/`applyQuickAmount`), phương thức (Pingpong), và **Transaction ID** (bắt buộc). Section header dùng icon (`SectionLabel({ icon })`).
- **Đã lược bỏ (theo yêu cầu):** hộp hướng dẫn «For Pingpong top up», radio loại «Make payment / Instant» (field `type`), **Seller Note**, **Payment screenshot** (upload ảnh). Schema FE bỏ ràng buộc `image`; submit không gửi `imageId`, `sellerNote=''`. Form còn: Amount + Transaction ID.
- **Backend cho `imageId` optional:** `CreateTopupRequestZod.imageId` → `IDZod.optional()` (`packages/shared/dtos/transaction.dto.ts`, đã rebuild shared). `transaction.service.createTopupRequest` chỉ lookup/validate/activate ảnh + `parseUrls` **khi có `imageId`**; Lark attachment fallback `N/A`. Không còn ném `Image not found` khi topup không kèm ảnh.
- **Modal bước 2** (width 480): icon **BadgeCheck** «Đã tạo yêu cầu nạp tiền» + thẻ gradient vàng hiển thị số tiền/Trx ID/Method + nút **Xác nhận nạp tiền**. Logic submit/exchange-rate giữ nguyên.
- **Icon set** (đổi khác bản cũ): rail `BadgeDollarSign`, Amount `HandCoins`, Phương thức `Banknote`, Transaction ID `Hash`, email `AtSign`, Continue `MoveRight`, success `BadgeCheck`. Ô số tiền là **1 input duy nhất** (`$` đặt absolute, `pl-10`) — không còn khung lồng 2 border.

### Backend
```
modules/transaction/
├── transaction.module.ts       → NestJS module
├── transaction.controller.ts   → HTTP endpoints
├── transaction.service.ts      → Business logic (~2000+ dòng)
├── transaction.repository.ts   → Data access
├── transaction.entity.ts       → Mongoose schema
└── transaction.consumer.ts     → RabbitMQ consumer (PayOS async)
```

---

## 3. Luồng TopUp (Nạp tiền)

### 3.1 Luồng TopUp thủ công (Pingpong / LianLian / PayPal)

```
1. Seller vào /topup → New top-up (/topup/new) — form có ảnh chứng từ bắt buộc (mục 5.2)
2. Chọn phương thức: Pingpong / LianLian
3. Chuyển tiền theo hướng dẫn:
   - Pingpong: chuyển đến quanlyprintverse@gmail.com
   - LianLian: chuyển đến lehuycam1@gmail.com
4. Nhập: Transaction ID, Amount, Seller Note, Upload ảnh chứng từ
5. Submit → POST /v1/transactions/topup-request
   → Tạo transaction status=Pending
   → Gửi thông báo Lark + Telegram (kèm 2 nút Duyệt/Từ chối — xem mục 3.1.1)
6. Modal bước 2 hiển thị xác nhận (Trx ID, Method, Amount)
7. Admin/Accountant review trong ManagerTopUp (hoặc bấm nút ngay trên Telegram):
   - Process → POST /v1/transactions/process-topup-request
     → Cộng balance cho user (transactional)
     → Cập nhật transaction status=Completed
     → Xóa cache user → balance cập nhật ngay
     → Gửi thông báo Lark
   - Reject → POST /v1/transactions/reject-topup-request
     → Cập nhật transaction status=Rejected
```

### 3.1.1 Duyệt/Từ chối topup ngay trên Telegram (inline button)

Tin Telegram báo topup request mới (`TransactionService.createTopupRequest`) kèm 2 nút **✅ Duyệt** / **❌ Từ chối** (`reply_markup.inline_keyboard`, `callback_data` dạng `topup_approve:<transactionId>` / `topup_reject:<transactionId>`); `message_id` trả về được lưu vào `TransactionEntity.telegramMessageId` để sửa lại ĐÚNG tin đó sau khi xử lý.

- **Webhook nhận click**: `POST /transactions/telegram-webhook` (public, không JWT — Telegram không gửi được) → `TransactionController.telegramWebhook` verify header `X-Telegram-Bot-Api-Secret-Token` khớp env `TELEGRAM_WEBHOOK_SECRET` (đọc trực tiếp `process.env`, không qua `ApiConfigService.getString` vì hàm đó throw cứng nếu env chưa set — ở đây muốn "chưa set thì tự chặn hết request" thay vì sập app lúc boot). Sai/thiếu secret → trả `{success:false}` nhưng vẫn HTTP 200 (không để Telegram retry, không lộ thông tin qua status code).
- **Xử lý**: `TransactionService.handleTelegramCallback` parse `callback_data`, gọi lại nguyên `processTopupRequest`/`rejectTopupRequest` đã có — **actor cố định** `PROCESSED_VIA_TELEGRAM_BUTTON` (không map theo admin cụ thể bấm nút, chấp nhận mất audit "ai bấm" để khỏi cần admin khai báo Telegram ID trước). Approve dùng `systemNote: 'Duyệt qua Telegram'`; reject dùng `systemNote: 'Reject by TL'`.
- **Kết quả hiển thị**: `editMessageText` sửa THẲNG tin gốc (không gửi tin mới) — thêm dòng `✅ ĐÃ DUYỆT qua Telegram — Balance: $X → $Y` hoặc `❌ ĐÃ TỪ CHỐI qua Telegram`, đồng thời xoá `reply_markup` (ẩn 2 nút) để không bấm trùng.
- **Race condition** (bấm 2 nút cùng lúc, hoặc đã duyệt/từ chối trên web trước khi bấm Telegram): `handleTelegramCallback` check `transaction.status !== Pending` → KHÔNG xử lý lại, chỉ `answerCallbackQuery` báo "đã xử lý trước đó" + sửa tin theo trạng thái THẬT hiện tại.
- **Setup 1 lần sau deploy** (đăng ký webhook với Telegram — chạy tay, không tự động):
  ```bash
  curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
    -d "url=https://api.hasaprint.com/api/v1/transactions/telegram-webhook" \
    -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
  ```
  (`<TELEGRAM_WEBHOOK_SECRET>` phải khớp đúng giá trị set trong `.env.production`.) Bot phải là **admin** của channel `TELEGRAM_NOTIFICATION_CHANNEL_ID` để `editMessageText` hoạt động.

### 3.2 Luồng AutoBankTransfer (PayOS - Chuyển khoản tự động)

```
1. Seller chọn "Auto Bank Transfer" trong TopUpModal
2. Nhập số tiền (USD)
3. Submit → GET /v1/transactions/create-payment-link?amount=X
   → Lấy tỷ giá VND/USD từ Vietcombank API
   → Quy đổi sang VND
   → Tạo PayOS payment link
   → Publish message vào RabbitMQ queue
4. Seller mở link checkout → scan QR code bằng app ngân hàng
5. Thanh toán hoàn tất → PayOS callback
6. TransactionConsumer xử lý async (throttle 10s/message):
   → Kiểm tra trạng thái PayOS
   → Nếu PAID: tạo transaction AutoBankTransfer
   → Cộng balance cho user (USD)
   → Redirect về /topup
```

### 3.3 Credit TopUp (Admin trực tiếp cộng tiền)

```
1. Admin/Accountant gọi POST /v1/transactions/credit-topup
2. Nhập: userEmail, amount, systemNote, sellerNote
3. Validate: user phải có role SellerManager
4. Tạo transaction type=CreditTopup, status=Completed ngay
5. Cộng balance + totalTopup cho user (transactional)
```

---

> **Quy tắc cộng/trừ tiền:** mọi thay đổi `balance`/`totalSpent`/`totalTopup` đi qua
> `UserRepository.adjustMoney()` — update pipeline `$round([$add], 2)`, atomic như `$inc` nhưng kết quả
> luôn tròn 2 chữ số thập phân. KHÔNG dùng `$inc` trực tiếp cho các field tiền (Mongoose cast Decimal128
> về double → tích luỹ sai số float kiểu `13.099999999999998`). Dọn data cũ bị lẻ:
> script `round-money-fields.js` (xem `Scripts.md`).

## 4. Luồng Payment (Thanh toán đơn hàng)

### 4.1 Pay Orders (Thanh toán đơn thường)

```
1. Seller chọn orders cần thanh toán → trang Make payment gọi calculate-orders-payment
2. orderService.payOrders → transactionService.payOrders(orderIds, amount, user, welcomeDiscounts)
3. Transactional:
   a. Validate balance đủ (hoặc trong debt limit)
   b. Có ưu đãi chào mừng → trừ có điều kiện welcomeDiscountEnabled=true + welcomeDiscountRemaining ($gte số đơn giảm, không đủ → 400
      "Your welcome offer has changed...") + ghi orders.welcomeDiscount
   c. Trừ balance user, cộng totalSpent (số tiền SAU giảm)
   d. Tạo transaction type=Charge (systemNote "Welcome offer: -$X on N order(s)" nếu có giảm)
   e. Cập nhật orders: isPaid=true, status=Processing
   f. Publish event order.updated qua RabbitMQ
   g. Gửi notification + email
   h. Xóa cache user
```

### 4.1b Ưu đãi chào mừng (tài khoản tự đăng ký)

- Tài khoản tạo qua `/register` (email hoặc Google) nhận `welcomeDiscountRemaining = WELCOME_DISCOUNT_ORDERS` (10); mỗi đơn thanh toán được giảm `WELCOME_DISCOUNT_AMOUNT` ($1), tối đa bằng `total` của đơn → tổng tối đa $10. Hằng số ở `packages/shared/constants/user.ts`.
- **Bật/tắt theo từng user, mặc định tắt**: chỉ giảm khi `user.welcomeDiscountEnabled = true` (Admin/SuperAdmin bật ở form sửa user, xem `Users.md`). Tắt (kể cả tài khoản tự đăng ký còn lượt) → thanh toán theo giá thường của price group, không trừ lượt. Admin chỉnh được số lượt còn lại; bật cho user chưa có lượt (vd admin tạo) thì form tự điền 10.
- `calculateOrdersPayment` đọc `welcomeDiscountEnabled` + lượt còn lại **từ DB** (không dùng cache user; tắt → coi như 0 lượt), gán giảm cho các đơn chưa trả theo thứ tự, trả thêm `subtotal`, `welcomeDiscount`, `welcomeDiscountOrders`, `welcomeDiscountRemaining` (sau lần trả này), `totalAmount` (đã trừ giảm), mỗi đơn có `discount`.
- Trang Make payment hiện dòng Subtotal + "Welcome offer (N orders) −$X" (xanh lá), dòng nhắc số lượt còn lại, và dòng giảm trong hộp xác nhận.
- **Đơn đã giảm bị huỷ/hoàn tiền → mất lượt** (không cộng lại). Hoàn tiền tính trên số **thực trả** `total − welcomeDiscount`: hoàn theo % lấy % của số thực trả, hoàn theo số tiền không được vượt số thực trả.

### 4.2 Refund (Hoàn tiền)

Đơn thường: `orderService.refundOrder` (giới hạn theo số thực trả `total − welcomeDiscount`, xem 4.1b). Sơ đồ chung:

```
1. Admin/Accountant khởi tạo refund
2. Gọi transactionService.refundMoney(amount, userId, processById)
3. Transactional:
   a. Cộng balance cho user
   b. Tạo transaction type=Refund
   c. Xóa cache
```

---

## 5. Trang Top-up (`/topup`) và New top-up (`/topup/new`)

**File:** `pages/billing/wallet/index.tsx` (danh sách) · `pages/billing/wallet/NewTopup.tsx` (form)
**Route:** `PATHS.TOPUPS` = `/topup`, `PATHS.TOPUP_NEW` = `/topup/new` — mục **Topup** trên header (mọi user đã đăng nhập) + chip số dư ở TopNav.

> **Số dư âm = công nợ**: chip số dư ở TopNav và các ô số dư chuyển đỏ, hiển thị `-$<số nợ>`.

### 5.1 Trang Top-up (R19)
- Header "Top-up" 32/40px; bên phải nút **Refresh**. **Không còn sub-tab Statements** (đã bỏ; component `Payments` vẫn dùng cho route `/payments`).
- **How to top up** (thẻ thu gọn được, header gradient xanh; trạng thái mở/đóng nhớ ở `localStorage` `hs-topup-guide`, có try/catch): 3 bước đánh số (Make a payment → Submit a request → Wait for approval ~2 giờ) + thẻ **tài khoản nhận tiền** `PaymentAccountCard` (logo, tên, email, nút Copy) lấy từ `TOPUP_ACCOUNTS` (`NewTopup.tsx`; hiện chỉ PingPong `lethihanh26470@gmail.com` — thêm PayPal… thì thêm phần tử vào mảng).
- **Thanh lọc** (query trên URL): ô tìm Transaction ID (`search` → backend khớp `_id`/`code`/`externalId`), **status** (All / Pending review / Approved / Rejected → `status` của `GET /transactions`), **khoảng ngày** `range` (7/30/90 ngày/All time, mặc định 30 → `from`/`to`), số request (+ tổng tiền khi vừa 1 trang), nút **New top-up** → `/topup/new`. Mặc định luôn lọc `types=[Topup, CreditTopup]`, `method=Wallet`.
- Dải **Current balance** (`profile.balance`) + "Total topped up" (`profile.totalTopup` nếu có).
- **Bảng (seller)**: #, Top-up date, Transaction ID (mono), Method (`topupType`, CreditTopup → "Credit"), Amount, Status (badge: Pending review cam · Approved xanh lá · Rejected/Failed đỏ · Processing xanh), Note (`sellerNote` hoặc `systemNote`), Proof (**View image** mở Dialog xem `image.url` — ảnh lấy từ `$lookup images` sẵn có của `getTransactions`). Phân trang tự dựng (10/20/50 / page, Page x / y). Empty state có nút New top-up.
- **Admin/SuperAdmin/Accountant/Manager**: thay bảng bằng `TopUpList` cũ (cột user, nút Process/Reject).

### 5.2 Trang New top-up (R19)
- Thẻ "Submit top-up request" 2 cột:
  - **Payment details**: chọn phương thức (nút logo theo `TOPUP_ACCOUNTS`), **Amount** bắt buộc (min `MIN_TOPUP_AMOUNT`, max 99,999.99, chip nhanh $50–$1000), **Transaction ID** bắt buộc, Top-up date (hôm nay, chỉ hiển thị), **Note** → `sellerNote` (≤ 500).
  - **Payment proof**: **ảnh chứng từ BẮT BUỘC** — kéo thả / bấm chọn, chỉ JPG/PNG/WEBP ≤ 10MB, xem trước + Replace/Remove; thiếu ảnh → báo lỗi đỏ, không submit. **Balance preview** (hiện tại / +nạp / sau duyệt). Tài khoản nhận tiền (Copy).
- Hộp cam "Before you submit" (4 lưu ý) · nút Cancel (về `/topup`) · **Submit request**.
- Submit: `upload.uploadImage` (FormData `file` + `type=TopupImage`) → `imageId` → `transactions.topupRequest({ amount, externalId, sellerNote, topupType, imageId })` → toast + về `/topup`. Backend vẫn coi `imageId` optional (các luồng khác); bắt buộc ảnh chỉ áp ở form này.
- `TopUpModal` cũ không còn được trang `/topup` dùng (file còn giữ).

---

## 6. Trang Wallet - Manager View

**File:** `pages/billing/wallet/ManagerTopUp.tsx`

### Chức năng
- Xem tất cả topup requests của sellers
- **Process**: Duyệt topup (nhập System Note) → cộng tiền cho seller
- **Reject**: Từ chối topup (nhập System Note)
- Chỉ Admin/Accountant có nút Process/Reject

### Bộ lọc
- Trx ID, Email, TopUp Via, Type, Method
- Không có Date Range picker

---

## 7. TopUpList Component

**File:** `pages/billing/wallet/TopUpList.tsx`

### Columns (redesign — `scroll.x = 1000`, bỏ `bordered`)

| Cột | Nội dung |
|-----|----------|
| Deposit | **Avatar icon** `ArrowDownLeft` (nền emerald) + External ID/code (đậm) + **chỉ chip topupType** (Pingpong). **Không hiện `#_id`, không hiện chip Method (Wallet).** |
| Amount | Số tiền `+$` (xanh lá hệ thống `#248A3D` / dark `#30D158`) |
| Status | Tag Pending/Completed/Rejected. **Không còn thumbnail ảnh chứng từ.** |
| User & time | Tên user + Created date |
| (Actions) | Dropdown icon **`MoreHorizontal`** (đổi từ `EllipsisVertical`) — Process/Reject (chỉ Admin/Accountant tại TOPUP_MANAGER) |

Modal action title dùng `externalId/code` (không dùng `_id`).

### Actions Modal
- Mở modal với input **System Note** (bắt buộc)
- Confirm → gọi processTopUp hoặc rejectTopUp callback

---

## 8. TopUpModal Component (Đầy đủ)

**File:** `components/Orders/ordersTable/TopUpModal.tsx`

### Form Fields (đã rút gọn — xem thêm mô tả redesign ở đầu file, mục cấu trúc)

Schema zod: amount `z.coerce.number().min(MIN_TOPUP_AMOUNT).max(99999.99)`. `superRefine` **chỉ** bắt buộc `transactionId` (trừ AutoBankTransfer). **Đã bỏ ràng buộc `image`.**

| Field | Type | Validation |
|-------|------|-----------|
| Phương thức | Radio (Pingpong) | Bắt buộc |
| Amount | Input số + chip chọn nhanh ($50…$1000) | Bắt buộc, min MIN_TOPUP_AMOUNT, max 99,999.99 |
| Transaction ID | Input | **Bắt buộc** (trừ AutoBankTransfer) |

**Đã lược bỏ:** Payment Type (Make payment/Instant), Seller Note, Payment screenshot (upload ảnh) + hộp «For Pingpong top up». Email Pingpong (`dmng1904@gmail.com`) chuyển sang rail trái, có copy.

### 2 bước:
1. **Bước 1** (2 cột): rail sáng (số dư + preview + email Pingpong copy được) | form (Amount + chip nhanh + Transaction ID) → Submit
2. **Bước 2**: Modal xác nhận (icon BadgeCheck): amount lớn, Transaction ID, Method, link Terms of Service

---

## 5.3 Trang Transactions (`/transactions`, R20)

**File:** `pages/billing/transactions/index.tsx` — mục **Transactions** trên header (mọi user đã đăng nhập), thay chỗ sub-tab Statements cũ.

- Lịch sử **thay đổi số dư**: `GET /transactions` với `status=Completed` và `types` = Topup, DirectTopup, CreditTopup, Charge, Refund, PartiallyRefund, Withdraw (seller chỉ thấy của mình — backend tự lọc `userId`).
- Thẻ **Balance activity**: tên user + số dư hiện tại (`profile.balance`, âm → đỏ) góc phải.
- Ô tìm "Customer order ID or transaction ID" + nút **Search** (submit mới gọi, ghi `search` lên URL). Backend `search` khớp `_id` / `code` / `externalId` **và `orderIds`** (mã đơn của khách lấy từ `referenceIds` → orders.externalId / dropship orderId).
- Nút **Export Excel**: tải lại toàn bộ kết quả theo bộ lọc hiện tại (limit = total) rồi ghi `.xlsx` phía client (`xlsx`): Date, Activity, Reference, Reason, Amount (có dấu), Balance after (+ User cho staff).
- Bảng: **Date** (`MM/DD/YYYY, h:mm:ss A`), **Activity** (Top-up · Credit added · Order charged · Order refunded · Partial refund · Withdrawal), **Reference** (mã đơn, không có thì `externalId`/`code`), **Reason** (`systemNote` → `sellerNote` → câu mặc định theo loại), **Amount** có dấu (= `balanceAfter − balanceBefore`, thiếu thì suy theo loại: Charge/Withdraw là trừ) xanh lá `+` / đỏ `−` kèm icon mũi tên tròn, **Balance after**. Staff (Admin/SuperAdmin/Accountant/Manager) thêm cột User. Phân trang 20/50/100.
- Component `Payments` (Statements cũ) không còn được dẫn tới từ menu/tab; route `/payments` vẫn tồn tại.

---

## 9. Trang Payments - Seller View

**File:** `pages/billing/payments/Payments.tsx`

> `Payments` giờ là **panel** (không có hero riêng): nhúng vào sub-tab **Statements** của trang Balance, đồng thời vẫn là component cho route `/payments` (không nằm trên nav). Dùng searchParams — vì mỗi sub-tab chỉ mount 1 panel tại 1 thời điểm nên không đụng param với panel Topup.

### Layout
- **Control bar**: thẻ `bg-surface-raised` bo góc gom filter + nút **Export** (dropdown, cuối hàng). Không còn hero/BreadCrumb/SectionTitle.
- **Bảng**: `Table` trong card `bg-surface-raised ring-1 shadow-card`.

### Bộ lọc (rút gọn)
- **Search Trx ID (bo tròn) + Type (Charge/Refund) + `PeriodRangeBar`** (segmented preset ngày inline, đồng bộ màn Orders — thay `RangePicker` cũ, `handlePeriodChange`); ô **User chỉ hiện cho Admin**. Đã bỏ select Method.

### Columns (gộp gọn — giảm scroll ngang, `scroll.x = 1080`)

| Cột | Gộp thông tin |
|-----|----------|
| Transaction | **Avatar icon** theo type (`ArrowUpRight` rose = Charge / `ArrowDownLeft` emerald = Refund) + Code (đậm) + **chỉ chip Type**. **Không hiện `#_id`, không hiện chip Method.** Nút Export đổi icon `FileDown` → **`Download`**. |
| Orders | Danh sách order liên quan (tags) |
| Amount & balance | Số tiền (đậm) + `balanceBefore → balanceAfter` bên dưới |
| Date | Created At + Updated At (bên dưới, mờ) |
| User | Tên user (Admin/SellerManager only) |

---

## 10. Trang Payments - Manager View

**File:** `pages/billing/payments/PaymentManager.tsx`

Tương tự Payments.tsx nhưng:
- Xem tất cả giao dịch
- Lọc theo Email
- Export theo thời gian (không export theo selection)

---

## 11. API Endpoints

| Method | Endpoint | Auth | Mô tả |
|--------|----------|------|-------|
| GET | `/v1/transactions` | Admin, Manager, Accountant, Seller | Lấy danh sách transactions |
| GET | `/v1/transactions/:id` | Admin, Manager, Seller | Chi tiết transaction |
| GET | `/v1/transactions/statistic` | Admin, Manager, Accountant, Seller | Thống kê transactions |
| POST | `/v1/transactions/topup-request` | Admin, Seller | Tạo yêu cầu nạp tiền |
| POST | `/v1/transactions/process-topup-request` | Admin, Accountant | Duyệt topup |
| POST | `/v1/transactions/reject-topup-request` | Admin, Accountant | Từ chối topup |
| POST | `/v1/transactions/credit-topup` | Admin, Accountant | Cộng tiền trực tiếp |
| POST | `/v1/transactions/telegram-webhook` | Public (tự verify secret token) | Nhận callback_query khi bấm nút Duyệt/Từ chối topup trên Telegram — xem mục 3.1.1 |
| GET | `/v1/transactions/create-payment-link` | Admin, Seller | Tạo link thanh toán PayOS |
| GET | `/v1/transactions/payment-webhook/:userId` | Public | PayOS webhook callback |

---

## 12. Data Model

### Transaction Entity

```
TransactionEntity {
  code: string (unique)
  sellerNote?: string (0-255 chars)
  systemNote?: string (0-255 chars)
  externalId?: string
  amount: number
  balanceBefore: number | null
  balanceAfter: number | null
  imageId? → ImageEntity
  referenceIds[] → OrderEntity / DropshipOrderEntity
  storeCode?: string
  status: Pending | Completed | Rejected
  type: Topup | Charge | Refund | CreditTopup
  topupType?: Payoneer | Pingpong | PayPal | LianLian | AutoBankTransfer
  method: Wallet
  currency: string (default: USD)
  userId → UserEntity (required)
  processById? → UserEntity (admin who processed)
  telegramMessageId?: number (message_id tin Telegram báo request — để sửa lại khi bấm nút Duyệt/Từ chối)
  createdAt, updatedAt
}
```

### Virtuals
- `user` → UserEntity
- `processBy` → UserEntity
- `orders` → OrderEntity[]
- `store` → StoreEntity
- `image` → ImageEntity

---

## 13. Phân quyền

| Tính năng | Admin | Accountant | Manager | Seller | SellerManager |
|-----------|-------|-----------|---------|--------|---------------|
| Xem transactions mình | ✓ | ✓ | ✓ | ✓ | ✓ |
| Xem tất cả transactions | ✓ | ✓ | ✓ | ✗ | ✓ (cùng dept) |
| Tạo topup request | ✓ | ✗ | ✗ | ✓ | ✗ |
| Duyệt topup | ✓ | ✓ | ✗ | ✗ | ✗ |
| Từ chối topup | ✓ | ✓ | ✗ | ✗ | ✗ |
| Credit topup | ✓ | ✓ | ✗ | ✗ | ✗ |
| Tạo payment link | ✓ | ✗ | ✗ | ✓ | ✗ |
| Export transactions | ✓ | ✓ | ✓ | ✓ | ✓ |
| Lọc theo user | ✓ | ✓ | ✗ | ✗ | ✓ |

---

## 14. Tự động duyệt TopUp (Email Scanning)

Backend có chức năng quét email tự động để duyệt topup:

### scanPingPongEmail()
- Quét inbox Gmail tìm email xác nhận từ PingPong
- Regex parse: transaction ID, amount, sender
- Match với pending topup requests
- Tự động approve nếu khớp
- Dùng Redis cache tránh xử lý trùng

### scanLianLianEmail()
- Tương tự cho LianLian
- Parse email body để lấy transaction info
- Auto-approve matching pending topups

### OAuth2 Gmail
- Dùng Google OAuth2 để đọc email
- Token refresh tự động khi hết hạn
- Access token cache trong Redis

---

## 15. Async Processing (RabbitMQ)

### TransactionConsumer
- **Queue**: `{exchange}.transaction.process`
- **Dead Letter Queue**: `{exchange}.transaction.process.dlq` (TTL: 24h)
- **Bottleneck**: maxConcurrent=1, minTime=10s
- Xử lý PayOS payment confirmations
- Retry nếu payment chưa hoàn tất (requeue)
- Timeout 60s per message

---

## 16. Validation Rules

| Rule | Giá trị |
|------|---------|
| Min topup amount | Từ shared constants (MIN_TOPUP_AMOUNT) |
| Max topup amount | 99,999.99 USD |
| Decimal places | Chính xác 2 chữ số |
| External ID | Bắt buộc nếu không phải AutoBankTransfer |
| Image upload | Bắt buộc nếu không phải AutoBankTransfer |
| System Note | Bắt buộc khi Process/Reject |
| Debt limit | Balance mới >= debtLimit (cho phép âm nếu có limit) |

---

## 17. Status Transitions

```
TopUp:        Pending → Completed (process)
                     → Rejected  (reject)

CreditTopup:  → Completed (tạo là Completed luôn)

Charge:       → Completed (tạo khi pay orders)

Refund:       → Completed (tạo khi refund)
```
