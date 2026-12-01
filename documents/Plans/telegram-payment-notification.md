> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Telegram Payment Notification — Implementation Plan

> **Mục tiêu:** Sau khi user thanh toán đơn hàng thành công (Make Payment), hệ thống tự động gửi thông báo tới nhóm Telegram chung.
> **Message format:** "User {email} đã thanh toán ${amount} cho {n} đơn và {m} items"

---

## 1. Phân tích hiện trạng

### Hệ thống đã có sẵn

| Thành phần | File | Mô tả |
|---|---|---|
| **RabbitMQ routing key** | `Event_Driven.md` | `{exchange}.message.telegram` → queue `{exchange}.message` |
| **NotificationConsumer** | `apps/api/src/modules/user/notification.consumer.ts` | Subscribe routing key trên, gọi `userService.sendNotification()` |
| **UserService.sendNotification()** | `apps/api/src/modules/user/user.service.ts:760` | Nhận `(userId, message)` → gửi tới 3 channels: user's Telegram, admin channel, manager's Telegram |
| **AmqpConnection** | Đã inject trong `OrderService` | `this.amqpConnection.publish(...)` — sẵn sàng dùng |
| **Admin Telegram channel** | `api-config.service.ts:304-308` | `TELEGRAM_CHANNEL_ID` + `TELEGRAM_BOT_TOKEN` từ env |
| **Pattern publish đã dùng** | `order.service.ts:5980-5987` | Đã có ví dụ publish telegram khi cancel order |

### Flow hiện tại của Make Payment

```
Frontend (ordersTable/index.tsx)
  → handleMakePayment() → navigate('/orders/make-payment')

MakePayment page (pages/orders/makePayment/index.tsx)
  → calculatePaymentOrders() → hiển thị bảng tính tiền
  → handlePayNow() → RepositoryRemote.order.payOrders({ orderIds })
  → API: POST /orders/pay-orders

Backend (order.controller.ts:670-691)
  → orderService.payOrders(payOrdersDto, user)

OrderService.payOrders() (order.service.ts:5064-5082)
  → calculateOrdersPayment() → lấy summary
  → check balance
  → transactionService.payOrders() → trừ tiền + cập nhật orders
  → return { totalAmount, orders, transaction }
```

**Nhận xét:** Backend `payOrders()` đã có đầy đủ data cần thiết (totalAmount, số orders, user info). Chỉ cần thêm 1 đoạn publish message tới RabbitMQ sau khi payment thành công.

---

## 2. Kế hoạch triển khai

### Step 1: Setup Telegram Bot & Group (nếu chưa có)

> Bỏ qua bước này nếu đã có bot token + channel ID trong `.env`

1. **Tạo Telegram Bot:**
   - Mở Telegram, tìm `@BotFather`
   - Gửi `/newbot`, đặt tên bot (VD: `PrintVerseNotifyBot`)
   - Copy **Bot Token** (dạng `123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11`)

2. **Tạo/dùng Group Telegram:**
   - Tạo group mới hoặc dùng group hiện tại
   - Add bot vào group (Search bot name → Add to group)
   - **Quan trọng:** Set bot làm admin của group (để có quyền gửi message)

3. **Lấy Chat ID của group:**
   - Gửi 1 tin nhắn bất kỳ trong group
   - Gọi API: `https://api.telegram.org/bot<BOT_TOKEN>/getUpdates`
   - Tìm `"chat":{"id":-100xxxxxxxxxx}` — đó là Chat ID (số âm cho group)
   - Hoặc add `@RawDataBot` vào group, nó sẽ tự in ra Chat ID

4. **Cập nhật `.env`:**
   ```env
   # Nếu muốn dùng chung admin channel (đã có sẵn):
   TELEGRAM_BOT_TOKEN=<bot-token>
   TELEGRAM_CHANNEL_ID=<chat-id>

   # Nếu muốn channel riêng cho payment notifications:
   TELEGRAM_PAYMENT_CHANNEL_ID=<chat-id>  # (optional, mới)
   ```

### Step 2: Thêm Telegram notification vào Backend `payOrders()`

**File:** `apps/api/src/modules/order/order.service.ts`
**Method:** `payOrders()` (line 5064)

**Thay đổi:** Sau khi `transactionService.payOrders()` thành công, publish message tới RabbitMQ.

```typescript
// file: apps/api/src/modules/order/order.service.ts
// method: payOrders() — thêm sau dòng 5075

async payOrders(payOrdersDto: PayOrdersDto, user: UserDocument) {
    const paymentSummary = await this.calculateOrdersPayment(payOrdersDto, user);

    const orderIds = paymentSummary.orders
      .filter((order) => order.total && order.total > 0)
      .map((order) => order.orderId);

    if (paymentSummary.totalAmount > user.balance) {
      throw new BadRequestException('Insufficient balance');
    }

    const transaction = await this.transactionService.payOrders(orderIds, new Big(paymentSummary.totalAmount), user);

    // === THÊM MỚI: Gửi Telegram notification ===
    const totalItems = paymentSummary.orders
      .filter((order) => !order.message)
      .reduce((sum, order) => sum + (order.totalQuantity || 0), 0);

    const notificationMessage =
      `💰 Payment Successful\n` +
      `- Seller: ${user.email}\n` +
      `- Amount: $${paymentSummary.totalAmount}\n` +
      `- Orders: ${orderIds.length}\n` +
      `- Items: ${totalItems}\n` +
      `- Time: ${dayjs().tz('Asia/Ho_Chi_Minh').format('DD/MM/YYYY HH:mm:ss')}\n`;

    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
      {
        userId: user._id,
        message: notificationMessage,
      },
    );
    // === KẾT THÚC THÊM MỚI ===

    return {
      totalAmount: paymentSummary.totalAmount,
      orders: paymentSummary.orders,
      transaction,
    };
  }
```

**Lưu ý quan trọng:**
- `this.amqpConnection` đã được inject sẵn trong `OrderService` (line 9, đã import `AmqpConnection`)
- Pattern publish giống hệt cancel order notification (line 5980-5987)
- `sendNotification()` sẽ tự động gửi tới **3 nơi**: user's Telegram, admin channel (nhóm chung), và manager's Telegram

### Step 3: Kiểm tra data `totalQuantity` trong `calculateOrdersPayment`

**File:** `apps/api/src/modules/order/order.service.ts:4990`

Cần verify rằng `calculateOrdersPayment()` response có chứa `totalQuantity` hoặc thông tin items. Nếu không có, cần bổ sung:

**Option A:** Nếu `calculateOrdersPayment` đã return đủ data (có quantity/items) → dùng trực tiếp.

**Option B:** Nếu thiếu items count → query thêm từ orders:

```typescript
// Nếu cần query thêm totalItems
const ordersWithItems = await this.orderRepository.findAll(
  { _id: { $in: orderIds } },
  { select: ['lineItems'] },
);
const totalItems = ordersWithItems.reduce(
  (sum, order) => sum + order.lineItems.reduce((s, item) => s + (item.quantity || 0), 0),
  0,
);
```

### Step 4: (Optional) Thêm channel riêng cho payment notification

Nếu muốn gửi tới 1 nhóm Telegram **riêng** (không qua flow `sendNotification` của user), có thể gửi trực tiếp:

**File:** `apps/api/src/shared/services/api-config.service.ts`

```typescript
// Thêm vào api-config.service.ts nếu cần channel riêng
get paymentNotificationChannel() {
  return {
    channelId: this.getString('TELEGRAM_PAYMENT_CHANNEL_ID'),
    botToken: this.getString('TELEGRAM_BOT_TOKEN'),
  };
}
```

**File:** `apps/api/src/modules/order/order.service.ts`

```typescript
// Gửi trực tiếp tới channel riêng (không qua RabbitMQ consumer)
import axios from 'axios'; // đã import sẵn

const botToken = this.configService.telegram.botToken;
const chatId = this.configService.paymentNotificationChannel.channelId;
await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
  chat_id: chatId,
  text: notificationMessage,
  parse_mode: 'html',
});
```

> **Khuyến nghị:** Dùng **Step 2** (qua RabbitMQ) vì đã có sẵn pattern, async, không block response, và tự động gửi tới cả admin channel.

---

## 3. Tóm tắt files cần sửa

| File | Thay đổi | Effort |
|---|---|---|
| `apps/api/src/modules/order/order.service.ts` | Thêm publish telegram message trong `payOrders()` | ~10 dòng |
| `.env` | Verify `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHANNEL_ID` đã có | Check |
| (Optional) `api-config.service.ts` | Thêm `paymentNotificationChannel` nếu cần channel riêng | ~5 dòng |

**Không cần sửa Frontend** — notification được trigger từ backend sau khi API trả về success.

---

## 4. Flow sau khi triển khai

```
User click "Make Payment" → navigate to /orders/make-payment
  → User click "Pay Now"
  → POST /orders/pay-orders { orderIds }
  → OrderService.payOrders()
      → calculateOrdersPayment() → tính tổng
      → transactionService.payOrders() → trừ tiền, update orders
      → amqpConnection.publish('message.telegram', { userId, message })
      → Return response to frontend
  → message.success('Payment success')

[Async - RabbitMQ]
  → NotificationConsumer nhận message
  → userService.sendNotification(userId, message)
      → Gửi tới user's Telegram channel
      → Gửi tới admin Telegram channel (nhóm chung) ✅
      → Gửi tới manager's Telegram channel
      → Tạo in-app notification
```

---

## 5. Testing

1. **Verify env:** Đảm bảo `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHANNEL_ID` đã set đúng
2. **Verify bot in group:** Bot đã được add vào group và có quyền gửi message
3. **Test flow:**
   - Import 1-2 đơn hàng test
   - Top up balance (nếu cần)
   - Chọn đơn → Make Payment → Pay Now
   - Kiểm tra Telegram group nhận được message
4. **Verify message format:** Đúng thông tin (amount, orders count, items count, seller email)
5. **Error case:** Test khi bot token sai hoặc channel ID sai → payment vẫn thành công (notification fail không ảnh hưởng payment vì async qua RabbitMQ)

---

## 6. Message format mẫu

```
💰 Payment Successful
- Seller: seller@example.com
- Amount: $125.50
- Orders: 3
- Items: 15
- Time: 06/04/2026 14:30:00
```
