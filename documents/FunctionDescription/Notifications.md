# Notifications (Telegram) — Function Description

> **File chính:** `apps/api/src/modules/user/user.service.ts` → `sendNotification(userId, message)`
> **Gọi từ:** các flow cần báo động nội bộ về order (ví dụ hủy đơn trong `order.service.ts` → `cancelOrders`/`adminCancelOrders`, publish qua RabbitMQ routing key `...message.telegram` → `notification.consumer.ts` nhận và gọi `sendNotification`).
> Không liên quan tới flow Telegram inline-button cho topup request (xem `Billing.md` mục 3.1.1 — khác module, khác cơ chế).

---

## 1. Overview

`sendNotification()` bắn 1 message text tới tối đa 3 kênh Telegram song song:

| Kênh | Điều kiện gửi | Bot token | Chat ID |
|---|---|---|---|
| **Admin** | luôn gửi | `configService.adminChannel.botToken` (env `TELEGRAM_BOT_TOKEN`) | `configService.adminChannel.channelId` |
| **User (seller)** | chỉ khi seller đã cấu hình bot riêng | `user.teleBotToken` | `user.teleChannelId` |
| **Manager** | chỉ khi có SellerManager cùng `departmentId` VÀ manager đã cấu hình bot riêng | `manager.teleBotToken` | `manager.teleChannelId` |

Kênh User/Manager là **optional per-user** (field `teleBotToken`/`teleChannelId` trên `UserEntity`, seller tự cấu hình trong profile) — không phải mọi seller đều có.

Song song với việc gửi Telegram, mọi lời gọi `sendNotification()` đều tạo 1 bản ghi `NotificationEntity` (`type: Order`) để hiển thị trong chuông thông báo trên web — kênh Telegram chỉ là kênh phụ, không phải nguồn sự thật.

---

## 2. Lỗi đã fix (2026-10)

Trước đây code build cả 3 channel object không điều kiện, kể cả khi `user.teleBotToken`/`manager.teleBotToken` là `undefined` → URL build thành `https://api.telegram.org/botundefined/sendMessage` → Telegram trả 404. Lỗi bị catch nhưng `console.error(error)` log **nguyên object axios error** (chứa circular `request`/`response` lớn) — xảy ra mỗi lần có seller/manager chưa cấu hình bot bị cancel order, tích lũy dần làm tăng RSS process, góp phần khiến PM2 restart liên tục do chạm `max_memory_restart` (1GB).

**Fix:** chỉ push channel User/Manager vào mảng gửi khi **cả** `teleBotToken` và `teleChannelId` đều có giá trị; lỗi gửi (channel Admin fail, network timeout...) log qua winston (`this.logger.error`) chỉ với `status` + `error.message`, không log nguyên object axios.

---

## 3. Data Model liên quan

`UserEntity` (`apps/api/src/modules/user/user.entity.ts`):

| Field | Type | Notes |
|---|---|---|
| `teleBotToken` | string, optional | Bot token Telegram riêng của seller/manager (tự cấu hình) |
| `teleChannelId` | string, optional | Chat/channel ID tương ứng |

---

## 5. Paid-order notification (CƠ CHẾ RIÊNG, KHÔNG dùng `sendNotification()`)

`OrderService.payOrders()` (`apps/api/src/modules/order/order.service.ts`, gọi từ `POST /orders/pay-orders` — seller bulk-pay nhiều đơn 1 lượt) gửi Telegram **trực tiếp qua axios** tới 1 kênh Admin duy nhất toàn hệ thống (`configService.telegram.botToken`/`notificationChannelId`, env `TELEGRAM_BOT_TOKEN`/`TELEGRAM_NOTIFICATION_CHANNEL_ID`) — **không** đi qua `sendNotification()`/RabbitMQ như §1, và **không** có kênh User/Manager riêng (chỉ 1 kênh Admin cố định).

Mỗi lượt pay gửi **1 tin tổng hợp duy nhất** (không phải 1 tin/đơn): `Seller, Amount, Orders, Items, Quantity, Time`.

**Lọc theo sản phẩm (SuperAdmin, Tools > Settings — xem `Tools.md`):** system-config `paid_notify_product_ids` (`SystemConfigService`, key hằng `PAID_NOTIFY_PRODUCT_IDS_KEY`) chứa danh sách productId được chọn. **Rỗng/không set = thông báo mọi đơn** (hành vi mặc định/cũ). Có set thì `payOrders()` populate `lineItemIds → productId` của từng đơn trong lượt pay, **loại bỏ đơn không chứa sản phẩm nào khớp** khỏi tổng hợp — `Amount`/`Orders`/`Items`/`Quantity` trong tin chỉ tính trên các đơn khớp (không tính cả lô pay); nếu **không đơn nào khớp** thì không gửi Telegram (nhưng vẫn thanh toán/trừ tiền bình thường — filter chỉ ảnh hưởng thông báo, không ảnh hưởng nghiệp vụ pay).

API: `GET/PATCH /system-configs/paid-notify-products` (`SystemConfigController`, `@Auth([RoleType.SuperAdmin])`).

## 6. Known Limitations

- Gửi Telegram là **best-effort** — không retry khi fail (network lỗi, bot bị block, rate limit Telegram...). Chuông thông báo trên web (`NotificationEntity`) luôn được tạo bất kể Telegram gửi thành công hay không, nên không mất thông tin, chỉ mất kênh phụ.
- Không có giới hạn rate khi gửi hàng loạt (ví dụ cancel nhiều đơn cùng lúc) — mỗi lệnh cancel gọi `sendNotification` riêng, không gộp batch.
