# Nexus — đẩy đơn sang nhà máy Nexus (Open API)

Chỉ **SuperAdmin** (API `@Auth([RoleType.SuperAdmin])`, web ẩn mọi phần Nexus với role khác — kể cả Admin). Từ trang Orders, chọn đơn → nút **Nexus** trên thanh thao tác hàng loạt → đẩy đơn sang nhà máy Nexus qua Open API chính thức, thanh toán bằng ví Nexus và tự tải label + tracking lên. Hiện **chỉ hỗ trợ đơn ship by label** (`shippingType = Label`).

Không bao giờ tự đẩy hay tự thanh toán: mọi bước đều do admin bấm. Riêng việc cập nhật trạng thái thì có cron chạy nền.

## Cấu hình (env API, không lưu DB)

| Biến | Ý nghĩa |
|---|---|
| `NEXUS_BASE_URL` | Host Open API (production hoặc sandbox) — hỏi admin, không ghi vào repo |
| `NEXUS_WEB_URL` | Trang web nguồn (Supplier Catalog + Nexus Clone đọc API public) |
| `NEXUS_IMAGE_HOSTS` | Host ảnh nguồn được tải về CDN, cách nhau dấu phẩy |
| `NEXUS_APP_KEY`, `NEXUS_APP_SECRET` | Lấy ở trang Open Platform của tài khoản Nexus. Chỉ để trong `.env` trên server, **không commit**, không trả về FE |
| `NEXUS_LOGISTICS_ID` | **Bắt buộc.** Kênh vận chuyển cho đơn có label sẵn. Giá trị là `logistics_platform_id`, **không phải** `id` của kênh trong `logisticsCalculation` (truyền `id` thì Nexus nhận đơn nhưng ghi "未选择物流" tức chưa chọn kênh, phí ship 0). Production: **82** ("美国tiktok在线下单USPS", ship $0.10). 2 đơn thật đã giao qua kênh này, label tải tay. Sandbox: `405`. `GET logistics/orderLogistics?order_no=<third_order_id>` liệt kê các giá trị hợp lệ cho 1 đơn |
| `NEXUS_STORE_ID` | Store bên Nexus gắn cho đơn (tài khoản thật: `101203`, nền tảng Other). Để trống thì tự lấy store nền tảng Other (99) đầu tiên |
| `NEXUS_DESIGN_TYPE` | Cách đặt design vào vùng in: 1 = phủ kín (có cắt), **2 = vừa khít không cắt (mặc định)**, 3 = kéo giãn |
| `NEXUS_CODE_CACHE_DAYS` | Số ngày giữ mã phôi đã tra trong `nexusProductCodes` trước khi hỏi lại Nexus (import dán). Trống = 365 |
| `NEXUS_PROXY_URL` | Proxy cho các lệnh gọi Open API (tạo đơn, thanh toán, label, đồng bộ…), **trừ tải ảnh design** (`material/uploadMaterial`) luôn đi thẳng vì proxy tải lên chậm. Dạng `host:port:user:pass`, proxy phải nhận kiểu HTTP. Trống = gọi thẳng; sai dạng thì ghi log rồi gọi thẳng. Đổi giá trị phải khởi động lại API. Proxy lỗi thì lệnh gọi lỗi, không tự chuyển sang gọi thẳng. Không áp dụng cho Supplier Catalog, tải ảnh design từ Drive về và tải label gốc |

Thiếu key/secret/logistics thì mọi nút báo lỗi "Nexus is not configured". Token (`POST /open/v1/accessToken`) sống 3 ngày, được cache trong bộ nhớ; bị từ chối (HTTP 401, hoặc phản hồi báo `Unauthenticated`) thì tự lấy token mới và thử lại 1 lần.

## Map đơn → Nexus

- Mỗi item tra `variantSku` trong `supplierGroups.skuMap` (Supplier Catalog). Từ đó lấy `sourceId` (basic product = phôi Nexus), `colorId`, `sizeId`. Phôi in 1 mặt và 2 mặt có thể chung một SKU: chọn mục có `printSide` khớp số mặt có design của item (`1 side` / `2 side`). SKU không có trong `skuMap` thì bỏ qua đơn, báo "SKU … is not an Nexus product". Chỉ đơn của sản phẩm đã đẩy từ Supplier Catalog mới đi Nexus được.
- Mặt in: `frontArtworkId` → view 1 (mặt A), `backArtworkId` → view 2 (mặt B). Đơn có design Left/Right/Collar thì bị bỏ qua. Mặt in mà phôi không có (theo `GET basicProduct/{id}`, cache 1 giờ) cũng bị bỏ qua.
- Ảnh design: ưu tiên bản in print-ready local (`printReadyImageIds.Front/Back`), không có thì tải ảnh gốc (Google Drive tải trực tiếp, lỗi thì qua CDN proxy). Ảnh được tải vào kho material Nexus (`POST material/uploadMaterial`, jpg/png — loại file nhận theo magic bytes, tối đa 20MB; mỗi lần tải tối đa 45 giây, treo hoặc rớt mạng thì tự tải lại, tổng 4 lần). Ảnh lớn hơn 20MB thì gửi thẳng link ảnh gốc.
- Địa chỉ: `firstName/lastName/phone/addressLine1+2/city/zip/region` → `firstname/lastname/mobile_phone+telephone/address/city/postcode/province`. `country` "United States"/"USA" đổi thành `US`. Nexus bắt buộc số điện thoại: đơn không có số (đơn TikTok/label thường thiếu) thì điền `0000000000`. Đơn ship by label đã in sẵn label nên số này không dùng để giao.

## Luồng

```
Đẩy lên Nexus  POST /nexus/orders/push { orderIds }   (≤200 đơn)
  → kiểm tra từng đơn (trả về danh sách bỏ qua kèm lý do): không Canceled/Refunded, ship by label,
    có label (labelFile hoặc tracking.shippingLabelUrl), có tracking, map được mọi item, chưa đẩy
  → ghi nexusOrders.pushStatus = Pushing, trả về ngay; chạy nền 2 đơn song song:
      mỗi item: tải design lên material → POST product/quickCreate (phôi + màu + size + design) → product_id
      POST order { third_order_id, platform 99, store_id, logistics_id, address, items[product_id, num, size_id, color_id] }
  → Pushed (nexusOrderId, status 2 "chờ thanh toán") hoặc Failed (error + rawResponse)

Thanh toán Nexus  POST /nexus/orders/pay { orderIds }   (hộp xác nhận trên web)
  → đơn Pushed chưa thanh toán: POST orderPay { ids } (trừ số dư ví Nexus, trả tổng tiền + số dư còn lại; mọi số tiền Nexus tính bằng CNY ¥)
  → sau đó chạy nền: tải PDF label → POST order/{id}/logistics (file + track_number) → labelStatus Uploaded/Failed
    (vừa thanh toán xong Nexus chưa tạo bản ghi vận chuyển → bị từ chối; Nexus trả lỗi thì chờ 60 giây thử lại, tối đa 5 lần)
  → Nexus có thể từ chối thanh toán cả lô khi một phôi hết công suất trong ngày (mở lại 0h hôm sau): không đơn nào bị trừ tiền, bỏ đơn đó ra rồi trả lô còn lại
  → đơn đã thanh toán nhưng label lỗi/chưa tải: bấm lại chỉ tải lại label, không thanh toán lần nữa

Cập nhật trạng thái  POST /nexus/orders/sync { orderIds }  + cron NEXUS-ORDER-SYNC mỗi 30 phút
  → GET order/{id}: status, status_text, pay_status (3 = đã trả), total_amount. Đơn status 6 (đã gửi) / 7 (đã hủy) thì cron bỏ qua

Hủy đơn trên Nexus  POST /nexus/orders/cancel { orderIds }
  → chỉ đơn chưa thanh toán: DELETE order/{id} → pushStatus Canceled. Đơn đã thanh toán phải hủy trên web Nexus
```

Không dùng `order/createWithDesign`: trên sandbox API này luôn trả lỗi "网络异常" (lỗi mạng) với mọi tổ hợp đã thử (12/2026). Cách quickCreate + `POST order` đã chạy thông trên sandbox: tạo, thanh toán, tải label, đồng bộ, hủy, đẩy lại.

## Dữ liệu — collection `nexusOrders`

1 đơn HasaPrint = 1 bản ghi (`orderId` unique). Bản ghi tách khỏi `orders` để không đổi kiểu `Order` dùng chung.

- `pushStatus`: `Pushing` | `Pushed` | `Failed` | `Canceled`. Bản ghi `Pushing` quá 30 phút (ví dụ server khởi động lại giữa chừng) thì cho đẩy lại.
- `thirdOrderId`: lần đầu = External ID của đơn (mã đơn sàn, vd mã TikTok), đơn không có External ID thì dùng mã HasaPrint (`order.code`). Mã HasaPrint luôn nằm ở `remark` của đơn Nexus. Đẩy lại sau khi đơn Nexus đã hủy thì thêm hậu tố `-2`, `-3`… (`attempt`). Đẩy lại sau lỗi thì giữ mã cũ.
- `nexusOrderId`, `nexusStatus`/`nexusStatusText`, `isPaid`, `totalAmount`, `paidAt`.
- `labelStatus`: `None` | `Uploading` | `Uploaded` | `Failed`. Thêm `trackingNumber`.
- `items[]`: `{ lineItemId, sku, basicProductId, colorId, sizeId, quantity, productId, views }`.
- `error`, `rawResponse` (response gốc gần nhất, cắt 20KB), `pushedAt`, `syncedAt`, `pushedById`.

## Giao diện (bảng Orders, chỉ SuperAdmin)

- Thanh thao tác hàng loạt có nút **Nexus** (icon nhà máy), menu gồm: Đẩy lên Nexus · Thanh toán Nexus · Cập nhật trạng thái Nexus · Hủy đơn trên Nexus. Thanh toán và hủy có hộp xác nhận. Đơn bị bỏ qua hiện trong toast cảnh báo (5 đơn đầu, kèm lý do đã dịch).
- Chip `Nexus · <trạng thái>` dưới ảnh mockup (cột Mockup/Design). Các trạng thái: Đang đẩy · Lỗi đẩy · Chờ thanh toán · Đang tải label · Lỗi label · Đã thanh toán · Đã gửi hàng · Đã hủy. Rê chuột vào chip để xem mã đơn Nexus, số tiền, trạng thái Nexus và lỗi.
- Khi còn đơn đang đẩy hoặc đang tải label, bảng tự hỏi lại `GET /nexus/orders?orderIds=` mỗi 5 giây.

## Import đơn bằng cách dán (trang Import Orders, chỉ SuperAdmin)

Thẻ thứ 3 **«Dán đơn Nexus»** ở `/orders/import` mở modal `pages/orders/importOrder/NexusPasteImport.tsx`: dán dòng từ bảng tính (cách nhau bằng Tab, **không** có dòng tiêu đề, tối đa 200 dòng) → **Kiểm tra** → bảng xem trước (phôi Nexus, màu/size/mã item, SKU HasaPrint, địa chỉ, lỗi đỏ / cảnh báo vàng) → **Import N đơn** → kết quả từng dòng (mã đơn HS hoặc lỗi). Đơn tạo trong **tài khoản đang đăng nhập** (không dùng ô «Nhập hộ»), **không** tự đẩy Nexus — đẩy bằng menu Nexus ở bảng Orders.

Thứ tự cột:

| # | Cột | Ghi chú |
|---|---|---|
| 1 | Order ID | `externalId`; nhiều dòng cùng Order ID = 1 đơn nhiều sản phẩm (phải cùng label + tracking) |
| 2 | SKU | **mã phôi Nexus** (vd `WDT85W`), tra bằng Open API `GET basicProduct?code=` — chỉ thấy phôi đang bán |
| 3 | Quantity | 1–100 |
| 4 | Size | vd `40*30 IN`; khớp size Nexus theo bộ số, không tính thứ tự (`30x40 Inch`); size chữ (áo quần) so đúng size, `XXL` = `2XL`; size Nexus không có số (`One Size`) khớp mọi size |
| 5 | Color | `All` / `All Color` / trống = mọi màu; khác thì so đúng tên màu Nexus |
| 6 | Logo Link Front | link design mặt trước (Drive…) |
| 7 | Logo Link Back **hoặc** SKU người bán | là link → design mặt sau (phôi phải có view 2); không phải link → SKU người bán, phần sau dấu `-` cuối là **mã item Nexus** (vd `8QKNMD-JEHKW7` → `JEHKW7`) dùng để chọn đúng màu + size |
| 8 | Mock Up | ảnh mockup TikTok |
| 9 | Tracking Number | bắt buộc |
| 10 | Label | link PDF label, bắt buộc (chỉ ship by label) |
| 11–18 | First name, Last name, Address 1, Address 2, City, State, ZIP, Phone | **tuỳ chọn**; có thì phải đủ tên, địa chỉ 1, thành phố, bang, ZIP |

Server (`nexus-import.service.ts`, `POST /nexus/import/check` và `POST /nexus/import`, body `{ text }`):
- Tra mã phôi: đọc collection **`nexusProductCodes`** trước (`code` unique → `basicProductId`, `product` = id/code/tên/views/colors/sizes/items + `designWidth`/`designHeight`, `checkedAt`). Chỉ gọi `GET basicProduct?code=` khi mã chưa lưu, bản lưu chưa có `designWidth` hoặc cũ hơn `NEXUS_CODE_CACHE_DAYS` ngày; tra được thì lưu/ghi đè. Nexus lỗi mà còn bản cũ → dùng bản cũ; Nexus báo không còn phôi → xoá bản lưu và báo lỗi. Mã không tìm thấy thì không lưu (lần sau hỏi lại).
- Kích thước design khuyên dùng: `NexusApiService.getBasicProduct` tách dòng «建议图片像素 WxHpx» trong mô tả phôi (`desc`) thành `designWidth`/`designHeight` (null khi phôi không ghi). Bảng xem trước của «Dán đơn Nexus» hiện «Design WxH px» dưới tên phôi (`designPixels` của dòng). Số này là kích thước design thật nên làm; `recommend_pixels` của API chỉ là khung tối đa (tapestry trả khung vuông).
- Chọn biến thể: mã item ở cột 7 → `items` của phôi; không có thì lọc theo size + màu; phôi chỉ có 1 item thì lấy luôn. Rồi tìm `skuMap` (Supplier Catalog) có `sourceId` = id phôi, cùng `colorId` + `sizeId` → SKU HasaPrint. Phôi chưa đẩy lên catalog → lỗi «chưa có trong catalog».
- Lỗi chặn import (mã lỗi trả về, web dịch qua `importOrder.nexus.issue.<code>`): thiếu cột, Order ID / mã phôi / số lượng sai, thiếu design / label / tracking, link sai, địa chỉ thiếu, phôi không tìm thấy hoặc đã gỡ, không xác định được biến thể, phôi không có mặt sau, chưa có trong catalog, Order ID đã có trong tài khoản, cùng Order ID nhưng khác label/tracking. Một dòng lỗi thì cả đơn (mọi dòng cùng Order ID) bị bỏ qua.
- Cảnh báo (vẫn import): size dán vào khác size của item Nexus; không có địa chỉ.
- **Địa chỉ giữ chỗ:** label TikTok là PDF dạng ảnh và hệ thống chưa có OCR, nên dòng không có cột 11–18 dùng địa chỉ cố định `TikTok Customer, Ship by label, Los Angeles, CA 90001, US` (hằng `PLACEHOLDER_ADDRESS`). Hàng vẫn đi theo label; địa chỉ này cũng là địa chỉ gửi Nexus khi đẩy.
- Tạo đơn: dựng CSV theo header `ORDER_IMPORT_HEADERS` (SKU HasaPrint, Print Side `1 side`/`2 side`, design, mockup, label, tracking, địa chỉ, Country `US`) rồi gọi `OrderService.importOrders` — dùng lại toàn bộ luồng import thường (tải design/mockup/label, tính giá, chặn trùng Order ID / tracking), lấy kết quả theo Order ID từ danh sách `ImportOrderResult` (`orderCode` có nghĩa là đơn đã tạo, lỗi ghép từ `errors`).

Code: `apps/api/src/modules/nexus/` (`nexus-api.service.ts` là client Open API, `nexus.service.ts` là nghiệp vụ đẩy/thanh toán, `nexus-import.service.ts` là import dán, `nexus-order-sync.job.ts` là cron), DTO ở `packages/shared/dtos/nexus.dto.ts`, web ở `services/nexus.ts` + `components/Orders/ordersTable/index.tsx` + `pages/orders/importOrder/NexusPasteImport.tsx`.

## Chưa làm / cần kiểm khi chạy production

- Đơn không có label (Nexus tự mua ship) — chưa hỗ trợ.
- Import dán: chưa đọc địa chỉ từ label (cần OCR) — đang dùng địa chỉ giữ chỗ khi thiếu cột 11–18.
- Đã kiểm trên production (15/12/2026): id phôi/màu/size trong `skuMap` khớp Open API. Đẩy thử 1 đơn thật (`SIGN19-WHITE-8X12INCH-F1`) chạy đúng: tạo đơn, cập nhật trạng thái, hủy. **Chưa thanh toán/tải label đơn thật nào qua code** — lần thanh toán đầu nên làm với 1 đơn và kiểm label trên web Nexus.
- Kênh 82 là kênh TikTok USPS. Label của sàn khác (Amazon…) có thể cần kênh khác; hiện cả hệ thống dùng chung 1 `NEXUS_LOGISTICS_ID`.
- Chưa đẩy trạng thái/tracking từ Nexus ngược về đơn HasaPrint (đơn ship by label đã có tracking sẵn).
