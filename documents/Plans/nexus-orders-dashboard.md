# Kế hoạch: trang «Đơn Nexus» — theo dõi đơn đã đẩy sang nhà máy Nexus

> Trạng thái: **chờ duyệt** (15/12/2026). Hiện trạng tích hợp Nexus ở `documents/FunctionDescription/NexusIntegration.md`.
> Phạm vi: chỉ SuperAdmin. Không đụng Dropship/Stock.

## 1. Mục tiêu

Một trang xem **mọi đơn trên tài khoản Nexus** — kể cả đơn đẩy tay ngoài HasaPrint — để trả lời nhanh:

1. Đơn TikTok X đã lên Nexus chưa, mã Nexus là gì?
2. Đơn đang ở bước nào (chưa thanh toán → duyệt → xếp lịch → sản xuất → đã gửi), mất bao lâu ở mỗi bước?
3. Đã có label + tracking chưa, tracking có khớp không, hàng đã được ký nhận chưa?
4. Đơn nào đang có vấn đề cần xử lý (chưa thanh toán sắp bị hủy, thiếu label, kẹt sản xuất…)?

## 2. Hiện trạng (khảo sát 15/12/2026)

### HasaPrint
- Collection `nexusOrders` (`nexus-order.entity.ts`): 1 bản ghi / 1 đơn HasaPrint (`orderId` required + unique). Chỉ có đơn đẩy bằng menu Nexus ở bảng Orders.
- Cron `NEXUS-ORDER-SYNC` 30 phút: `NexusService.syncOrders()` gọi `GET order/{id}` cho từng bản ghi chưa xong.
- Web: chip trạng thái + menu Nexus trong bảng Orders. **Chưa có trang danh sách riêng.**
- **Thiếu:** đơn đẩy tay (script / web Nexus) không có trong `nexusOrders` → không thấy ở đâu trong HasaPrint. Ngày 15/12 tài khoản Nexus có 34 đơn, phần lớn đẩy tay.

### Nexus Open API dùng được
| Endpoint | Dùng cho | Ghi chú |
|---|---|---|
| `GET order?page&per_page[&status][&third_order_id]` | Danh sách đơn, phân trang (`total`, `last_page`) | Lọc được theo `status` và `third_order_id`. Item có: `id, third_order_id, status(+_text), pay_status(+_text), logisticss_status(+_text), payment_time, verify_time, produced_time, delivery_time, created_at, updated_at, product_amount, shipping_amount, total_amount, logistics_platform(+_text), store_id` |
| `GET order/{id}` | Chi tiết | Thêm `order_items` (basic_product_id, color, size, num, product), `order_address`, `order_logistics` (`logisticss_track_number`, `oss_file_src` = link label, `logistics_receipt/distribution/sign_time`, `platform_logistics_weight`) |
| `GET orderLogistics` | Bản ghi vận chuyển | Không lọc được theo đơn → không dùng; đủ thông tin ở `order/{id}` |

- **Không có lịch sử hành trình** (tracking events). Xem hành trình = link USPS: `https://tools.usps.com/go/TrackConfirmAction?tLabels=<tracking>`.
- Gọi API chậm (~vài giây/request) → không gọi Nexus trực tiếp khi mở trang; đọc từ DB đã đồng bộ.

### Mã trạng thái thực tế
| `status` | Nexus | Hiển thị | Màu |
|---|---|---|---|
| 2 | 未付款 | Chưa thanh toán | cam `#FF9F0A` |
| 3 | 审核中 | Đang duyệt | xanh `#0071E3` |
| 4 | 排单中 | Đang xếp lịch | xanh |
| 5 | 生产中 | Đang sản xuất | tím `#5E5CE6` |
| 6 | 已发货 | Đã gửi hàng | xanh lá `#34C759` |
| 7 | 已取消 | Đã hủy | xám |

`pay_status`: 1 待支付 (chờ thanh toán), 3 支付完成 (đã thanh toán). `logisticss_status`: 1 等待寄送 (chờ gửi), 4 成功签收 (đã ký nhận); giá trị khác (đang vận chuyển…) hiển thị theo `_text` gốc kèm bản dịch khi gặp.

Thời gian thực tế (đơn 01/12): thanh toán → duyệt ~11h → sản xuất xong ~10h → gửi ~3h. Đơn 15/12: vào sản xuất ~15 phút sau thanh toán. Đơn chưa thanh toán bị Nexus tự hủy sau một thời gian (4 đơn ngày 15/12 đã bị hủy).

## 3. Thiết kế

### 3.1 Dữ liệu — mở rộng `nexusOrders`
Không tạo collection mới; `nexusOrders` thành bản sao danh sách đơn Nexus:

| Field | Thay đổi |
|---|---|
| `orderId`, `orderCode` | Bỏ `required`; index `unique` + `sparse` (đơn ngoài HasaPrint không có) |
| `source` (mới) | `'HasaPrint' \| 'External'` — đơn đẩy từ HasaPrint hay tạo ngoài |
| `nexusOrderId` | Index `unique` + `sparse` (khóa đồng bộ) |
| `thirdOrderId` | Thêm index (tìm theo Order ID TikTok) |
| `payStatus`, `logisticsStatus`, `logisticsStatusText` (mới) | Từ list/detail Nexus |
| `paymentTime`, `verifyTime`, `producedTime`, `deliveryTime`, `signTime`, `nexusCreatedAt` (mới) | Mốc thời gian (Nexus trả giờ Bắc Kinh UTC+8 → lưu Date UTC) |
| `labelUrl` (mới) | `order_logistics.oss_file_src` |
| `productName`, `productImage`, `basicProductCode` (mới) | Từ `order_items` (+ tra `nexusProductCodes` để ra mã phôi) |
| `recipient` (mới) | `{ name, city, state, zip }` từ `order_address` — đủ để tra, không lưu SĐT |
| `alerts` (mới) | Mảng mã cảnh báo tính lúc sync (mục 3.3) |

Gắn đơn HasaPrint: khi sync gặp đơn External, tìm `OrderEntity` theo `externalId == third_order_id` (hoặc `code`); có thì điền `orderId/orderCode`, giữ `source = External`.

### 3.2 Đồng bộ
- `NexusService.syncAll()` (thay cho phần lặp của `syncOrders()`):
  1. Gọi `GET order` phân trang (`per_page` 50), dừng khi gặp đơn có `updated_at` ≤ mốc sync lần trước **và** đã ở trạng thái cuối (6 đã ký nhận / 7). Lần đầu kéo hết.
  2. Upsert theo `nexusOrderId`.
  3. Đơn mới hoặc đổi `updated_at` → gọi thêm `GET order/{id}` lấy items, label, tracking, địa chỉ (giới hạn song song 3).
  4. Tính lại `alerts`.
- Cron `NEXUS-ORDER-SYNC` 30 phút gọi `syncAll()`. Nút «Làm mới» trên trang gọi `POST nexus/orders/sync-all` (chạy nền, khóa Redis để không chạy chồng; trả `queued`).
- Giữ `POST nexus/orders/sync` (đồng bộ theo danh sách đơn HasaPrint) cho menu ở bảng Orders.

### 3.3 Cảnh báo (tính lúc sync)
| Mã | Điều kiện | Ngưỡng mặc định |
|---|---|---|
| `unpaidLong` | status 2, tạo quá N giờ (sắp bị Nexus tự hủy) | 6 giờ |
| `paidNoLabel` | đã thanh toán, chưa có `labelUrl` | 30 phút sau thanh toán |
| `trackingMismatch` | tracking Nexus ≠ tracking đơn HasaPrint (khi có liên kết) | — |
| `stuckProduction` | status 3/4/5 quá N ngày kể từ thanh toán | 3 ngày |
| `notDelivered` | status 6, chưa ký nhận sau N ngày kể từ gửi | 10 ngày |
| `canceledUnpaid` | status 7 và chưa từng thanh toán (để biết đơn cần đẩy lại) | — |

Ngưỡng để trong env `NEXUS_ALERT_*` (trống = mặc định). Tùy chọn: gửi Telegram kênh Admin (`UserService.sendNotification`) khi một đơn **mới** rơi vào cảnh báo — mỗi đơn/mã báo 1 lần.

### 3.4 API (module `nexus`, `@Auth([RoleType.SuperAdmin])`, có log Winston)
| Method | Route | Request DTO | Response DTO |
|---|---|---|---|
| GET | `nexus/remote-orders` | `GetNexusRemoteOrdersDto`: `page, pageSize, status[], alert, keyword (Order ID / tracking / mã Nexus / tên khách), productCode, from, to, sort` | `GetNexusRemoteOrdersResDto`: `data[], total` |
| GET | `nexus/remote-orders/summary` | `from, to` | Đếm theo status, số đơn theo từng cảnh báo, tổng ¥ chưa thanh toán, `lastSyncedAt` |
| POST | `nexus/orders/sync-all` | — | `{ queued: boolean }` |

DTO/zod đặt trong `packages/shared/dtos/nexus.dto.ts`. Truy cập DB qua `NexusOrderRepository`.

### 3.5 Giao diện (`apps/web`)
- Route `PATHS.NEXUS_ORDERS` (`/orders/nexus`), lazy load, chỉ SuperAdmin (ẩn khỏi menu với role khác).
- **Hàng thẻ**: Chưa thanh toán (số đơn + ¥), Đang duyệt/xếp lịch, Đang sản xuất, Đã gửi, Đã hủy, Cần chú ý (tổng cảnh báo). Bấm thẻ = lọc.
- **Thanh lọc**: ô tìm, chọn trạng thái (nhiều), cảnh báo, mã phôi, khoảng ngày; nút «Làm mới» + «Cập nhật lúc …».
- **Bảng** (compat Table, phân trang server):
  | Cột | Nội dung |
  |---|---|
  | Đơn | Mã Nexus · Order ID TikTok (copy) · link đơn HasaPrint nếu có · nhãn «Ngoài HasaPrint» |
  | Sản phẩm | Ảnh nhỏ, mã phôi, tên, màu/size, SL |
  | Trạng thái | Badge trạng thái + thanh toán; icon cảnh báo kèm tooltip |
  | Tiến độ | Dải 5 bước (tạo → thanh toán → duyệt → sản xuất → gửi) tô theo mốc có; hover xem giờ |
  | Vận chuyển | Tracking (link USPS), trạng thái vận chuyển, nút mở label PDF |
  | Khách | Tên, thành phố/bang |
  | Tiền | ¥ tổng |
  | Ngày | Tạo lúc |
- Bấm dòng → drawer chi tiết: toàn bộ mốc thời gian, items, địa chỉ rút gọn, label, JSON gốc (thu gọn).
- i18n: namespace `nexusOrders` (en + vi). Lỗi API mới thêm vào `apiErrors/vi.json`.
- Style theo `Design_System.md` (tông xanh, font hệ thống, màu trạng thái hệ thống).

### 3.6 Thao tác (tùy chọn — giai đoạn 2)
Chọn nhiều dòng → **Thanh toán** (ví Nexus, có hộp xác nhận tổng ¥), **Tải label** (đơn đã liên kết HasaPrint có label), **Hủy** (chỉ đơn chưa thanh toán). Dùng lại logic `payOrders / uploadLabel / cancelOrders` nhưng nhận `nexusOrderId`.

## 4. Các bước triển khai
| # | Việc | File chính |
|---|---|---|
| 1 | Mở rộng entity + zod + DTO; index sparse | `nexus-order.entity.ts`, `packages/shared/dtos/nexus.dto.ts` |
| 2 | `NexusApiService.listOrders(params)` | `nexus-api.service.ts` |
| 3 | `syncAll()` + liên kết đơn HasaPrint + tính `alerts`; cron gọi `syncAll` | `nexus.service.ts`, `nexus-order-sync.job.ts` |
| 4 | Endpoint list / summary / sync-all | `nexus.controller.ts` |
| 5 | Script backfill lần đầu (hoặc bấm «Làm mới») | — |
| 6 | Trang web + service + i18n + route/permission | `pages/orders/nexusOrders/*`, `services/nexus.ts`, `constants/paths.ts`, `routerConfig.ts`, `i18n/locales/{en,vi}/nexusOrders.json` |
| 7 | (Tùy chọn) Telegram cảnh báo | `nexus.service.ts` |
| 8 | (Giai đoạn 2) Thao tác hàng loạt | — |
| 9 | Cập nhật doc `NexusIntegration.md` (mục «Trang Đơn Nexus»), `CLAUDE.md` mapping, `.env.*.example` (`NEXUS_ALERT_*`) | — |

Ước lượng: bước 1–6 khoảng 1 ngày làm; 7–8 thêm nửa ngày.

## 5. Kiểm thử
- Sync với tài khoản thật: 34 đơn hiện có lên đủ, đúng trạng thái; 23 đơn ngày 15/12 liên kết đúng Order ID; 15 đơn có label + tracking khớp sheet.
- Chạy sync lần 2: chỉ gọi detail cho đơn có thay đổi.
- Cảnh báo: đơn chưa thanh toán > 6h có `unpaidLong`; 4 đơn đã hủy có `canceledUnpaid`.
- Phân quyền: Admin/Seller gọi API → 403; menu không hiện.
- Typecheck api + web, lint file mới.

## 6. Cần chốt
1. Vị trí trang: tab trong **Orders** (đề xuất) hay trong **Tools**?
2. Làm luôn thao tác hàng loạt (mục 3.6) hay chỉ xem trước?
3. Ngưỡng cảnh báo (mặc định ở 3.3) và có gửi Telegram không?
4. Lưu địa chỉ khách ở mức nào: chỉ tên + thành phố/bang/zip (đề xuất) hay đầy đủ?
