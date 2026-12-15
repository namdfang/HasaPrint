# S2B — đẩy đơn sang nhà máy S2B (Open API)

Chỉ **SuperAdmin** (API `@Auth([RoleType.SuperAdmin])`, web ẩn mọi phần S2B với role khác — kể cả Admin). Từ trang Orders, chọn đơn → nút **S2B** trên thanh thao tác hàng loạt → đẩy đơn sang nhà máy S2B (s2bdiy.com) qua Open API chính thức, thanh toán bằng ví S2B và tự tải label + tracking lên. Hiện **chỉ hỗ trợ đơn ship by label** (`shippingType = Label`).

Không bao giờ tự đẩy hay tự thanh toán: mọi bước đều do admin bấm. Riêng việc cập nhật trạng thái thì có cron chạy nền.

## Cấu hình (env API, không lưu DB)

| Biến | Ý nghĩa |
|---|---|
| `S2B_BASE_URL` | `https://openapi.s2bdiy.com` (production) hoặc `https://opentest.s2bdiy.com` (sandbox, key test công khai trong tài liệu S2B) |
| `S2B_APP_KEY`, `S2B_APP_SECRET` | Lấy ở trang Open Platform của tài khoản S2B. Chỉ để trong `.env` trên server, **không commit**, không trả về FE |
| `S2B_LOGISTICS_ID` | **Bắt buộc.** Kênh vận chuyển cho đơn có label sẵn. Giá trị là `logistics_platform_id`, **không phải** `id` của kênh trong `logisticsCalculation` (truyền `id` thì S2B nhận đơn nhưng ghi "未选择物流" tức chưa chọn kênh, phí ship 0). Production: **82** ("美国tiktok在线下单USPS", ship $0.10). 2 đơn thật đã giao qua kênh này, label tải tay. Sandbox: `405`. `GET logistics/orderLogistics?order_no=<third_order_id>` liệt kê các giá trị hợp lệ cho 1 đơn |
| `S2B_STORE_ID` | Store bên S2B gắn cho đơn (tài khoản thật: `101203`, nền tảng Other). Để trống thì tự lấy store nền tảng Other (99) đầu tiên |
| `S2B_DESIGN_TYPE` | Cách đặt design vào vùng in: 1 = phủ kín (có cắt), **2 = vừa khít không cắt (mặc định)**, 3 = kéo giãn |

Thiếu key/secret/logistics thì mọi nút báo lỗi "S2B is not configured". Token (`POST /open/v1/accessToken`) sống 3 ngày, được cache trong bộ nhớ; bị từ chối 401 thì tự lấy token mới và thử lại 1 lần.

## Map đơn → S2B

- Mỗi item tra `variantSku` trong `supplierGroups.skuMap` (Supplier Catalog). Từ đó lấy `sourceId` (basic product = phôi S2B), `colorId`, `sizeId`. SKU không có trong `skuMap` thì bỏ qua đơn, báo "SKU … is not an S2B product". Chỉ đơn của sản phẩm đã đẩy từ Supplier Catalog mới đi S2B được.
- Mặt in: `frontArtworkId` → view 1 (mặt A), `backArtworkId` → view 2 (mặt B). Đơn có design Left/Right/Collar thì bị bỏ qua. Mặt in mà phôi không có (theo `GET basicProduct/{id}`, cache 1 giờ) cũng bị bỏ qua.
- Ảnh design: ưu tiên bản in print-ready local (`printReadyImageIds.Front/Back`), không có thì tải ảnh gốc (Google Drive tải trực tiếp, lỗi thì qua CDN proxy). Ảnh được tải vào kho material S2B (`POST material/uploadMaterial`, jpg/png — loại file nhận theo magic bytes, tối đa 20MB). Ảnh lớn hơn 20MB thì gửi thẳng link ảnh gốc.
- Địa chỉ: `firstName/lastName/phone/addressLine1+2/city/zip/region` → `firstname/lastname/mobile_phone+telephone/address/city/postcode/province`. `country` "United States"/"USA" đổi thành `US`. S2B bắt buộc số điện thoại: đơn không có số (đơn TikTok/label thường thiếu) thì điền `0000000000`. Đơn ship by label đã in sẵn label nên số này không dùng để giao.

## Luồng

```
Đẩy lên S2B  POST /s2b/orders/push { orderIds }   (≤200 đơn)
  → kiểm tra từng đơn (trả về danh sách bỏ qua kèm lý do): không Canceled/Refunded, ship by label,
    có label (labelFile hoặc tracking.shippingLabelUrl), có tracking, map được mọi item, chưa đẩy
  → ghi s2bOrders.pushStatus = Pushing, trả về ngay; chạy nền 2 đơn song song:
      mỗi item: tải design lên material → POST product/quickCreate (phôi + màu + size + design) → product_id
      POST order { third_order_id, platform 99, store_id, logistics_id, address, items[product_id, num, size_id, color_id] }
  → Pushed (s2bOrderId, status 2 "chờ thanh toán") hoặc Failed (error + rawResponse)

Thanh toán S2B  POST /s2b/orders/pay { orderIds }   (hộp xác nhận trên web)
  → đơn Pushed chưa thanh toán: POST orderPay { ids } (trừ số dư ví S2B, trả tổng tiền + số dư còn lại; mọi số tiền S2B tính bằng CNY ¥)
  → sau đó chạy nền: tải PDF label → POST order/{id}/logistics (file + track_number) → labelStatus Uploaded/Failed
  → đơn đã thanh toán nhưng label lỗi/chưa tải: bấm lại chỉ tải lại label, không thanh toán lần nữa

Cập nhật trạng thái  POST /s2b/orders/sync { orderIds }  + cron S2B-ORDER-SYNC mỗi 30 phút
  → GET order/{id}: status, status_text, pay_status (3 = đã trả), total_amount. Đơn status 6 (đã gửi) / 7 (đã hủy) thì cron bỏ qua

Hủy đơn trên S2B  POST /s2b/orders/cancel { orderIds }
  → chỉ đơn chưa thanh toán: DELETE order/{id} → pushStatus Canceled. Đơn đã thanh toán phải hủy trên web S2B
```

Không dùng `order/createWithDesign`: trên sandbox API này luôn trả lỗi "网络异常" (lỗi mạng) với mọi tổ hợp đã thử (12/2026). Cách quickCreate + `POST order` đã chạy thông trên sandbox: tạo, thanh toán, tải label, đồng bộ, hủy, đẩy lại.

## Dữ liệu — collection `s2bOrders`

1 đơn HasaPrint = 1 bản ghi (`orderId` unique). Bản ghi tách khỏi `orders` để không đổi kiểu `Order` dùng chung.

- `pushStatus`: `Pushing` | `Pushed` | `Failed` | `Canceled`. Bản ghi `Pushing` quá 30 phút (ví dụ server khởi động lại giữa chừng) thì cho đẩy lại.
- `thirdOrderId`: lần đầu = mã đơn HasaPrint (`order.code`). Đẩy lại sau khi đơn S2B đã hủy thì thêm hậu tố `-2`, `-3`… (`attempt`). Đẩy lại sau lỗi thì giữ mã cũ.
- `s2bOrderId`, `s2bStatus`/`s2bStatusText`, `isPaid`, `totalAmount`, `paidAt`.
- `labelStatus`: `None` | `Uploading` | `Uploaded` | `Failed`. Thêm `trackingNumber`.
- `items[]`: `{ lineItemId, sku, basicProductId, colorId, sizeId, quantity, productId, views }`.
- `error`, `rawResponse` (response gốc gần nhất, cắt 20KB), `pushedAt`, `syncedAt`, `pushedById`.

## Giao diện (bảng Orders, chỉ SuperAdmin)

- Thanh thao tác hàng loạt có nút **S2B** (icon nhà máy), menu gồm: Đẩy lên S2B · Thanh toán S2B · Cập nhật trạng thái S2B · Hủy đơn trên S2B. Thanh toán và hủy có hộp xác nhận. Đơn bị bỏ qua hiện trong toast cảnh báo (5 đơn đầu, kèm lý do đã dịch).
- Chip `S2B · <trạng thái>` dưới ảnh mockup (cột Mockup/Design). Các trạng thái: Đang đẩy · Lỗi đẩy · Chờ thanh toán · Đang tải label · Lỗi label · Đã thanh toán · Đã gửi hàng · Đã hủy. Rê chuột vào chip để xem mã đơn S2B, số tiền, trạng thái S2B và lỗi.
- Khi còn đơn đang đẩy hoặc đang tải label, bảng tự hỏi lại `GET /s2b/orders?orderIds=` mỗi 5 giây.

## Import đơn bằng cách dán (trang Import Orders, chỉ SuperAdmin)

Thẻ thứ 3 **«Dán đơn S2B»** ở `/orders/import` mở modal `pages/orders/importOrder/S2bPasteImport.tsx`: dán dòng từ bảng tính (cách nhau bằng Tab, **không** có dòng tiêu đề, tối đa 200 dòng) → **Kiểm tra** → bảng xem trước (phôi S2B, màu/size/mã item, SKU HasaPrint, địa chỉ, lỗi đỏ / cảnh báo vàng) → **Import N đơn** → kết quả từng dòng (mã đơn HS hoặc lỗi). Đơn tạo trong **tài khoản đang đăng nhập** (không dùng ô «Nhập hộ»), **không** tự đẩy S2B — đẩy bằng menu S2B ở bảng Orders.

Thứ tự cột:

| # | Cột | Ghi chú |
|---|---|---|
| 1 | Order ID | `externalId`; nhiều dòng cùng Order ID = 1 đơn nhiều sản phẩm (phải cùng label + tracking) |
| 2 | SKU | **mã phôi S2B** (vd `WDT85W`), tra bằng Open API `GET basicProduct?code=` — chỉ thấy phôi đang bán |
| 3 | Quantity | 1–100 |
| 4 | Size | vd `40*30 IN`; khớp size S2B theo bộ số, không tính thứ tự (`30x40 Inch`); size S2B không có số (`One Size`) khớp mọi size |
| 5 | Color | `All` / `All Color` / trống = mọi màu; khác thì so đúng tên màu S2B |
| 6 | Logo Link Front | link design mặt trước (Drive…) |
| 7 | Logo Link Back **hoặc** SKU người bán | là link → design mặt sau (phôi phải có view 2); không phải link → SKU người bán, phần sau dấu `-` cuối là **mã item S2B** (vd `8QKNMD-JEHKW7` → `JEHKW7`) dùng để chọn đúng màu + size |
| 8 | Mock Up | ảnh mockup TikTok |
| 9 | Tracking Number | bắt buộc |
| 10 | Label | link PDF label, bắt buộc (chỉ ship by label) |
| 11–18 | First name, Last name, Address 1, Address 2, City, State, ZIP, Phone | **tuỳ chọn**; có thì phải đủ tên, địa chỉ 1, thành phố, bang, ZIP |

Server (`s2b-import.service.ts`, `POST /s2b/import/check` và `POST /s2b/import`, body `{ text }`):
- Chọn biến thể: mã item ở cột 7 → `items` của phôi; không có thì lọc theo size + màu; phôi chỉ có 1 item thì lấy luôn. Rồi tìm `skuMap` (Supplier Catalog) có `sourceId` = id phôi, cùng `colorId` + `sizeId` → SKU HasaPrint. Phôi chưa đẩy lên catalog → lỗi «chưa có trong catalog».
- Lỗi chặn import (mã lỗi trả về, web dịch qua `importOrder.s2b.issue.<code>`): thiếu cột, Order ID / mã phôi / số lượng sai, thiếu design / label / tracking, link sai, địa chỉ thiếu, phôi không tìm thấy hoặc đã gỡ, không xác định được biến thể, phôi không có mặt sau, chưa có trong catalog, Order ID đã có trong tài khoản, cùng Order ID nhưng khác label/tracking. Một dòng lỗi thì cả đơn (mọi dòng cùng Order ID) bị bỏ qua.
- Cảnh báo (vẫn import): size dán vào khác size của item S2B; không có địa chỉ.
- **Địa chỉ giữ chỗ:** label TikTok là PDF dạng ảnh và hệ thống chưa có OCR, nên dòng không có cột 11–18 dùng địa chỉ cố định `TikTok Customer, Ship by label, Los Angeles, CA 90001, US` (hằng `PLACEHOLDER_ADDRESS`). Hàng vẫn đi theo label; địa chỉ này cũng là địa chỉ gửi S2B khi đẩy.
- Tạo đơn: dựng CSV theo header `ORDER_IMPORT_HEADERS` (SKU HasaPrint, Print Side `1 side`/`2 side`, design, mockup, label, tracking, địa chỉ, Country `US`) rồi gọi `OrderService.importOrders` — dùng lại toàn bộ luồng import thường (tải design/mockup/label, tính giá, chặn trùng Order ID / tracking), đọc cột Result để trả kết quả từng dòng.

Code: `apps/api/src/modules/s2b/` (`s2b-api.service.ts` là client Open API, `s2b.service.ts` là nghiệp vụ đẩy/thanh toán, `s2b-import.service.ts` là import dán, `s2b-order-sync.job.ts` là cron), DTO ở `packages/shared/dtos/s2b.dto.ts`, web ở `services/s2b.ts` + `components/Orders/ordersTable/index.tsx` + `pages/orders/importOrder/S2bPasteImport.tsx`.

## Chưa làm / cần kiểm khi chạy production

- Đơn không có label (S2B tự mua ship) — chưa hỗ trợ.
- Import dán: chưa đọc địa chỉ từ label (cần OCR) — đang dùng địa chỉ giữ chỗ khi thiếu cột 11–18.
- Đã kiểm trên production (15/12/2026): id phôi/màu/size trong `skuMap` khớp Open API. Đẩy thử 1 đơn thật (`SIGN19-WHITE-8X12INCH-F1`) chạy đúng: tạo đơn, cập nhật trạng thái, hủy. **Chưa thanh toán/tải label đơn thật nào qua code** — lần thanh toán đầu nên làm với 1 đơn và kiểm label trên web S2B.
- Kênh 82 là kênh TikTok USPS. Label của sàn khác (Amazon…) có thể cần kênh khác; hiện cả hệ thống dùng chung 1 `S2B_LOGISTICS_ID`.
- Chưa đẩy trạng thái/tracking từ S2B ngược về đơn HasaPrint (đơn ship by label đã có tracking sẵn).
