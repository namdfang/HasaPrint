> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Ship By Seller (SBS) — Tài liệu tái triển khai cho project khác

> File này tổng hợp **toàn bộ** logic "Ship By Seller" đang hoạt động trong project PrintVerse (ebayprint), viết để một
> Claude khác (ở một project tương tự nhưng chưa có tính năng này) đọc và code lại được **không cần xem source gốc**.
> Mọi đường dẫn file/line trong bài là tham chiếu tới project nguồn (PrintVerse) — ở project đích bạn tự đặt vị trí
> tương đương theo kiến trúc của project đó, miễn giữ đúng **logic nghiệp vụ** mô tả dưới đây.
>
> **Lịch sử rà soát 11/2026**: bản đầu tiên mô tả công thức extraItemFee theo đúng **kế hoạch tương lai**
> (`Plans/variation-refactor.md`) chứ không phải code đang chạy lúc đó → đã sửa lại đúng hiện trạng cũ (phí cố định
> theo vị trí line item, $1.5/$2.99, không đọc field `extraItemFee`). Sau đó, theo yêu cầu nghiệp vụ mới, đã
> **code lại thật** công thức extraItemFee trong `processLineItems` (`order.service.ts`) để chuyển sang đúng mô
> hình "cộng dồn quantity toàn đơn, đọc giá trị từ field `extraItemFee` của product/variant/modifier" — bản doc
> này mô tả đúng code **đã triển khai**, không còn là kế hoạch tương lai nữa.

---

## 1. Khái niệm: SBS là gì, phân biệt với "Label"

Mỗi đơn hàng có 1 field `shippingType` với 3 giá trị khả dĩ:

```ts
export const ShippingType = {
  Normal: 'Normal',  // = Ship By Seller (SBS): seller tự lo khâu ship, không có label từ nhà máy
  Label:  'Label',   // nhà máy/nền tảng cung cấp label ship có sẵn (TikTok/Amazon/Etsy...)
  FBA:    'FBA',      // khai báo nhưng KHÔNG có logic nào dùng tới — bỏ qua, coi như chưa triển khai
} as const;
```

- **Mặc định của field**: nếu không set gì, hệ thống coi là `Label` (default ở cả schema DB — `OrderEntity`,
  `default: ShippingType.Label` — và DTO — `shippingType: z.nativeEnum(ShippingType).default(ShippingType.Label)`).
- **Quy tắc xác định SBS khi import đơn (nguồn duy nhất tạo ra đơn SBS trong hệ thống)**:
  ```
  Có giá trị shippingLabelUrl trong dòng import → Label
  KHÔNG có shippingLabelUrl                      → Normal (SBS)
  ```
  Tức là: **không có file label ship = seller tự ship**. Rule này nằm ở 2 chỗ (cố ý trùng để chắc chắn):
  validate layer (`ExcelImportOrderZod.transform` — transform ngay khi parse dữ liệu import) và lại 1 lần nữa
  trong service xử lý import (`formatSingleOrder` — phòng hờ dữ liệu đi vào từ path khác không qua layer validate
  kia).
- **Partner/Open API tạo đơn**: ở project nguồn, path tạo đơn qua Partner API (`PartnerApiService` build
  `internalDto` cho `OrderService.createOrder`) **không set `shippingType`** trong payload, nên mọi đơn tạo qua API
  đều rơi về default `Label` (Mongoose tự fallback `default` khi field là `undefined`) — tức là **đơn SBS tạo qua
  Partner API chưa được hỗ trợ**, đây là một giới hạn đã biết. Nếu project đích cần Partner API tạo được đơn SBS,
  phải chủ động thêm field `shippingType` vào payload tạo đơn của Partner API.
- Field `shippingType` vẫn là field **set trực tiếp được** ở tầng tạo đơn cốt lõi (không bị khoá cứng) — chỉ là
  hiện tại chưa có UI/form nào cho người dùng chọn tay; nếu cần, có thể thêm 1 field chọn SBS/Label vào form tạo
  đơn thủ công trong tương lai.

---

## 2. Extra Item Fee — phụ phí khi đơn SBS có nhiều line item

Đây là phần **chỉ áp dụng cho đơn SBS**, mô phỏng việc hãng vận chuyển (USPS...) tính phụ phí khi 1 gói hàng có
nhiều hơn 1 sản phẩm/số lượng bên trong. Toàn bộ logic nằm trong `processLineItems` (`order.service.ts`), dùng
chung cho cả luồng tạo đơn thủ công/Partner API và import CSV.

### 2.1 Điều kiện áp dụng (phải đủ TẤT CẢ)

1. `order.shippingType === Normal` (đơn SBS).
2. Variant/sản phẩm trong line item có `shippingFee` resolve ra **>= $5.99** — ngưỡng cứng này vẫn còn trong code
   thật (`variantShippingFee >= 5.99`), chưa được bỏ.
3. Nhãn phương thức ship của line item (field riêng `lineItem.shippingMethod`, fallback về option legacy
   `"SHIPPING TYPE"` trên variant nếu field kia trống — qua `getOptionValue(variant.options, product.optionNames,
   'SHIPPING TYPE')`) chứa chuỗi `"SELLER"` (không phân biệt hoa thường).
4. Nếu nhãn đó lại chứa `"TIKTOK"` → **từ chối luôn, throw lỗi** `"Ship by seller is not supported for this
   variant - only ship by Tiktok"`.
   > Edge case thật trong code: check #4 này chỉ chạy **bên trong** nhánh điều kiện #2 (`shippingFee >= 5.99`) —
   > nghĩa là 1 variant gắn nhãn TikTok nhưng có `shippingFee` dưới $5.99 thì **không bị chặn**. Khi tái triển khai
   > cân nhắc có muốn giữ đúng kẽ hở này hay check độc lập với ngưỡng shippingFee.

> Khác với mô tả cũ: **line item KHÔNG bị ép cứng `shippingMethod = "Ship By Seller"` lúc import.** Giá trị này đọc
> thật từ cột "Ship By" (`fulfillShipping`) trong file import, gán trực tiếp vào `lineItem.shippingMethod`. Nếu cột
> đó trống/khác "Ship By Seller" thì điều kiện #3 ở trên không khớp và line item không bị tính phụ phí này.

### 2.2 Công thức tính phí (đúng code thật)

Quy tắc: **đơn vị sản phẩm ĐẦU TIÊN của toàn bộ đơn hàng (tính trên các line item thoả điều kiện SBS ở mục 2.1)
được miễn phí, mọi đơn vị sau đó đều bị tính phụ phí**, cộng dồn quantity tuần tự qua các line item theo đúng thứ
tự trong đơn — không phải tính theo vị trí (index) của line item như bản doc trước.

```
sbsUnitsProcessed = tổng quantity của các line item SBS-hợp-lệ đã xử lý TRƯỚC line item này (bắt đầu = 0)

Với mỗi line item thoả đủ điều kiện ở mục 2.1 (shippingType=Normal, shippingFee>=5.99, nhãn "SELLER"):
  chargeableUnits =
    nếu sbsUnitsProcessed == 0 (đây là line item SBS-hợp-lệ ĐẦU TIÊN xử lý trong đơn):
        max(quantity_của_line_item - 1, 0)      // trừ đi 1 đơn vị miễn phí của TOÀN đơn
    ngược lại (đã có ít nhất 1 đơn vị SBS từ line trước):
        quantity_của_line_item                   // tính phí full, vì đơn vị miễn phí đã "dùng" ở line trước

  extraItemFee_của_line_item = extraItemFeePerUnit_của_line_item * chargeableUnits
  sbsUnitsProcessed += quantity_của_line_item     // cộng dồn cho line sau
```

**Nguồn giá trị `extraItemFeePerUnit`** — đọc theo thứ tự ưu tiên (`order.service.ts` biến `extraItemFeePerUnit`):
```
shippingModifier?.extraItemFee ?? variant.extraItemFee ?? product.extraItemFee ?? 0
```
tức: override theo entry `name` khớp trong `product.modifiers.shippingMethod` (field `extraItemFee` trên entry đó)
> extraItemFee cấp variant (`ProductVariantEntity.extraItemFee`) > extraItemFee cấp product
(`ProductEntity.extraItemFee`) > `0` nếu cả 3 cấp đều chưa cấu hình.

> **Lưu ý vận hành quan trọng**: field `extraItemFee` này phải được **admin nhập tay** cho từng product/variant
> (hoặc override theo shippingMethod modifier) mới có giá trị thật. Nếu sản phẩm/variant chưa từng được cấu hình
> field này ở cả 3 cấp, `extraItemFeePerUnit` resolve ra **đúng $0** — đơn hàng SBS liên quan tới sản phẩm đó sẽ
> **không bị cộng phụ phí nào**, đây là hành vi **chủ đích** (quyết định nghiệp vụ 11/2026), không phải bug.

**Ví dụ minh hoạ** (giả sử đã cấu hình `extraItemFeePerUnit = $2` cho mọi line item liên quan):

| Đơn | Line item (theo thứ tự) | Qty | sbsUnitsProcessed trước line | chargeableUnits | extraItemFee |
|---|---|---|---|---|---|
| Đơn 1 | A | 5 | 0 | max(5-1,0) = 4 | 4 × $2 = $8 |
| Đơn 2 | A | 2 | 0 | max(2-1,0) = 1 | 1 × $2 = $2 |
| Đơn 2 | B | 1 | 2 (đã dùng ở A) | 1 (full, vì sbsUnitsProcessed>0) | 1 × $2 = $2 |
| **Đơn 2 tổng extraItemFee** | | | | | **$4** |

**Cộng vào tổng đơn:** CHỈ với đơn SBS, tổng đơn được cộng thêm:
```
order.total = subtotal_sản_phẩm + shippingFee (MAX shippingFee trong các line item, không phải tổng) + extraItemFee (tổng các line item)
```
Với đơn `Label`, không có `extraItemFee`; thay vào đó cộng 1 khoản phí label cố định/đơn qua hằng số
`DEFAULT_ORDER_LABEL_FEE` (flat fee, không liên quan số lượng sản phẩm). **Lưu ý thực tế**: hằng số này hiện đang
= `0` trong code (có dòng comment-out để sẵn `0.5`) — cơ chế đã được lắp sẵn nhưng đang **vô hiệu trên thực tế**
(mọi đơn Label hiện không bị cộng phí label nào).

Giá trị `shippingFee` và `extraItemFee` được lưu cả ở cấp line item (để truy vết) và cộng dồn lưu lại ở cấp đơn
hàng (`order.shippingFee`, `order.extraItemFee`) để hiển thị/báo cáo.

### 2.3 Lỗi đã gặp — cần tránh khi code lại

Hàm load product dùng cho tính giá (`OrderService.findProducts`) dùng `select` liệt kê field cụ thể và **đã từng
thiếu `extraItemFee`** trong danh sách select. Lúc công thức cũ chưa đọc field này thì bug này "ngủ yên", không
gây hậu quả gì — nhưng khi code lại công thức ở mục 2.2 để đọc `product.extraItemFee`, đã phải **bổ sung
`extraItemFee` vào `select` của `findProducts`** (`order.service.ts`, cùng lúc với việc code lại công thức) thì
field mới có giá trị thật; nếu quên bước này, `product.extraItemFee` sẽ luôn `undefined` → phụ phí âm thầm tính ra
`$0` sai ở tầng fallback cuối (dù `variant.extraItemFee`/modifier override vẫn hoạt động đúng, vì `findVariants`
không có `select` nào nên luôn trả full field). Bài học: **bất cứ khi nào thêm 1 field mới vào công thức
tính giá, phải rà lại mọi query "load entity cho mục đích tính giá" xem có đang select cụ thể field (exclude field
ngoài danh sách) không.** Các query load product cho mục đích khác (hiển thị, pricing modal...) hiện tại đều đã có
`extraItemFee` trong select — chỉ riêng `findProducts` (dùng cho `processLineItems`) là thiếu.

---

## 3. Vòng đời khác nhau giữa đơn SBS và đơn Label

| Khía cạnh | SBS (`Normal`) | Label |
|---|---|---|
| Tracking lúc tạo đơn | **Chưa có** — phải chờ nhập tay/CSV (mục 5); KHÔNG có job tự động nào fetch tracking theo `shippingType=Normal` (xem mục 4) | Có ngay — parse trực tiếp từ file label lúc import |
| `shippingLabelUrl` | Cần nhập tay/CSV kèm tracking (bắt buộc khi update tracking tay) | Có sẵn từ file label |
| `baseCost`/chi phí nhà máy | Có job đồng bộ nền định kỳ (mục 4, job DUY NHẤT thực sự tồn tại) | Tương tự — baseCost sync KHÔNG phân biệt SBS/Label, áp dụng chung |
| Phụ phí | `extraItemFee` cộng dồn theo quantity toàn đơn, đơn giá đọc từ product/variant/modifier (mục 2) | Phí label cố định/đơn qua `DEFAULT_ORDER_LABEL_FEE` (hiện = 0, đang vô hiệu) |
| Giới hạn variant | Từ chối tạo đơn nếu variant gắn nhãn kiểu TikTok (chỉ khi `shippingFee>=5.99`, xem edge case mục 2.1) | Không giới hạn |

---

## 4. Đồng bộ dữ liệu nền cho đơn SBS (basecost) — và vì sao KHÔNG có job tracking/carrier tương tự

> **Khác với bản doc trước**: thực tế trong code nguồn chỉ có **1 job** theo đúng kiến trúc "method dùng chung
> cron + manual" — là job **baseCost**. KHÔNG tồn tại job tracking hay carrier nào gọi vendor Orbit theo cùng kiến
> trúc này. Mục này viết lại cho đúng hiện trạng, tách rõ phần "có thật" (4.1–4.3, baseCost) và phần "tracking hiện
> xử lý khác hẳn, không phải vendor Orbit" (4.4).

### 4.1 Kiến trúc baseCost — 1 method dùng chung cho "bấm nút thủ công" và "cron chạy tự động"

```
[Button FE] → POST /orders/sync-orbit-base-cost  ─┐
                                                   ├──► OrbitBaseCostSyncJob.syncOrbitBaseCost()  (method duy nhất)
[Cron hằng giờ, @Cron(EVERY_HOUR)] ───────────────┘           │
                                                                ▼
                                                    gọi API vendor Orbit lấy baseCost
                                                                │
                                                                ▼
                                              bulkWrite cập nhật field còn thiếu vào DB
```

- **Controller**: `OrderController` gọi **trực tiếp** vào `OrbitBaseCostSyncJob.syncOrbitBaseCost()` — không qua lớp
  Service trung gian riêng.
- **Job class**: `@Cron(CronExpression.EVERY_HOUR, {...})` gắn trên CHÍNH method `syncOrbitBaseCost()`. Controller
  và scheduler đều gọi method này; method không biết (và không cần biết) ai gọi nó.
- Method **không throw lỗi ra ngoài** — tự try/catch, log lỗi, trả về `{scanned:0, updated:0}` nếu thất bại toàn
  phần — để cron không bị crash job runner, và endpoint vẫn trả 200 (chỉ số liệu = 0).

### 4.2 Logic xử lý job baseCost

1. **Query đơn ứng viên**: điều kiện gồm
   - Trạng thái đơn nằm trong constant `IN_PRODUCTION_ONWARD_STATUSES` = `[InProduction, InTransit, Delivered,
     Canceled, Refunded]`. **Lưu ý**: `PartiallyRefunded` KHÔNG nằm trong danh sách này — nếu cần coi đơn hoàn tiền
     1 phần cũng "đáng lẽ đã có basecost", phải tự thêm.
   - Job baseCost **không filter theo `shippingType`** — chạy chung cho cả SBS và Label.
   - `baseCost` chưa có (`null`).
   - Có mã đơn bên ngoài (external order id) để tra cứu — thiếu mã này thì bỏ qua, không tra được.
2. Resolve tài khoản vendor Orbit đang active.
3. Chia batch theo giới hạn page-size API vendor.
4. Với mỗi batch: tính khoảng thời gian tìm kiếm (nới rộng quanh thời điểm tạo đơn), gọi API vendor Orbit lấy dữ
   liệu theo danh sách mã đơn.
5. **Fallback mã đơn hậu tố**: nếu 1 mã đơn không khớp kết quả, thử lại với mã đơn gắn thêm hậu tố `"-1"` (vendor
   lưu đơn reship/tách lô dưới mã có hậu tố) — nếu khớp, ghi kết quả về **mã đơn gốc**.
6. **Ghi lại DB bằng bulkWrite** (unordered), với filter kèm điều kiện `{ _id, baseCost: null }` để tránh đè dữ
   liệu đã có song song (race condition).
7. Trả về `{scanned, updated}` — FE hiển thị toast với 2 số này.

### 4.3 Vendor client (gọi API Orbit)

`OrbitService` hiện tại chỉ có method fetch baseCost (`fetchOrderFundsByPlatformOids`) và method upload ảnh — **không
có method fetch tracking hoặc carrier nào cho vendor Orbit**. Nếu cần thêm job tracking/carrier thật sự gọi vendor
Orbit, phải tự viết thêm từ đầu (login/token cache, multi-account, proxy rotation nếu cần — các mảng này **chưa tồn
tại** cho tracking/carrier, chỉ baseCost mới có).

### 4.4 Cơ chế refresh tracking thực tế (KHÁC kiến trúc baseCost, không qua vendor Orbit)

Hiện trạng thật của việc refresh tracking **không** đi theo kiến trúc "1 method dùng chung cron+manual gọi vendor
Orbit" như baseCost. Có 2 cơ chế riêng biệt, không liên quan vendor Orbit:

- `OrderService.refetchTracking` — **chỉ chạy thủ công** qua `POST /orders/refetch-trackings`. Quét đơn có
  `status in [Pending, Processing, InProduction]` (áp dụng chung cho mọi provider, không còn phân biệt theo quốc
  gia ở câu query nữa — bản trước chỉ quét `InProduction` cho provider non-China và `CarrierReceived` riêng cho
  provider China) + đã có `tracking.trackingNumber` + `lastFetchedAt` quá 1 giờ (hoặc chưa fetch lần nào). Với mỗi
  đơn match, gọi API kiểm tra trạng thái tracking-number (không phải vendor Orbit), luôn ghi lại `trackingStatus`;
  riêng việc **tự động chuyển `order.status`** (vd → Delivered/OutForDelivery/TrackingHold) có 1 gate riêng cho
  provider China: chỉ cho phép nếu `order.status` đang nằm trong đúng 3 status quét ở trên (`trackingSyncStatuses`)
  — provider khác thì luôn cho phép chuyển. Không filter theo `shippingType`, không có fallback hậu tố `-1`, trả
  về 1 số đếm đơn giản (không phải `{scanned, updated}`).
- `TrackingService.refetchTracking` — 1 bộ kiểm tra trạng thái tracking-number tổng quát, chạy qua **BullMQ**
  repeating job (`BullQueue.RefreshTrackingStatus`) **và** 1 endpoint thủ công riêng — đây là ví dụ thật của việc
  "share 1 method giữa cron và manual", nhưng cơ chế là BullMQ, không phải `@Cron`; không filter theo
  `shippingType`, không gọi vendor Orbit, không có fallback hậu tố, không bulkWrite guard kiểu baseCost.

Nếu project đích muốn có **thật** 1 job tracking/carrier kiểu vendor-pull giống baseCost (mục 4.1–4.3), đây là phần
phải **viết mới hoàn toàn**, không có sẵn để tham khảo 1-1 trong code nguồn — chỉ nên tham khảo khung kiến trúc của
job baseCost (mục 4.1) làm mẫu.

---

## 5. Nhập tay / nhập CSV tracking cho đơn SBS

Vì tracking không tự có lúc tạo đơn SBS và không có job tự động tương đương baseCost (mục 4.4), có 2 đường nhập
tay bổ sung:

### 5.1 Cập nhật tracking cho 1 đơn (modal/form đơn lẻ)

- Chỉ cho phép khi đơn đang ở các trạng thái còn "sửa được" (chưa giao xong hẳn) — chặn sửa tracking của đơn đã
  hoàn tất lâu.
- **`shippingLabelUrl` KHÔNG còn bắt buộc** cho đơn SBS (đã bỏ throw `"Shipping label url is required for normal
  shipping"` — quyết định nghiệp vụ 11/2026, seller có thể bổ sung label sau). Cả đơn SBS lẫn Label đều dùng chung
  1 nhánh cập nhật: `trackingNumber` + `shippingLabelUrl` (optional) + `carrierCode` (chọn USPS/GOFO qua UI, có
  logo — danh sách carrier này là tự do ở tầng FE, không ép theo enum `ShippingCarrier` backend).
- Ghi 1 log audit khi update (`hidden: true, actionType: 'UpdateTracking'`).
- Phân quyền: `Admin, Manager, Logistics` (SuperAdmin luôn bypass mọi role-gate trong hệ thống) — không mở cho
  seller thường tự sửa tracking tay (tránh gian lận/sai sót).

### 5.2 Nhập CSV hàng loạt tracking (riêng cho SBS)

- Endpoint nhận nội dung file CSV (giới hạn kích thước ~5MB qua Zod `max(5000000)`), mỗi dòng gồm: mã đơn, tracking
  number, shipping label URL (**bắt buộc ở tầng schema** cho mọi dòng, không điều kiện theo shippingType ngay tại
  đây — việc chặn theo shippingType diễn ra ở bước xử lý tiếp theo, xem dưới).
- **Chặn cứng: dòng nào ứng với đơn KHÔNG phải SBS thì báo lỗi `"Order shipping type is not seller shipping"`** —
  vì mục này chỉ dành riêng cho luồng SBS (đơn Label không cần nhập tay vì đã có tracking từ lúc import).
- Chặn thêm: mã đơn trùng trong file, mã đơn không khớp đơn nào trong hệ thống, đơn đã có đủ cả tracking + label
  URL rồi (không cho ghi đè qua đường import này nữa).
- Ghi đè (`$set`, không merge) field tracking cho các dòng hợp lệ, batch ghi DB 500 dòng/lần, kèm log hiển thị
  `"Import Order Tracking"`.
- **Trả kết quả bằng cách trả lại CHÍNH file CSV đó, thêm 1 cột "result"** ghi rõ dòng nào thành công/lý do lỗi —
  để người dùng tải về xem ngay, không cần tra log riêng.
- Phân quyền giống mục 5.1: `Admin, Manager, Logistics`.

---

## 6. Có webhook từ vendor không?

**Không.** Module `orbit` trong code nguồn **không có controller nào** (chỉ có service/entity/repository) — không
có gì nhận được push từ vendor. Module `webhooks` duy nhất tồn tại trong hệ thống là chiều **ngược lại**: cho phép
seller/partner đăng ký nhận webhook đi ra từ PrintVerse (`@Auth([Admin, Seller])`), không liên quan gì tới nhận dữ
liệu tracking/carrier/basecost từ vendor. Toàn bộ dữ liệu từ vendor Orbit (baseCost) lấy theo kiểu **pull** (mục 4).
Nếu project đích có vendor hỗ trợ webhook thật, nên ưu tiên dùng webhook (nhanh/chính xác hơn pull theo lịch) và
chỉ giữ job pull làm cơ chế dự phòng/backfill.

---

## 7. Phân quyền tổng hợp

| Hành động | Vai trò được phép |
|---|---|
| Bấm nút sync baseCost thủ công | Admin (+ SuperAdmin bypass toàn cục) |
| Xem field basecost thật (field nhạy cảm, lộ chi phí vốn) | Admin, SuperAdmin — vai trò khác thấy ẩn/0 |
| Update tracking tay cho 1 đơn | Admin, Manager, Logistics (+ SuperAdmin bypass) |
| Import CSV tracking hàng loạt | Admin, Manager, Logistics (+ SuperAdmin bypass) |
| Filter "thiếu basecost" trên **modal thống kê** (`statistic-by-product`) | Admin (+ SuperAdmin bypass) |

> **Lỗ hổng phân quyền thật đang tồn tại — cần biết khi tái triển khai**: filter `missingBaseCost=true` áp trực
> tiếp trên endpoint `GET /orders` (danh sách đơn chung) **không có role-check nào riêng** ở tầng xử lý filter, và
> endpoint đó bản thân mở cho cả `Admin, Manager, Seller`. Tức là 1 Manager (hoặc Seller tự gọi query param) vẫn áp
> được filter này trên danh sách đơn của họ — quyền "chỉ Admin" chỉ thực sự được chặn ở modal thống kê riêng, không
> chặn ở filter gốc. Khi tái triển khai, nên gate luôn ở tầng filter, không chỉ ở tầng thống kê, để tránh lặp lại
> lỗ hổng này. SuperAdmin trong hệ thống nguồn bypass MỌI role-gate `@Auth([...])` một cách toàn cục (ở tầng guard
> chung), không phải khai báo lặp lại SuperAdmin ở từng endpoint — khi tái triển khai 1 role "siêu quyền" tương tự,
> nên làm theo cách này (bypass ở guard chung) để tránh quên khai báo ở 1 endpoint nào đó.

---

## 8. Checklist tái triển khai ở project khác

1. [ ] Thêm enum `shippingType` (Normal/Label) vào entity Order, default = Label.
2. [ ] Rule xác định SBS lúc import: không có label URL → Normal.
3. [ ] Thêm field `extraItemFee?: number` ở cấp Product VÀ Variant, cộng field `extraItemFee` trên entry
       `modifiers.shippingMethod` (override theo nhãn shipping method) — đây là nguồn giá trị đơn giá phụ phí, mặc
       định `0`/chưa cấu hình nếu admin chưa nhập (mục 2.2).
4. [ ] Viết công thức "đơn vị đầu TOÀN ĐƠN (cộng dồn qua các line item SBS-hợp-lệ theo đúng thứ tự) miễn phí, mọi
       đơn vị sau đó tính phí theo `extraItemFeePerUnit` của chính line đó" (mục 2.2) — nhớ dùng biến cộng dồn
       quantity declare NGOÀI vòng lặp line item (không phải tính riêng từng line độc lập theo index).
   - Nhớ rà lại mọi query load Product/Variant dùng cho tính giá — đảm bảo field `extraItemFee` được select (xem
     bài học thật đã gặp ở mục 2.3: hàm load Product từng thiếu field này trong `select`).
5. [ ] Viết 1 constant "nhóm trạng thái đáng lẽ phải có basecost" dùng chung cho: job sync baseCost, filter UI
       "thiếu basecost" — và **gate role-check ngay tại tầng filter đó**, không chỉ ở tầng thống kê riêng (xem lỗ
       hổng ở mục 7).
6. [ ] Viết job sync baseCost theo khung 1-method-dùng-chung-cron-và-manual (mục 4.1–4.3), có fallback mã đơn hậu
       tố nếu vendor cần, bulkWrite kèm guard "field đích đang trống" để tránh đè dữ liệu nhập tay.
7. [ ] Nếu cần job tracking/carrier pull từ vendor theo đúng kiến trúc trên — đây là phần **viết mới hoàn toàn**,
       không có sẵn trong code nguồn để copy (xem mục 4.4); nếu chỉ cần tracking tay/CSV cho SBS thì dùng mục 5.
8. [ ] Viết endpoint update tracking tay (bắt buộc label URL nếu SBS) + import CSV tracking (chặn cứng chỉ nhận
       đơn SBS, trả về CSV kèm cột result).
9. [ ] Gate quyền xem `baseCost`/trigger sync theo đúng vai trò quản trị, không mở cho seller thường; làm role
       "siêu quyền" bypass ở tầng guard chung thay vì khai báo lặp ở từng endpoint.
