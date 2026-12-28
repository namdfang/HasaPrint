# All Orders — Function Description

> **File:** `apps/web/src/pages/orders/allOrders/index.tsx`
> **Route:** `/orders/list`

---

## 1. Overview

Trang **All Orders** là trang quản lý đơn hàng chính của hệ thống HasaPrint. Cho phép user xem, lọc, tìm kiếm, xuất file, và thực hiện các thao tác hàng loạt trên đơn hàng.

---

## 2. Luồng hoạt động (Flow)

### 2.1 Khởi tạo trang

```
User truy cập /orders/list
  → useSearchParams() đọc toàn bộ query params từ URL
  → fetchOrders() + fetchOrderStatistics() chạy song song
  → fetchProviders() lấy danh sách providers
  → fetchUsers() (chỉ Admin/SuperAdmin/SellerManager ở môi trường dev)
  → Render: PageShell (title "Orders" + description = stats + actions = Import Trackings (admin/logistics) · **Create order**) → [PeriodRangeBar + status Tabs dạng segmented] → Filter bar (inputs + Search + nút admin) → OrderTable
```

Trang dùng `PageShell` (không còn BreadCrumb): title font-display "Orders" (KHÔNG có description). **Dòng thống kê** `X orders · Y items · Z quantity` (số in đậm) được nhét vào **`tabBarExtraContent.right` của status Tabs** — nằm bên phải hàng status tabs, tận dụng khoảng trống (ẩn trên mobile `hidden md:inline-flex`). **actions** = chỉ nút **Import Trackings** (Admin/Manager/Logistics). Slot **tabs** = `PeriodRangeBar` (date range segmented, giống Home) **nằm trên** status Tabs. Slot **filters** = filter bar; bên phải nút **Search** có **Export order** (chỉ Admin) + **Create order** (nút primary nổi bật, thay «Import CSV», role Seller/SellerManager/Admin).

### 2.2 Luồng lọc & tìm kiếm

```
User thay đổi filter dạng Select/DatePicker
  → updateSearchParams() cập nhật URL query string
  → useEffect([location.search]) trigger
  → fetchOrders() + fetchOrderStatistics() gọi lại API
  → Table re-render với data mới

Riêng 2 ô text (External ID, Tracking number) — **bulk-search bằng paste, KHÔNG còn modal**:
  → gõ/paste vào local state (externalIdInput/trackingInput)
  → `onPaste`: nếu clipboard có xuống dòng/tab/phẩy → chặn default, gộp token thành chuỗi cách nhau ", " (giữ nguyên list dù input 1 dòng)
  → useDebounce 500ms → `applyTokenSearch`: 1 token → param đơn (`externalId`/`trackingNumber`), NHIỀU token → param bulk (`externalIds`/`trackingNumberIn`), reset `page=1`
  → Enter hoặc nút "Search" = commit ngay (buildTokenParams cho cả 2 ô)
  → reverse-sync: param đổi từ ngoài (clear filters/URL) → cập nhật lại input
```

**Tất cả filter state được sync với URL** → user có thể bookmark/share link với filter đã chọn.

**Applied-filter chips:** khi có filter đang áp dụng, một hàng chip (viên xanh nhạt `bg-primary-50`, không viền) hiện dưới filter bar — mỗi chip = `label: value`, bấm để gỡ filter đó; kèm nút "Clear all" gỡ toàn bộ.

### 2.3 Luồng chuyển tab trạng thái

```
User click tab (e.g., "Pending", "InTransit")
  → handleStatusChange(status)
  → Nếu "Archived": set archived=true, xóa status param
  → Nếu status rỗng: xóa cả status & archived (= All orders)
  → Nếu status cụ thể: set status param, xóa archived
  → URL thay đổi → trigger fetchOrders()
```

### 2.4 Luồng export đơn hàng

```
Cách 1: "By Order Selected"  (định dạng FACTORY — mỗi dòng = 1 line item)
  → User chọn các đơn hàng trong table (checkbox) → rowSelection build exportRows/line item
  → Click Export → handleSelectExport()
  → Build sheet aoa theo FACTORY_EXPORT_COLUMNS (27 cột, đúng thứ tự) → Download "Orders-{timestamp}.xlsx"

  Cột (đúng thứ tự):
  OrderNumber←externalId · Seller Remark←user.sellerRemark · Shop←user.shopName ·
  Factory←provider.name · Consignee←firstName+lastName · Mobile←phone · Country · Province/State←region ·
  City · District(trống) · Address 1/2 · Zip Code←zip · Company Name(trống) · Delivery Express(hằng "USPS") ·
  Product Code←lineItem.providerSku||variantCode ·
  Redering One←id (remoteName) mockup ĐÃ ĐẨY hệ thống mới, fallback mockupUrl nếu chưa đẩy ·
  Redering Two←TRỐNG ·
  Print Pictures←id design front + "+" + id design back (không khoảng trắng; mỗi mặt fallback url gốc nếu chưa đẩy; chỉ 1 mặt → không có dấu +) ·
  Number←quantity ·
  Process Type←map từ printType: DTF→"White Ink Hot Stamping", DTG→"White Ink Direct Spray", khác→giữ nguyên, trống→mặc định "White Ink Hot Stamping" ·
  Printing Position←theo design có mặt nào: cả 2→"Front+Back", chỉ front→"Front", chỉ back→"Back" ·
  Tracking number · label url←labelFile.url ·
  mockup←mockupUrl gốc của khách · design front←frontArtworkUrl gốc · design back←backArtworkUrl gốc

  → Yêu cầu BE: getOrders projection user thêm `sellerRemark/shopName`, lineItems thêm `providerSku/printSide/printType`
    (variantCode đã có). `attachPushStatuses` gắn thêm `pushNames: {Front|Back|...|Mockup: remoteName}` (chỉ record
    orbitUploads Success CỦA TÀI KHOẢN ORBIT ACTIVE, khớp theo url gốc — nên xuyên đơn) để export lấy id trên hệ thống
    mới; đồng thời ẨN `designPushStatus/Error/Progress` cấp đơn nếu lượt đẩy gần nhất thuộc tài khoản orbit khác
    (`order.designPushAccount`, xem OrderReview.md mục Multi-account orbit).
    exportRow (`ExportableOrder`) mở rộng thêm frontPushedName/backPushedName/mockupPushedName.

Cách 2: "By Time Selected"  (mỗi dòng = 1 line item, xử lý bất đồng bộ ở BE)
  → User chọn khoảng thời gian (RangePicker)
  → Click Export → handleSendExportOrders()
  → Gửi request tới API để server xử lý export (`export.consumer.ts` handleExportOrder)
  → Server gửi file qua email/notification

  2 cột "Subtotal Order" + "Factory Price" (ngay bên trái "Order Total", đúng thứ tự này) =
  `order.subTotal` và `order.baseCost` (baseCost xem §Sync base cost dưới) — cả 2 là số ở MỨC ĐƠN
  nên chỉ hiện giá trị ở dòng line item ĐẦU TIÊN của đơn (`i === 0`), các dòng item sau của cùng đơn
  để 0 (tránh cộng trùng khi SUM cả cột trong Excel). `getOrders` phải project thêm `subTotal` ở
  $project mức đơn (KHÁC `lineItems.subTotal` là field mức item, luôn có sẵn) — thiếu field này thì
  cột Subtotal Order ra toàn 0 dù order.subTotal có giá trị.

Label: ngoài nút "Labels" (tải zip đồng bộ), Admin có nút "Merge Labels" gộp label các đơn selected
thành 1 file PDF ngầm ở backend → xem `FunctionDescription/LabelMerge.md`.

Cách 3: "By Skin Card"  (đơn selected — mỗi dòng = 1 line item)
  → User chọn các đơn hàng trong table (checkbox, dùng chung exportOrders với Cách 1)
  → Click Export → handleSkinCardExport()
  → Build sheet aoa theo SKIN_CARD_EXPORT_COLUMNS (14 cột) → Download "Orders-SkinCard-{timestamp}.xlsx"

  Cột (đúng thứ tự):
  Price←itemTotal (giá hệ thống của line item) · Order ID←externalId · Qty←quantity · Link Mockup←mockupUrl1||mockupUrl2 ·
  Link Design←frontArtworkUrl + backArtworkUrl (url gốc, nối xuống dòng trong 1 ô) ·
  Link Label←shippingLabelUrl · Ten Khach Hang←firstName+lastName ·
  Da Lam Xong / Da in Xong / SHIP / Final price←TRỐNG (team điền tay) · Note←sellerNote ·
  Sleeve Left←leftArtworkUrl · Sleeve Right←rightArtworkUrl (design mặt Left/Right trên line item — tức design
  cánh tay; trống nếu item không có design 2 mặt này, ví dụ áo không in cánh tay)

Cách 4: "By Design Tracking"  (đơn selected — mỗi dòng = 1 line item, **chỉ SuperAdmin thấy nút trong dropdown**)
  → User chọn các đơn hàng trong table (checkbox, dùng chung exportOrders với Cách 1/3)
  → Click Export → handleDesignTrackingExport()
  → Build sheet aoa theo DESIGN_TRACKING_EXPORT_COLUMNS (11 cột) → Download "Orders-DesignTracking-{timestamp}.xlsx"

  Cột (đúng thứ tự):
  Date←ngày xuất file (dayjs(), KHÔNG phải ngày tạo đơn) · Order ID←externalId ·
  SKU←providerSku ĐÚNG field "Factory SKU" khi edit sản phẩm (KHÔNG fallback variantCode — mã ID nội bộ tự sinh,
  nhìn như random, không phải SKU; trống nếu chưa điền) ·
  Quantity←quantity · Size · Color (tách từ variant Color×Size, xem dưới) ·
  Logo Link Front←frontArtworkUrl · Logo Link Back←backArtworkUrl · Mock Up←mockupUrl1||mockupUrl2 ·
  Tracking Number←trackingNumber · Label←shippingLabelUrl

  → Size/Color: KHÔNG split `variantLabel` theo vị trí cố định (thứ tự optionNames không đảm bảo luôn là Color trước
    Size) — lấy theo TÊN trục, giống `resolveColorSize` ở BE (`product.service.ts`): tìm index của 'color'/'size'
    trong `lineItem.optionNames` rồi đọc giá trị tương ứng trong `lineItem.options`. Yêu cầu `getOrders` (danh sách
    đơn trang này) phải project thêm `lineItems.optionNames/options` (trước đây chỉ có `variantLabel`).

Nút «Copy đơn vật lý» (chỉ SuperAdmin, filter bar cạnh Export order — copy vào clipboard, không tải file)
  → handleCopyPhysicalOrders(): gọi `GET /orders` với **bộ lọc hiện tại** (`getQuery({ page, limit: 100 })`) lần lượt
    từng trang tới hết `total` — không cần tích chọn, copy mọi đơn khớp bộ lọc ở mọi trang
  → Mỗi line item 1 dòng, 10 cột cách nhau Tab, KHÔNG dòng tiêu đề (ô có Tab/xuống dòng thay bằng dấu cách) — cùng
    định dạng dòng dán của luồng lên đơn Nexus:
    Order ID←externalId · mã phôi←providerSku (Factory SKU của biến thể, trống nếu chưa điền) · số lượng · Size · Color
    (theo tên trục như Cách 4) · design mặt trước←frontArtwork.url · design mặt sau←backArtwork.url (trống nếu không có)
    · mockup←mockups[0]||mockups[1] · tracking←tracking.trackingNumber · link label←labelFile.url
  → Toast "Đã copy N dòng (M đơn)"; không có đơn nào → báo lỗi, không ghi clipboard
```

### 2.5 Luồng phân trang & sắp xếp

```
User thay đổi page/pageSize/sort
  → handleTableChange(pagination, filters, sorter)
  → Cập nhật URL: page, limit, sort, order
  → Trigger fetchOrders()
```

---

## 3. Các bộ lọc (Filters)

Mobile (`MobileOrderList.tsx`): mỗi đơn là thẻ bo 18px (ảnh 64px + mã đơn + ext + Status tag + Total/Qty/Track/ngày); **Qty = tổng `lineItems[].quantity`** (giống cột Value desktop — order không có field `quantity`). Bấm vào nội dung mở drawer chi tiết.

Desktop: filter bar là **1 hàng pill đồng bộ** (bỏ label phía trên) — mọi Input/Select/Button đều `rounded-full`, cao `h-10`, căn giữa. Ô External ID có icon prefix `Hash`, ô Tracking có icon `Truck`. Mobile: nút "Filters (n)" mở Drawer (input/select cũng `rounded-full`). Số liệu ở description (`X orders · Y items · Z quantity`, số in đậm màu chữ chính). Status tab dùng compat `Tabs type="card"` (segmented kiểu iOS: track xám bo tròn rộng vừa nội dung, tab active là viên trắng, cuộn ngang khi hẹp); số đếm trên tab màu xám nhạt. **Đã ẩn các filter Provider / Shipping Type / Tracking Status / Country**.

| Filter | Component | Param URL | Mô tả |
|--------|-----------|-----------|--------|
| External ID | Input (paste bulk) | `externalId` (1 mã) / `externalIds` (nhiều) | Paste 1 hoặc nhiều mã (phẩy/xuống dòng) → tự bulk-search, KHÔNG mở modal |
| Tracking Number | Input (paste bulk) | `trackingNumber` (1) / `trackingNumberIn` (nhiều) | Paste 1 hoặc nhiều mã vận đơn → tự bulk-search |
| Product | ProductSearchDynamic | `productId` | Tìm kiếm sản phẩm động (debounce 500ms, hiển thị ảnh). **Chỉ list sản phẩm visible** — query gắn `isHidden=false`, không hiện sản phẩm bị ẩn |
| Date Range | **PeriodRangeBar** (segmented, trên status tabs — KHÔNG còn trong filter bar) | `from`, `to` | Presets Today/Yesterday/This-Last week/month/year + custom range qua calendar |
| Status Tab | Tabs | `status` | Lọc theo trạng thái đơn hàng |
| Archived | Tab "Archived" | `archived` | Đơn đã lưu trữ |
| ~~Provider / Shipping Type / Tracking Status / Country~~ | — | `providerId`/`shippingType`/`trackingStatus`/`country` | **Đã ẩn khỏi UI** (param vẫn đọc được nếu có sẵn trong URL) |
| Thiếu basecost | Không có UI trực tiếp — chỉ bật qua modal "Xem thống kê" → tab Tài chính → bấm số "Đơn thiếu basecost" | `missingBaseCost=true` | Override `status` thành `IN_PRODUCTION_ONWARD_STATUSES` + `baseCost: null`; hiện chip "Basecost: Thiếu" ở hàng appliedFilters để xoá. **Chỉ gửi key này lên BE khi `true`** — tuyệt đối không gửi `missingBaseCost=false` vì `toQueryString` + `z.coerce.boolean()` ở BE coerce CHUỖI `"false"` thành `true` (`Boolean("false") === true`), xem `getQuery()` trong `index.tsx`. |
| Chưa đầy đủ design (7 ngày) | Checkbox cạnh nút "Sync tracking" trong filter bar, **chỉ Admin/SuperAdmin** | `designIncomplete7d=true` | Override `createdAt` thành 7 ngày gần nhất (bỏ qua `from`/`to` đang chọn) + `_id: {$in: [...]}` theo danh sách đơn tính được từ `OrderService.findDesignIncompleteOrderIds` (BE). Tiêu chí: trong các file diện đẩy Orbit của đơn (artwork 5 mặt + mockup đầu tiên, dedupe theo artworkId — cùng cách tính `pushSummary` ở `attachPushStatuses`), phải `pushed === total` và không có file `Failed` mới coi là "đủ"; đơn không có file nào thuộc diện đẩy (`total = 0`) được coi là đủ. Hiện chip "Design: Chưa đủ (7 ngày)" ở hàng appliedFilters để xoá; cũng chỉ gửi key này lên BE khi `true`, cùng lý do coerce boolean như `missingBaseCost`. |

---

## 4. Thanh thống kê (Stats Bar)

3 chỉ số tổng hợp theo filter hiện tại hiển thị trong `description` của PageShell (dạng `1,234 orders · 5,678 items · 9,012 quantity`):

- **Orders**: Tổng số đơn hàng (`total`)
- **Items**: Tổng số line items (`orderStatistic.totalItem`)
- **Quantity**: Tổng số lượng sản phẩm (`orderStatistic.totalQuantity`)

### 4.1 Modal "Xem thống kê" (thống kê theo sản phẩm — admin)

Nút **"Xem thống kê"** (icon `BarChart3`) nằm cạnh nút Export, **chỉ Admin/SuperAdmin** thấy (`isAdmin`). Mở `ProductStatisticsModal` (`pages/orders/allOrders/ProductStatisticsModal.tsx`), gọi `GET orders/statistic-by-product` với **đúng query string `getQuery()` đang áp dụng trên trang** (toàn bộ filter: status, provider, store, user/email, product, country, tracking… + khoảng ngày `from`/`to`).

Backend (`OrderService.getProductStatistics`) dựng lại cùng bộ `filterQuery` như list đơn (có `applyAdminScope`, `applyDateFilters`), `$lookup` sang `lineItems` + `users`, gom theo `productCode`. Quy tắc:

- **Đếm MỌI status** trong khoảng (không tự loại Canceled/Refunded/Pending); chỉ lọc status khi người dùng chủ động chọn tab status.
- **Tiền tính theo line item**: `totalCost = Σ item.total`, `baseCost = Σ item.basePrice × quantity`. Nếu không có `basePrice` thì cột base hiện `—` và `hasBaseCost=false`.
- Endpoint chỉ Admin/SuperAdmin gọi được (`@Auth([RoleType.Admin])`, guard tự cho SuperAdmin qua).

> **Base cost** = `order.baseCost` (giá gốc nhà máy, lấy tự động từ orbit funds qua cron hàng giờ — xem `Architecture/Event_Driven.md` §4.5). Là số **mức đơn** (order-level), BE chỉ trả cho **Admin/SuperAdmin** (projection `getOrders`/`getOrdersWithLabelInfo` gate bằng `isAdminRole`). Vì là order-level nên modal thống kê **không chia base về từng sản phẩm**: chỉ hiện ở KPI tổng + mỗi user (cộng `baseCost` các đơn distinct của user đó); bảng theo sản phẩm **không có cột base**.
>
> Nút **"Sync base cost"** (icon `RefreshCcw`, cạnh "Xem thống kê", chỉ Admin/SuperAdmin) gọi `POST orders/sync-orbit-base-cost` chạy NGAY logic sync (giống cron), trả `{ scanned, updated }` → toast "quét N đơn, cập nhật M đơn"; có cập nhật thì reload bảng. Dùng để test/chạy tay không cần đợi cron.
>
> Đơn không tra được funds bằng `externalId` gốc (combo/multi-item có thể lưu dưới platformOid dạng `"{externalId}-1"` trên orbit) được **thử lại đúng 1 lần** với `externalId + "-1"` ngay trong cùng lượt chạy (cron hoặc nút bấm) trước khi bỏ qua đợi lượt sau — xem `orbit-base-cost-sync.job.ts`.
>
> Nút **"Sync tracking"** (icon `RefreshCcw`, cạnh "Sync base cost", chỉ Admin/SuperAdmin) gọi `POST orders/refetch-trackings` — quét đơn `Pending/Processing/InProduction` có sẵn `tracking.trackingNumber` và gọi API kiểm tra trạng thái tracking (không phải vendor Orbit); toast "Sync tracking successfully!", có cập nhật thì reload bảng + thống kê. Trước đây hàm đã có trong code nhưng chưa gắn nút nào trên trang này (chỉ có ở trang DropShip/Stock) — đã bổ sung nút 11/2026. Chi tiết logic xem `documents/ShipBySeller.md` §4.4.
>
> Job quét theo `IN_PRODUCTION_ONWARD_STATUSES` (`InProduction · InTransit · Delivered · Canceled · Refunded`) — KHÔNG chỉ `InProduction` như trước. Trước đây đơn trôi qua trạng thái khác (vd `InProduction` → `InTransit`) trước khi orbit trả funds sẽ bị kẹt `baseCost: null` vĩnh viễn vì cron chỉ quét đúng `InProduction`; giờ quét tiếp ở các trạng thái sau đó nên không còn bị kẹt. Hằng số dùng chung cho cả tiêu chí "đơn thiếu basecost" ở tab Tài chính (§4.2).

Modal gồm:
- **6 KPI**: Đơn (distinct), Loại SP (distinct `productCode`), Người dùng (distinct), Tổng SL, Total cost, Base cost (order-level). KPI + bảng phản ánh trạng thái đang lọc (nếu có).
- **Hàng chip "Trạng thái đơn"**: mỗi `OrderStatus` 1 chip kèm **số đơn** (vd Pending 12 · InProduction 30 · Canceled 3…) + chip "Tất cả". Bấm 1 chip → lọc toàn bộ thống kê theo status đó (refetch BE với param `status` override), bấm lại để bỏ lọc. Facet `byStatus` ở BE **luôn tính full mọi status** (không chịu ảnh hưởng status đang chọn) nên thanh chip giữ nguyên làm điều hướng; chỉ `byProduct`/`byUser`/`summary` bị lọc (status match đặt trong từng facet, không ở `$match` gốc).
- **Tab "Theo sản phẩm"**: bảng mỗi `productCode` kèm **ảnh mockup đại diện** (thumbnail 36px qua `ImagePeek`, lấy từ `mockupIds[0]` → collection `images`; không có thì hiện icon placeholder), tên + mã, **Số đơn** (số đơn distinct chứa sản phẩm), Số lượng, % trên tổng SL, total cost (KHÔNG có base — base là order-level); có ô tìm kiếm + sắp theo số lượng / total cost / tên.
- **Tab "Theo người dùng"**: mỗi user 1 dòng (số loại SP, **Số đơn**, tổng SL, total cost, **base cost order-level** của user), bấm để bung bảng sản phẩm của user đó (ảnh mockup 28px + Số đơn, Số lượng, total cost từng sản phẩm). Mockup trong bảng chi tiết tái dùng map theo `productCode` từ `byProduct` (không query lại). Số đơn/user khử trùng đơn chứa nhiều item bằng `$setUnion` tập order id.
- **Tab "Tài chính"**: xem §4.2.
- **Export CSV** (client-side, có BOM UTF-8) theo tab sản phẩm/người dùng đang xem; tìm kiếm lọc cả 2 tab (tab Tài chính không có export CSV riêng).

### 4.2 Tab "Tài chính" (trong modal "Xem thống kê")

Tab thứ 3 trong `ProductStatisticsModal`, cùng filter/khoảng ngày với 2 tab trên. Dữ liệu lấy từ field `financial` trong response `getProductStatistics` (tính Ở MỨC ĐƠN, không unwind item, nên không bị nhân đôi khi đơn nhiều sản phẩm).

Chỉ số:
- **Tổng item**: tổng số line item khớp filter (field `totals.lineCount` trong aggregation, KHÁC `totalQuantity` là tổng số lượng sản phẩm).
- **Tổng doanh thu** (`revenue`): Σ `order.total` của đơn đã thu tiền (`isPaid=true`, khác `Pending`) — **kể cả đơn Cancel/Refund**. Chưa trừ `order.welcomeDiscount` (ưu đãi chào mừng $1/đơn, xem `Billing.md` 4.1b) nên doanh thu thực thu thấp hơn tối đa $20 mỗi tài khoản tự đăng ký.
- **Tổng tiền refund** (`refundAmount`): Σ `order.refundAmount` — số tiền đã thực sự hoàn. Trừ vào Net profit.
- **Tổng tiền cancel** (`cancelAmount`): Σ `order.total` của đơn `Canceled` — **chỉ tham khảo, KHÔNG trừ Net profit** (công ty không hoàn tiền khi cancel mà không chọn hoàn — quy ước dùng chung Dashboard).
- **Tổng cost** (`cost`): = `totalBaseCost` đã tính ở `baseAggPipeline` (tái dùng, không facet riêng).
- **Net profit** (`netProfit`) = `revenue − refundAmount − cost` (KHÔNG trừ `cancelAmount`). Kèm **Margin %** = `netProfit / revenue × 100`. Số âm hiện màu đỏ (`text-destructive`).
- **Cost ratio** (`costRatioPercent`) = `cost / revenue × 100`.
- **Đơn thiếu basecost** (`missingBaseCostCount` + breakdown `missingBaseCostByStatus`): đơn ở `IN_PRODUCTION_ONWARD_STATUSES` nhưng `baseCost` vẫn `null` — **độc lập với status chip đang chọn** (tiêu chí xác định "thiếu", không phải filter hiển thị). Bấm vào số → đóng modal, trang Orders tự bật query param `missingBaseCost=true` (filter trên `getOrders`, cùng tiêu chí) và hiện chip "Basecost: Thiếu" để xoá.
- **Cost theo Provider/Factory** (`costByProvider`): bảng so sánh tổng `baseCost` + số đơn giữa các provider (chỉ đơn có `baseCost > 0`), sắp giảm dần theo cost.

Toàn bộ pipeline nằm trong `OrderService.getProductStatistics` (`financialAggPipeline`, `missingBaseCostAggPipeline`); type response ở `FinancialStatsZod` (`packages/shared/dtos/order.dto.ts`).

---

## 5. Tabs trạng thái đơn hàng

Hiển thị số lượng đơn theo từng trạng thái:

| Tab | Mô tả |
|-----|-------|
| All orders | Tất cả đơn |
| Pending | Chờ xử lý |
| Processing | Đang xử lý |
| In production | Đang sản xuất |
| ShipOut* | Đã gửi hàng (chỉ dev) |
| ShipmentReceived* | Đã nhận hàng (chỉ dev) |
| Manifest* | Manifest (chỉ dev) |
| USArrival* | Đến Mỹ (chỉ dev) |
| CarrierReceived* | Carrier nhận (chỉ dev) |
| In Transit | Đang vận chuyển |
| Delivered | Đã giao |
| Tracking Hold | Tracking tạm giữ |
| Completed | Hoàn thành |
| Canceled | Đã hủy |
| Refunded | Đã hoàn tiền |
| Archived | Đã lưu trữ |

> (*) Chỉ hiển thị ở môi trường dev (`!import.meta.env.VITE_PROD`)
>
> **Đã ẩn** 3 tab: **On hold, Tracking missing, Out For Delivery**.
>
> Fix scroll: compat `Tabs` (`TabsList`) thêm `overflow-y-hidden scrollbar-none` — trước đó `overflow-x-auto` khiến `overflow-y` bị tính thành `auto` (quirk CSS) + phần `-mb-px`/`border-b` lố 1px → sinh scrollbar dọc thừa.

---

## 6. OrderTable — Bảng đơn hàng

### 6.1 Columns

Cell render qua thư viện dùng chung `ordersTable/cells.tsx` (xem `Architecture/Design_System.md` § Row anatomy) — 4 bảng orders cùng một diện mạo.

Bố cục "danh sách đơn" kiểu apple.com (R8d, 18/11/2026): hàng thoáng, **không kẻ dọc** (bảng không `bordered`), header cột chỉ là nhãn nhỏ; seller thấy 4 cột + menu.

| Cột | Nội dung |
|-----|----------|
| Order | Width 420. **Ảnh lớn 72px** bo 14px dẫn đầu = mockup đầu tiên của đơn (fallback ảnh sản phẩm, không có thì ô "No image"); click ảnh/tên mở drawer. Tên sản phẩm 15px đậm (truncate max-w-[320px] + Tooltip), "+N more" chữ xám, variant 13px, **chip mono click-to-copy** external ID (fallback order code), badge Test/API, dòng xám **"Ship to {tên người nhận} · {shippingType}"**; provider order ID/status/sync-date (meta mono), seller/system note dòng nghiêng khi có |
| Mockup / Design | **Chỉ Admin/SuperAdmin** (`hidden` với role khác — seller xem ảnh design trong drawer chi tiết). Mockup 1 ảnh + Design tới 2 ảnh 56px (ImagePeek), chip F/B/L/R/C/MU + badge đẩy theo `order.pushSummary`; hàng mở rộng xem trạng thái đẩy từng item — chi tiết ở `OrderReview.md` |
| Status | `StatusLine` (`cells.tsx`): **chấm màu + tên trạng thái** 14px (không còn dải chấm tiến trình). Màu chấm theo giai đoạn `orderProgress`: xám Pending/Processing… · xanh trời Production · chàm · cam Shipped · xanh In transit · xanh lá Delivered; chưa trả tiền = chấm cam + dòng "Unpaid"; terminal (Canceled/Refunded/Returned/ArtworkError…) = chấm đỏ. Dưới đó: logo hãng (USPS/GOFO theo `tracking.carrierCode`) + chip tracking `…last8` + ↗ mở 17track. Badge soát đơn (`reviewStatus`) bên dưới khi có |
| Updated | Thời gian tương đối "2d ago" / "↺ 4h ago" (tooltip ngày đầy đủ), người tạo (role-gated); sortable theo `updatedAt` |
| Total | `$1,234.00` 15px đậm + "3 items · 5 qty", căn phải, fixed right |
| (Actions) | Dropdown menu thao tác (mục "Seller note"/"System note" theo role) |

Cột Recipient riêng đã bỏ (gộp vào dòng "Ship to" của ô Order). `ProgressTrack` vẫn còn trong `cells.tsx` nhưng bảng Orders không dùng nữa.

**Đơn chưa thanh toán (unpaid) được làm nổi bật:** vạch trái cam `#FF9F0A` 3px (inset shadow) + nền cam rất nhạt khi hover (`rowClassName` theo `record.isPaid`), tag "UNPAID" viên cam. Nút **Make payment** trên thanh bulk-action là primary đặc (xanh, chữ trắng).

### 6.2 Bulk Actions (thanh action dưới cùng)

Thanh bulk action (bảng AllOrders `index.tsx`) là floating pill **căn giữa** (`fixed bottom-5 left-1/2 -translate-x-1/2`, `max-w-fit`), `rounded-2xl`, nền `surface-raised/95` + backdrop-blur + viền `primary-500/25` + `shadow-pop`. Bố cục **redesign** (khác look plain-text cũ):
- **Count cluster** (trái): thanh là viên thuốc tối nổi (`bg-[#1D1D1F]/90` kính mờ, chữ trắng); số đếm trong chấm tròn xanh, nhãn "selected" + **tổng tiền** các đơn chọn (`$total`, trắng 60%). Nút **Deselect** là icon `X` bo tròn — **chỉ Admin thấy**.
- Vạch ngăn dọc, rồi cụm action **icon + label**: Cancel (icon `Ban`, `danger`) · Duplicate (icon `CopyPlus`, **chỉ Admin**) · Make payment (icon `CreditCard`, primary) · Labels (icon `DownloadCloud`, **chỉ Admin**) · Merge Labels · **Nexus** (icon `Factory`, **chỉ SuperAdmin**, menu Đẩy lên Nexus / Thanh toán Nexus / Cập nhật trạng thái Nexus / Hủy đơn trên Nexus — xem `NexusIntegration.md`) · Soát đơn · More actions (icon-only `EllipsisVertical` mở Dropdown, **chỉ Admin**).
- **Nút Edit Order (Match Product) đã ẩn hoàn toàn cho mọi role.** Cụm action ẩn với Accountant/Shipment/Logistics (giữ nguyên).

Các bảng khác (Stock/Dropship/Manager/Tracking/Issues) vẫn dùng pattern floating bar cũ (`fixed bottom-4`, `md:max-w-[900px]`).

> ⚠️ Bar được render qua `createPortal(..., document.body)` (bảng AllOrders `index.tsx`). Lý do: wrapper page-transition của MainLayout (framer-motion) để lại `transform: scale(1)` + `filter: blur(0px)` ở trạng thái nghỉ → tạo containing block khiến `position: fixed` bám theo wrapper thay vì viewport, làm bar cuộn mất. Portal ra `body` để bar luôn cố định đáy màn hình khi có đơn được chọn (`z-40`).

| Action | Role yêu cầu | Mô tả |
|--------|--------------|-------|
| Make Payment | Seller/SellerManager/Admin | Thanh toán hàng loạt — dẫn tới trang `/orders/make-payment`: summary dạng receipt (số đơn, tổng tiền, balance hiện tại → balance sau khi trả), panel **"Orders not ready for payment"** chỉ hiện khi có đơn lỗi; nút Pay now mở AlertDialog xác nhận (kèm guard chống double-submit) trước khi gọi API. Panel lỗi dùng component `MakePaymentTable` (dùng chung cho make-payment all/stock/dropship) — **redesign dạng danh sách card cảnh báo** (thay table cũ): mỗi đơn lỗi = card viền, **vạch trái amber**, order id mono đậm, meta customer/store (icon `User`/`Store`), và **pill lý do amber** (icon `AlertTriangle`); rỗng → "No orders", có `Spin` khi loading |
| Download labels | **Chỉ Admin** | Tải label PDF của các đơn được chọn, đóng gói thành 1 file ZIP `labels_<ngày>.zip`, mỗi label đặt tên theo **externalId** (`<externalId>.pdf`; trùng tên thì thêm `_2/_3`). Server-side (`POST /orders/download-labels`, `@Auth([Admin])`): fetch label từ storage (né CORS) → zip bằng `fflate` (store, level 0) → stream `application/zip`; đơn CHƯA có label bị bỏ qua và trả về header `X-Skipped-Orders` để FE toast tóm tắt. FE lưu blob qua `callBlobPost` + `order.downloadLabels(orderIds)` |
| Cancel Orders | All | Hủy đơn (có option hoàn tiền) |
| Archive Orders | All | Lưu trữ đơn |
| Update to InProduction | Admin/Manager/Provider/Logistics | Cập nhật trạng thái sản xuất |
| Duplicate | **Chỉ Admin** (trên bar AllOrders) | Nhân bản đơn hàng |
| Nexus (menu) | **Chỉ SuperAdmin** | Đẩy đơn ship-by-label sang nhà máy Nexus, thanh toán bằng ví Nexus (có hộp xác nhận), cập nhật trạng thái, hủy đơn chưa thanh toán. Chip `Nexus · <trạng thái>` hiện dưới ảnh mockup (cột Mockup/Design, chỉ SuperAdmin); chi tiết ở `NexusIntegration.md` |
| ~~Edit (Match Product)~~ | — | **Đã ẩn khỏi bulk bar cho mọi role** (handler `handleMatchProduct` + route `/orders/match-product` vẫn còn, chỉ gỡ nút) |

### 6.3 Single Order Actions

Trigger menu hàng là `<button aria-label="Row actions">` (focus được bằng keyboard, có focus ring). Cột action hiện cho **Admin/SuperAdmin/Seller/SellerManager** (nút "Soát đơn" bên cạnh chỉ Admin/SuperAdmin); item trong menu tự gate theo role — Seller thấy: Seller note + Sửa design/mockup; "Archived order" chỉ Admin/SuperAdmin/Manager/Logistics. Các action:

- Xem chi tiết (Drawer)
- Cập nhật tracking number + chọn carrier (USPS/GOFO, kèm logo) — shipping label URL không còn bắt buộc (kể cả đơn Normal/SBS)
- Cập nhật seller note / system note
- Thay đổi địa chỉ giao hàng
- Refresh tracking (Admin/Logistics)
- **Sửa design / mockup** (Admin/SuperAdmin + **Seller** (chỉ đơn của chính mình) + **SellerManager** (thêm đơn seller cùng department) — BE check sở hữu; CHỈ hiện khi đơn chưa vào InProduction — set `ARTWORK_EDITABLE_STATUSES`: Created/Imported/NoArtwork/Unmatched/Pending/OnHold/Processing/TrackingMissing/ArtworkError): mở `EditArtworksModal` — mỗi line item liệt kê 7 slot (Front/Back/Left/Right/Collar/Mockup 1/Mockup 2) với thumb ảnh hiện tại (click mở tab mới, tooltip = url gốc) + ô nhập **URL mới**; trống = giữ nguyên, slot chưa có ảnh vẫn nhập được để THÊM. Lưu gọi `PATCH /orders/:orderId/line-items/artworks` (body `UpdateLineItemArtworksDto {lineItemId, <side>Url?...}`, 1 call/line item có thay đổi). BE (`updateLineItemArtworks`): chặn status ngoài danh sách trên, tạo `ImageEntity` mới từ URL (tái dùng `uploadAnyDriveImage`/`uploadTiktokMockupImage` như luồng import — lưu ý ngoài IS_PROD chỉ nhận link Google Drive), gắn id mới vào lineItem (mockup thay đúng index trong `mockupIds`) và **$unset `printReadyImageIds.<side>`** của mặt bị thay (bản resize cũ lỗi thời — cần soát/resize lại). Trạng thái soát của đơn giữ nguyên.

### 6.4 Order Detail Drawer

`pages/orders/allOrders/OrderDetailDrawer.tsx` (dùng chung cho bảng All Orders `ordersTable/index.tsx` và Manager). Mở bằng cách click **ảnh** hoặc **tên sản phẩm** ở cột Order (cả hai là `<button>` có `cursor-pointer`, hover đổi màu `primary-600`).

Drawer bố trí lại hoàn toàn theo design token (khác hẳn look cũ `bg-white`/`text-gray-*`), rộng `min(1000px, 92vw)` trên desktop (`100vw` mobile), body nền `surface-subtle/40`:

- Kiểu R8 (apple.com): nền drawer `bg-surface-base`, các khối là thẻ trắng bo 18px không viền (`shadow-card`), tiêu đề khối 17px, nhãn field chữ thường 12px.
- **Summary strip**: Status pill · Payment (Paid/Unpaid có icon) · số Items · **Total** (28px đậm, màu chữ chính, canh phải).
- **Products** (`SectionCard` icon Package): mỗi line item = ảnh 88px + tên + provider (chữ phụ) + basePrice (đậm, màu chữ chính) + variant + chip viên Qty/Extra/Expedited + seller note; cụm artwork **Front/Back/Left/Right/Mockup** dạng tile 60px (`ArtworkTile`, ô trống = viền đứt "—"). Front/Back giữ replace CDN `.abc.com→.iamzic.com`. Cuối card là bảng **Totals**: Sub-total + Total luôn hiện; Label/Shipping/Extra Item/Expedited Fee **chỉ hiện khi có giá trị (> 0)**, phí = 0 tự ẩn.
- **Order Information · Shipping Info · History**: xếp **3 cột cạnh nhau** (`lg:grid-cols-3`, giảm scroll) thay vì stack dọc.
  - *Order Information*: grid field 2 cột compact (`Field`: label micro uppercase trên, value dưới) — Status, Paid, Shipping Type/Method, Seller Note.
  - *Shipping Info*: link tải label (icon Download, truncate) + **1 block địa chỉ gộp** (tên người nhận đậm, dòng địa chỉ + `City, Region Zip` + Country) thay cho từng dòng rời.
  - *History*: `Timeline` từ `logs`, cuộn trong (`max-h-[320px]`). **Log `hidden: true` (chi tiết design PushDesign/ResizeDesign/Review soát đơn, chi tiết refund, Provider Order ID, Seller/System Note, note nội bộ) chỉ SuperAdmin thấy** — BE (`getOrderDetail` + `getOrders`) lọc bỏ hẳn các dòng này với mọi role khác (kể cả Admin); seller chỉ thấy các log đổi status thường.

**Barcode đã ẩn** — bỏ hẳn khối `react-barcode` + nút print (chỉ còn ở stock/dropship drawer).

---

## 7. Các nút hành động chính

| Nút | Vị trí | Role | Mô tả |
|-----|--------|------|-------|
| Copy đơn vật lý | Filter bar (cạnh Export order) | **SuperAdmin** | Copy mọi đơn khớp bộ lọc (mọi trang) vào clipboard, 10 cột cách Tab (xem §2.4, sau Cách 4) |
| Export order | Filter bar (cạnh Search) | **Admin** (mục con "By Design Tracking" chỉ SuperAdmin) | Dropdown: By Order Selected / By Time Selected / By Skin Card (Admin/SuperAdmin) + By Design Tracking (chỉ SuperAdmin, xem §2.4 Cách 4) |
| Create order | Actions của PageShell (góc phải tiêu đề) | Seller/SellerManager/Admin/SuperAdmin | Nút pill xanh (icon `PlusCircle`) → trang tạo/import đơn `/orders/import` |
| Import Trackings | Header (actions) | Admin/Manager/Logistics | Chuyển đến trang import tracking numbers |

---

## 8. Components phụ trợ

### BulkOrderId
- Modal nhập nhiều External ID/tracking (TextArea, mỗi dòng 1 mã) → param `externalIds`/`trackingNumberIn`.
- **Trang AllOrders KHÔNG còn dùng modal này** (đã chuyển sang paste trực tiếp vào ô input). Component vẫn dùng ở stock/dropship/manager orders.

### ProductSearchDynamic
- Select dropdown với tìm kiếm động
- Debounce 500ms, gọi API tìm sản phẩm
- Hiển thị ảnh thumbnail + tên + variant trong options
- Cập nhật URL param `productId`

### StoreSearchDynamic (commented out)
- Tương tự ProductSearchDynamic nhưng cho Store
- Hiện đang bị comment out trong code

---

## 9. API Endpoints sử dụng

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| GET | `orders` | Lấy danh sách đơn hàng (có pagination & filter, gồm quick-filter `missingBaseCost`, `designIncomplete7d`) |
| GET | `orders/statistic` | Lấy thống kê đơn hàng |
| GET | `orders/statistic-by-product` | Thống kê theo sản phẩm + theo user (Admin/SuperAdmin) — modal "Xem thống kê" |
| POST | `orders/sync-orbit-base-cost` | Trigger thủ công đồng bộ baseCost từ orbit funds (Admin/SuperAdmin) — nút "Sync base cost", cùng logic cron `ORBIT-BASE-COST-SYNC` |
| GET | `providers` | Lấy danh sách nhà cung cấp |
| GET | `users` | Lấy danh sách users (Admin only) |
| POST | `exports/orders` | Gửi yêu cầu export đơn theo thời gian |
| POST | `orders/refetch-tracking` | Refresh tracking toàn bộ |

---

## 10. Phân quyền (Role-based)

| Tính năng | Roles được phép |
|-----------|----------------|
| Xem trang | Theo permissionMap config |
| Create order (import) | Seller, SellerManager, Admin |
| Import "hộ" cho user khác + chọn ngày | SuperAdmin only |
| Export order | Admin |
| Xem thống kê sản phẩm (modal, gồm tab Tài chính) | Admin, SuperAdmin |
| Sync base cost (nút trigger orbit funds) | Admin, SuperAdmin |
| Sync tracking (nút trigger refetch-trackings) | Admin, SuperAdmin |
| Quick-filter "Thiếu basecost" (param `missingBaseCost`) | Admin, SuperAdmin |
| Quick-filter "Chưa đầy đủ design (7 ngày)" (param `designIncomplete7d`) | Admin, SuperAdmin |
| Cột "Factory Price" khi export | Admin, SuperAdmin (role khác không thấy `baseCost` nên ra 0) |
| Import Trackings | Admin, Manager, Logistics |
| Lọc Provider | Tất cả trừ Provider |
| Lọc Country | Tất cả trừ Provider |
| Xem user list | Admin, SuperAdmin, SellerManager (dev) |
| Scan mode | Shipment (tự động bật `scan=true`) |
| Xem danh sách + chi tiết đơn | **Product Manager** cũng xem được (mới thêm) — nếu được SuperAdmin gán `managedProductIds` thì chỉ thấy đơn chứa sản phẩm trong phạm vi (của MỌI seller); mở trực tiếp đơn ngoài phạm vi qua ID bị 403. Chi tiết: `Architecture/Auth_System.md` §3.2b |

---

## 11. State Management

Trang sử dụng **local state + URL params** (không dùng Zustand store riêng):

- **URL params**: Toàn bộ filter state (search, status, page, limit, sort, from/to, etc.)
- **Local state**: orders, total, loading, stores, providers, departments, users, orderStatistic, exportOrders, customDays, statsOpen (modal thống kê sản phẩm)
- **Global store**: `useAuthStore` (profile, role info)

**Ưu điểm**: Shareable URLs, browser back/forward hoạt động đúng, không mất filter khi refresh.

---

## 12. Import đơn theo SKU public + trục tách khỏi variant

**File:** `pages/orders/importOrder/` (`index.tsx`, `PreviewOrders.tsx`).

- **Giao diện (R9 kiểu apple.com, 18/11/2026):** link quay lại «‹ All orders» + tiêu đề lớn «Import Orders» 40px + mô tả 17px; bên phải là 3 bước dạng hàng gọn (Chọn cách nhập → Kiểm tra & sửa → Import) — bước 1 sáng khi chưa có data, bước 1–2 sáng khi đã nạp data. Các khối là ô trắng bo 22px không viền (`shadow-card`), số thứ tự cách nhập là chấm tròn xanh. Khi **chưa có data**: thẻ «1. Tải file CSV» (`Upload.Dragger` kéo-thả); thẻ «2. Dán trực tiếp» (mở modal paste) và thẻ «3. Dán đơn Nexus» (dán dòng theo mã phôi Nexus → tạo đơn ship by label trong tài khoản đang đăng nhập, chi tiết ở `NexusIntegration.md`) **chỉ SuperAdmin thấy** (3 thẻ cạnh nhau) — seller/staff khác chỉ có upload CSV; dưới là panel «File mẫu & hướng dẫn» (nút Tải template CSV `onDownloadTemplate`, tooltip thứ tự cột; không còn nút xem mẫu online). Khi **đã có data** (`productList.length>0`): summary bar (số dòng, nguồn qua state `importSource: 'file'|'paste'`, nút Đổi file / Dán lại (chỉ SuperAdmin) / Template / Clear All) + bảng `PreviewOrders`. Toàn bộ dùng token surface/ink, dark-mode aware.
- **Modal Paste (redesign):** custom `title` (icon tròn xanh + tiêu đề «Dán đơn hàng» 21px) + `footer` riêng (đếm dòng phát hiện, nút Import disabled khi rỗng, hiện số đơn). Body 2 cột: panel «editor» nền tối `#1D1D1F` (tên `orders.tsv` + badge đếm dòng; không dùng chấm đèn kiểu cửa sổ macOS) chứa `<textarea>` mono, và panel phải liệt kê **thứ tự 23 cột** (`PASTE_COLUMN_HEADERS`) + tip. `pasteRowCount` = số dòng non-empty của `pasteText`.
- **`PreviewOrders.tsx` (redesign — vẫn là bảng, khớp cột Excel):** giữ dạng **bảng** (dễ đối chiếu với file seller paste) nhưng khác bản cũ:
  - Toolbar: «Xem trước & kiểm tra» + **pill trạng thái** (xanh «Sẵn sàng» / đỏ «N dòng lỗi») + nút **Import N dòng** (thay nút Submit cũ; disabled khi còn lỗi/rỗng) + **4 stat card** (Orders/Items/Quantity/Invalid) + **filter chip** «Tất cả»/«Chỉ lỗi».
  - **Thứ tự cột (đặt SKU + giá lên đầu, không còn khớp thứ tự file paste):** `Order ID` (ghim trái) → **SKU** → Print Side → Type Print → Ship By → Qty → First/Last name → Country/Region → Address 1/2 → City/Zip → Front/Back/Left/Right artwork → Mockup 1/2 → Shipping label → Tracking → Seller Note → **Total** (ghim phải). Bảng cuộn ngang (`scroll.x=4700`).
  - **Cột SKU nổi bật:** mã SKU (mono) + dòng dưới **giá base** (đậm, màu chữ chính) + các **chip size/màu** (`variant.options`).
  - **Cột modifier có cộng giá:** helper `modCol` render nhãn (Print Side / Type Print / Ship By) + **chip delta** (`DeltaTag`, `+$x` gold nếu tăng, xanh nếu giảm). Delta lấy từ `priceInfo(r)`: match `r.printSide/printType/shippingMethod` với `variant.modifiers` (BE `getProductVariantsByCodes` nay trả kèm `modifiers` = `product.modifiers` đã merge override theo user — xem `Pricing.md` §6).
  - **Cột Total ghim phải** (`fixed:'right'`): `(base + printSideDelta + printTypeDelta + shipFee) × qty` (đậm màu chữ chính, tooltip `$unit × qty`). Đây là **giá tạm tính** phía client; server vẫn là nguồn chuẩn (ship-by-seller/expedited tính ở `processLineItems` có thể lệch).
  - **Cột Order ID ghim trái** (`fixed: 'left'` — CHỈ 1 cột đầu tiên nên sticky `left:0` ổn định; nhiều cột fixed sẽ lệch do compat Table không set `table-layout: fixed`). Trong cột này: chấm trạng thái xanh/đỏ + STT + **icon copy (bên trái)** + Order ID, và **danh sách lỗi của dòng hiển thị ngay bên dưới** (đỏ, có icon) — gộp lỗi chung cột thay vì cột «Lỗi» riêng.
  - **Cách hiển thị lỗi mới:** thay vì chữ đỏ rải rác dưới TỪNG ô như cũ → (1) lỗi gom **dưới Order ID** (cột ghim trái, luôn thấy khi cuộn); (2) **tô nền dòng đỏ** (`rowClassName`); (3) **highlight ô sai** (`ValueCell`/`UrlCell` bọc field đỏ + tooltip qua `fieldErr(record, ...paths)`), các ô đúng hiển thị sạch.
  - **Giới hạn bề rộng cột ≤ ~300px (≤350):** mọi cột dựng qua helper `textCol(title, field, width, opts)` / `urlCol(title, field, width, thumbFn)`; `ValueCell`/`UrlCell` nhận `width` → nội dung dài bị **cắt 1 dòng (`truncate` + `…`)**, **hover hiện tooltip full** (Radix `asChild` nên truncate trong flex hoạt động). Cột SKU: dòng phụ giá·options cũng truncate + tooltip.
  - Lỗi gom qua **`getIssues(record)`** (`ExcelImportOrderZod.safeParse` + «Variant không tồn tại» khi `resolveVariant` = code|sku không khớp); bộ đếm Invalid & gate Submit dùng CHUNG hàm này (trước đây `countOrdersError` chỉ so `code`). Ô SKU kèm giá + options resolve từ variant; artwork thumbnail qua `gimagecdn` (`artworkThumb`), mockup qua `safeUrl`. Bấm Import → `POST /orders/import` trả JSON (xem mục «Kết quả import» bên dưới), không còn tải file CSV kết quả. Giá modifier/Total tính qua `priceInfo(r)` từ `variant.modifiers` (fields `PriceModifier`/`ShippingModifier`).

Do variant chỉ còn Color × Size (xem `Catalogs.md` §6.0), form import đơn cập nhật:

- **Cột nhận diện variant:** `SKU` (SKU public `TEE01-BLACK-S`) — ưu tiên; SKU cũ (`variant.legacySku`, vd `HS-WS01-BLK-S`) vẫn khớp trong thời gian chuyển tiếp (`getProductVariantsByCodes`, `order.service.formatOrders`, trang import). Cột `Variant ID` (code) vẫn giữ để backward-compat.
- **Cột riêng cho trục tách khỏi variant:** `Print Side`, `Type Print`, `Ship By` (= `ProductShippingMethod`). Không nhân vào variant.
- **Print area đã GỘP vào Print Side (08/2026):** bỏ cột `Print area` khỏi template. Print Side nay theo **hệ số mặt** (`no print`/`1 side`/`2 side`/`3 side`). Số mặt suy tự động qua `isTwoSidePrint(printArea?, printSide?)` trong `order.dto.ts` — `2 side`/`3 side`/`…` (regex `\b[2-9]\s*side`) hoặc `both` ⇒ 2 mặt; superRefine dùng `isTwoSide` cho yêu cầu Front+Back + mockup; `.transform` set lại `printArea`. Vẫn tôn trọng `Print area` nếu file cũ còn gửi.
- **Match variant:** FE validate qua `POST /v1/product-variants/bulk` (nhận `codes` + `skus`, match `$or code|sku`). Backend `order.service.formatOrders`/`formatSingleOrder` resolve variant theo **sku (ưu tiên) → code**.
- **Line item snapshot** (`order-item.entity`, set ở `matchProduct`/`processLineItems`): thêm `printSide`/`printType`/`shippingMethod` + `printSideDelta`/`printTypeDelta`; `variantSku` = SKU public (hiển thị), `providerSku` = factory SKU (ẩn, gửi provider fulfill). Giá = `basePrice + printSideDelta + printTypeDelta`, ship theo `shippingMethod`.
- **Soát đơn (proofing):** field `reviewStatus` (tách khỏi `OrderStatus`) + luồng soát design/mockup từng item — chi tiết ở `OrderReview.md`. Lưu ý BE `validateProviderSendable` nay **chặn đẩy provider** nếu `reviewStatus ∈ {ManualFix, WaitingDesign}`.
- **Chuẩn hoá printSide khi import (BE):** `order.service.normalizePrintSide` chuyển giá trị cột `Print Side` về enum theo số mặt trước khi tạo line item — **case-insensitive** (`2 Side`/`3 SIDE` → `2 side`/`3 side`) + alias legacy (`Front`/`Back` → `1 side`, `Blank`/`None` → `no print`). Trống → `undefined` (không set). Không map được → `undefined` (bỏ qua thay vì để Mongoose enum reject). Fix lỗi import `2 Side is not a valid enum value for path printSide` sau khi enum đổi sang chữ thường.
- **Validation:** `ExcelImportOrderZod` yêu cầu có `SKU` hoặc `Variant ID`; `variantId` đã thành optional.
- **Validation số design vs Print Side (10/2026):** `ExcelImportOrderZod.superRefine` chặn khi số slot artwork có giá trị (Front/Back/Left/Right/Collar — đếm ngang nhau) **vượt** số mặt suy từ `countPrintSides(printSide)` (`no print`→0, `1 side`→1, `2 side`→2, `3 side`→3, `both`→2) — ví dụ điền Front+Back nhưng Print Side = `1 side` → lỗi ở field `printSide`. Chiều ngược lại (design ít hơn số mặt, ví dụ 1 design với `2 side`) KHÔNG lỗi. Print Side trống hoặc không parse được số mặt → bỏ qua check này (không false positive). Áp dụng chung cho cả Import file và Paste Orders vì cả 2 luồng dùng chung schema này.

Shared: `ExcelImportOrder` (+ `sku`/`printSide`/`printType`/`fulfillShipping`), `ORDER_IMPORT_HEADERS` (+ `SKU`/`Print Side`/`Type Print`/`Ship By`; header nội bộ gửi API), `ORDER_IMPORT_COLUMNS` / `ORDER_IMPORT_COLUMN_HEADERS` / `resolveOrderImportHeader` (cột seller thấy + nhận tên cũ).

- **Match tên modifier không phân biệt hoa/thường (09/2026):** `Print Side`/`Type Print`/`Ship By` được BE khớp qua `findModifierByName` (lowercase + gộp khoảng trắng) trong `processLineItems` — paste `1 Side`/`dtf`/`customer label` vẫn ăn đúng delta/phí; giá trị lưu vào lineItem được chuẩn hoá về đúng name trên `product.modifiers`. FE preview (`PreviewOrders.priceInfo`, hàm `sameModName`) match cùng luật nên chip delta + cột Total khớp BE. Lưu ý còn lại: **sai hẳn tên** hoặc để trống → delta = 0, không báo lỗi nhưng sai giá.
- **Quy tắc Fulfillment theo label (12/2026):** giá trị là `Customer Label` (có label của khách) hoặc `Factory Label` (không có label, xưởng mua label); tên cũ `Ship By Label` / `Ship By Seller` vẫn nhận và tự đổi. `ExcelImportOrderZod` chặn dòng ghi sai: có `Label URL` mà ghi Factory Label, không có label mà ghi Customer Label, hoặc giá trị lạ. Để trống → `formatSingleOrder` tự điền theo label (`shippingMethodForLabel`). Product có `modifiers.shippingMethod` mà không có loại đó → `processLineItems` báo lỗi «Product … does not support …».
- **Cột file / ô dán (đổi 12/2026):** tên + thứ tự cột seller thấy lấy từ `ORDER_IMPORT_COLUMNS` (`packages/shared/constants/order.ts`, 25 cột): `Order Number, Product SKU, Qty, Print Sides, Print Method, Fulfillment, Design Front/Back/Left/Right, Mockup 1, Mockup 2, Recipient First Name, Recipient Last Name, Street 1, Street 2, City, State, Postal Code, Country Code, Email, Phone, Label URL, Tracking Code, Notes`. Ô dán (chỉ SuperAdmin) đọc **theo vị trí** đúng thứ tự này. Upload CSV đọc **theo tên cột** qua `resolveOrderImportHeader`: nhận tên mới **và** tên cũ của `ORDER_IMPORT_HEADERS` (`Order ID`, `SKU`, `Print Side`, `Ship By`, `Store name`, `Platform`…), không phân biệt hoa thường/khoảng trắng. Web đổi về field `ExcelImportOrder` rồi gửi API bằng header nội bộ `ORDER_IMPORT_HEADERS` (`reverseRenameOrder`) — API không đổi. Bảng preview dùng cùng tên cột mới; cột Fulfillment hiển thị `fulfillShipping` (không cộng phí ship vào Total — phí Factory Label tính theo đơn khi tạo).
- **Kết quả import (12/2026):** `OrderService.importOrders` trả `ImportOrderResult[]` (`{ externalId, success, orderCode?, errors[] }`, gom theo Order ID, đơn lỗi xếp trước) trong `{ success, data }` — không còn trả file CSV. Lỗi format từng dòng ghi ở `row.result`; lỗi tạo đơn đẩy vào `errors`. Đơn đã tạo nhưng có dòng lỗi (dòng đó bị bỏ) vẫn `success: false` kèm `orderCode`. Câu lỗi zod không còn tên field nội bộ: lỗi tự viết (custom) chỉ hiện câu lỗi, lỗi mặc định thêm tên cột seller thấy (`ORDER_IMPORT_COLUMNS`). Web (`PreviewOrders`) mở modal «Import results»: 2 chip đếm, danh sách đơn lỗi màu đỏ ở trên (Order ID + từng lỗi, dịch qua `translateApiError`), đơn thành công màu xanh ở dưới (Order ID → mã đơn); đóng modal → về All Orders. Không còn chặn import theo giờ ở local (đã bỏ `checkOrderBlocking`).
- **Nút Download CSV template:** `onDownloadTemplate` dựng `hasaprint-order-template.csv` với header `ORDER_IMPORT_COLUMN_HEADERS` (25 cột theo thứ tự trên) + 2 dòng mẫu cùng `Order Number` (SKU public, Print Sides `1 side`/`2 side`, Fulfillment `Factory Label`; link ảnh là link giả `https://your-image-link.com/...` để seller thay). Không còn link xem mẫu online. Bộ file mẫu + hướng dẫn: `documents/datas/order-import-samples/`.
- **Bộ file mẫu + hướng dẫn đầy đủ:** `documents/datas/order-import-samples/` — `HUONG-DAN-IMPORT-ORDER.md` (bảng cột, Normal vs Label shipping, multi line-item, thứ tự cột Paste, bảng lỗi thường gặp) + 3 CSV mẫu (Normal / Label / Multi-item) + 1 file paste (TAB, no header). Đã verify pass `ExcelImportOrderZod` với SKU thật.
- **"Nhập hộ" — chỉ SuperAdmin (10/2026):** `importOrder/index.tsx` (KHÔNG phải `PreviewOrders.tsx` — đặt ở đây vì cần ảnh hưởng preview giá ngay từ bước validate variant, trước khi vào bảng preview) hiện panel chọn **user** (Select searchable, `RepositoryRemote.users.getUsers`) + **ngày đặt hàng** (`DatePicker`, không cho chọn ngày tương lai), chỉ render khi `profile.role.name === RoleType.SuperAdmin`, nằm ngay dưới Hero (luôn thấy, cả trước/sau khi có data). Để trống = import như cũ (thuộc về SuperAdmin, ngày hôm nay).
  - **Preview giá đúng theo user được chọn:** đổi `targetUserId` → `useEffect` gọi lại `handleValidateProductVariant` (re-hit `POST /product-variants/bulk` với `targetUserId`) để refresh `variants`/giá hiển thị trong bảng `PreviewOrders` theo đúng price group/custom price của user đích — tránh bug preview vẫn hiện giá của SuperAdmin trong khi đơn thật tạo ra lại đúng giá user đích (lệch giá giữa preview và thực tế).
    - BE `product-variant.controller.getProductVariantsByCodes`: nếu `GetProductVariantsByCodesDto.targetUserId` có giá trị, chặn 400 nếu caller không phải SuperAdmin (`isSuperAdmin(user)`); nếu hợp lệ thì dùng `targetUserId` (thay vì `user._id`) làm `userId` truyền vào `productVariantService.getProductVariantsByCodes` để `pricingService.resolvePrices`/`resolveModifiers` resolve đúng theo user đích.
  - `targetUserId`/`orderDate` được forward xuống `PreviewOrders` qua props (không tự fetch/own state nữa) và gửi lên `POST /orders/import` qua `ImportOrdersZod.targetUserId`/`orderDate` khi bấm Import.
  - **BE (`OrderService.importOrders`):** chặn 400 nếu `targetUserId`/`orderDate` được gửi mà caller không phải SuperAdmin (`isSuperAdmin(user)`). Nếu có `targetUserId`, fetch user đích (kèm populate `role`) và dùng user đó (không phải SuperAdmin) làm context xuyên suốt `formatOrders`/`createOrder` — nghĩa là **toàn bộ** phụ thuộc vào user (match store theo `storeName`, catalog `visibleProductIds` nếu là Seller, resolve giá/modifier override, `referrerId`, và quan trọng nhất là **mã đơn `generateOrderCode` theo `userCode` của user đích** thay vì của SuperAdmin) đều tính đúng như chính user đó tự import.
  - Sau khi tạo đơn, nếu có `orderDate`: patch `createdAt` (và `logs.0.date`) bằng `orderRepository.findOneByIdAndUpdate(..., { timestamps: { createdAt: false } })`.
    - **Bug thật đã gặp (10/2026) — PHẢI nhớ khi còn đụng tới field timestamp:** Mongoose's `timestamps` schema plugin (bật qua `@DatabaseEntity`) hook vào MỌI `findOneAndUpdate`/`updateOne`/`updateMany` (không chỉ `save()`), và nếu không phải upsert thì **tự xoá `$set.createdAt` của caller rồi im lặng bỏ qua** (xem `applyTimestampsToUpdate` trong `mongoose/lib/helpers/update/`) — query vẫn trả về "thành công" nhưng field không hề đổi. Phải truyền option `timestamps: { createdAt: false }` (option riêng cho query đó, KHÔNG phải tắt timestamps cả schema) để plugin bỏ qua đúng field này. Option này đã thêm vào `IDatabaseFindOneOptions` (`packages/core/interfaces/IDatabaseRepository.ts`) và forward trong `DatabaseRepositoryAbstract.findOneAndUpdate` (`packages/core/abstracts/database-repository.abstract.ts`) — bất kỳ chỗ nào khác trong repo cần ghi tay `createdAt`/`updatedAt` qua update (không phải insert) đều phải dùng option này, nếu không sẽ bị lỗi tương tự (im lặng không set được).
  - Lưu ý: `createdAt` là field dùng để sort danh sách đơn + mọi thống kê theo ngày (`getStatistics`, `getTotalPaidOrdersByDay`, dashboard...) — đổi ngày ở đây ảnh hưởng trực tiếp các báo cáo đó, đúng như mục đích "coi như lên đơn vào ngày đó". **Cũng chính vì vậy** trang Orders mặc định filter `createdAt` theo **tháng hiện tại** (`allOrders/index.tsx` default `from/to = startOf('month')/endOf('month')`, áp cả khi search theo mã đơn/tracking — search KHÔNG bypass filter ngày) — chọn `orderDate` ở tháng khác tháng hiện tại thì đơn sẽ không hiện trong list mặc định, phải đổi lại khoảng ngày (PeriodRangeBar) mới thấy.
