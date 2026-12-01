# Dashboard (Overview) — Function Description

> **File:** `apps/web/src/pages/home/index.tsx`
> **Route:** `/dashboard` (`PATHS.HOME`)

---

## 1. Overview

Trang **Overview** là dashboard mặc định sau khi đăng nhập. Tổng hợp hoạt động fulfillment và hiệu suất đơn hàng theo khoảng thời gian chọn ở đầu trang. Dùng `PageShell` v2 (title + description + slot `filters`) và bố cục **lưới tile (bento) kiểu apple.com** (tile `rounded-[22px] bg-surface-raised shadow-card`) — làm lại ở R7 của `upgrate/hasaprint-redesign-plan.md`.

Header cá nhân hóa: title là lời chào theo giờ (`Good morning/afternoon/evening, {tên}.` — tên riêng lấy từ token cuối của `profile.fullName`, chữ thường không gradient); description: "Your studio at a glance — orders, revenue, and what's moving right now."

> Có một dashboard riêng cho manager tại `/dashboard-manager` (`pages/home/manager.tsx`) — xem mục 6. Trang Overview này **không** có các chart chuyên sâu của manager (Total Paid by Time, Order by Provider, Top Selling Pie, Order Stats Range, Order Status Summary).

---

## 2. Bộ lọc thời gian — `PeriodRangeBar`

> **File:** `apps/web/src/components/home/PeriodRangeBar.tsx`

Thanh chọn kỳ nằm full-width dưới tiêu đề (slot `filters` của PageShell), thay cho RangePicker cũ:
- Preset dạng **segmented control kiểu iOS** (track xám bo tròn, preset active là viên trắng có bóng): Today · Yesterday · This week · Last week · This month · Last month · This year · Last year. Luôn 1 hàng; màn hẹp thì **cuộn ngang** (không xếp dọc).
- Viên ngày bên phải (`YYYY-MM-DD – YYYY-MM-DD`) + icon `CalendarClock` (mobile: xuống dòng dưới preset). Bấm vào mở `Calendar` 2 tháng (`mode="range"`, `showOutsideDays={false}`) để chọn range tùy ý; khi đang custom (không trùng preset nào), viên ngày chuyển nền xanh chữ trắng.
- Dùng chung ở Overview, All Orders, Wallet, Payments, Manager Dashboard.
- State lưu ở URL query `from`/`to` qua `useSearchParams`. Tuần bắt đầu **Chủ nhật** (mặc định dayjs).
- Component độc lập, KHÔNG đụng compat `RangePicker` (vẫn dùng ở các trang filter khác).

---

## 3. Nội dung trang

Thứ tự render (chỉ hiển thị chỉ số có dữ liệu thật, số format nghìn qua `Intl.NumberFormat('en-US')`):

1. **Hàng 1** (desktop 5/12 + 7/12):
   - **Tile Balance**: số dư lớn 48–56px từ `profile.balance` (âm → đỏ + câu nhắc nạp tiền), nút viên **Top up** → `PATHS.TOPUPS`, "Total spent" (`profile.totalSpent`) góc dưới phải. Không gọi API riêng (profile đã được `MainLayout` làm mới qua `auth.getMe`).
   - **Lưới 6 tile KPI** (3×2; mobile 2 cột): All Orders · Revenue (`# Dashboard (Overview) — Function Description

> **File:** `apps/web/src/pages/home/index.tsx`
> **Route:** `/dashboard` (`PATHS.HOME`)

---

## 1. Overview

Trang **Overview** là dashboard mặc định sau khi đăng nhập. Tổng hợp hoạt động fulfillment và hiệu suất đơn hàng theo khoảng thời gian chọn ở đầu trang. Dùng `PageShell` v2 (title + description + slot `filters`) và bố cục **lưới tile (bento) kiểu apple.com** (tile `rounded-[22px] bg-surface-raised shadow-card`) — làm lại ở R7 của `upgrate/hasaprint-redesign-plan.md`.

Header cá nhân hóa: title là lời chào theo giờ (`Good morning/afternoon/evening, {tên}.` — tên riêng lấy từ token cuối của `profile.fullName`, chữ thường không gradient); description: "Your studio at a glance — orders, revenue, and what's moving right now."

> Có một dashboard riêng cho manager tại `/dashboard-manager` (`pages/home/manager.tsx`) — xem mục 6. Trang Overview này **không** có các chart chuyên sâu của manager (Total Paid by Time, Order by Provider, Top Selling Pie, Order Stats Range, Order Status Summary).

---

## 2. Bộ lọc thời gian — `PeriodRangeBar`

> **File:** `apps/web/src/components/home/PeriodRangeBar.tsx`

Thanh chọn kỳ nằm full-width dưới tiêu đề (slot `filters` của PageShell), thay cho RangePicker cũ:
- Preset dạng **segmented control kiểu iOS** (track xám bo tròn, preset active là viên trắng có bóng): Today · Yesterday · This week · Last week · This month · Last month · This year · Last year. Luôn 1 hàng; màn hẹp thì **cuộn ngang** (không xếp dọc).
- Viên ngày bên phải (`YYYY-MM-DD – YYYY-MM-DD`) + icon `CalendarClock` (mobile: xuống dòng dưới preset). Bấm vào mở `Calendar` 2 tháng (`mode="range"`, `showOutsideDays={false}`) để chọn range tùy ý; khi đang custom (không trùng preset nào), viên ngày chuyển nền xanh chữ trắng.
- Dùng chung ở Overview, All Orders, Wallet, Payments, Manager Dashboard.
- State lưu ở URL query `from`/`to` qua `useSearchParams`. Tuần bắt đầu **Chủ nhật** (mặc định dayjs).
- Component độc lập, KHÔNG đụng compat `RangePicker` (vẫn dùng ở các trang filter khác).

---

## 3. Nội dung trang

Thứ tự render (chỉ hiển thị chỉ số có dữ liệu thật, số format nghìn qua `Intl.NumberFormat('en-US')`):

) · All Items · Quantity — từ `orderStatistic`; Products (`productStatistic.total`) · Pending Topups (`transactionStatistic.total`). Mỗi tile: icon màu hệ thống Apple, số 28px, nhãn 13px.
2. **Hàng 2** (8/12 + 4/12):
   - **Order Growth:** Area chart (recharts) nét xanh `#0071E3` 2px, nền gradient xanh nhạt, lưới ngang mảnh; **Segmented** Year/Quarter/Month/Week (ghi vào query `type`, giá trị lấy từ URL). Data từ `orderStatisticChart`.
   - **Status Mix (donut):** dựng từ `orderStatistic` theo `STATUS_META` (Pending, Processing, InProduction, InTransit, Delivered, Completed — màu hệ thống Apple), lọc bỏ status = 0; tâm hiện tổng đơn, legend bên dưới kèm số + %. **Không gọi API riêng.**
3. **Top Selling Products** (chỉ Admin/Manager) — tile full width.
4. Empty state (`Inbox`) khi chart không có data.

Phân quyền: donut/hero/order-growth cho mọi role; **Top Selling** chỉ `Admin`/`Manager` (`isManager`).

---

## 4. Data fetching (đã tối ưu)

`index.tsx` gọi đúng 4 API nuôi UI đang hiển thị, không có call thừa:
- `order.getStatisticOrders` → `orderStatistic` (hero + donut)
- `order.getStatisticOrdersChart` → `orderStatisticChart` (Order Growth) — refetch khi `location.search` đổi
- `product.statisticProducts` → `productStatistic` (tile Products)
- `transactions.getStatistics` (status=Pending) → `transactionStatistic` (tile Pending Topups)

Top Selling tự fetch nội bộ (`order.getTopSellingProducts`) và refetch theo prop `query`.

Các chart đã bỏ (Total Paid by Time, Order Count by Provider, Top Selling PieChart, Order Status Range, Order Status by Day) từng tự fetch khi mount → gỡ khỏi trang = **0 call**. Các file component vẫn giữ vì `manager.tsx` còn dùng.

---

## 5. Top Selling Products — có mockup ảnh

> **FE:** `apps/web/src/components/home/top-selling-product/Table.tsx`
> **API:** `order.service.ts#getTopSellingProducts` · **DTO:** `GetTopSellingProductsResZod`

- Aggregation `$lookup` collection `images` lấy ảnh đầu tiên của product (ưu tiên `previewUrl`, fallback `url`) → field `productImage` (một query, không N+1).
- DTO thêm `productImage: z.string().nullable().optional()`.
- Bảng: cột đầu = thumbnail 44×44 + tên sản phẩm; ảnh lỗi/thiếu → fallback icon `ImageOff`. Số căn phải `tabular-nums`, Revenue format `$1,234.00`. Bỏ cột Product ID.

---

## 6. Manager Dashboard

> **File:** `apps/web/src/pages/home/manager.tsx`

Đã chuyển sang design system mới (PageShell + Surface + StatCard + PeriodRangeBar), giữ nguyên toàn bộ data fetching/permission cũ:

- **Filters (slot `filters` của PageShell):** `PeriodRangeBar` (query `from`/`to`) + 3 Select compat: Store / Department / Provider (query `storeId`/`departmentId`/`providerId`).
- **Stats — 13 chỉ số, chia 3 tầng** (số qua `Intl.NumberFormat('en-US')`, `tabular-nums`; loading = Skeleton):
  1. Hero (4 `StatCard`): All Orders · Total Money (`$`) · All Items · Quantity.
  2. Pipeline strip (1 Surface chia cột, icon màu theo status): Pending · Processing · In Production · In Transit · Delivered.
  3. Catalog & wallet strip: Products · Pending Topups · Total Topups (`$`) · Total Spent (`$`).
  - Stat giả "Opening Issues: 100" (hardcode) đã **xóa hẳn**.
- **Charts (mỗi cái trong Surface `SectionCard`, giữ nguyên component tự fetch):** Order Growth (line gold + Select kỳ) · Orders by Department (bar gold, chỉ hiện khi có data) · Order Status Range (toggle pie/stacked-bar; pie dùng ramp severity emerald→red, stacked-bar emerald/red) · Order Status Summary · Top Selling Products (table + pie cạnh nhau ở xl, pie dùng ramp gold/copper/stone) · Order Count By Provider (3 bar gold/copper/stone) · Total Paid Orders By Time (line copper + 2 Select nội bộ).
- Các chart con manager-only đã restyle theo token (tooltip token `bg-popover`, legend Tailwind, empty state `Inbox`, loading Skeleton) — hết inline style và hex ngẫu nhiên.
