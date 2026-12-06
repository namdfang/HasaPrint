# Dashboard — Function Description

> **File:** `apps/web/src/pages/home/index.tsx`
> **Route:** `/dashboard` (`PATHS.HOME`) — mục menu **Dashboard** (`menuConfig.tsx`, trước đây tên "Overview")

---

## 1. Overview

Dashboard mặc định sau khi đăng nhập (làm lại ở R17 của `upgrate/hasaprint-redesign-plan.md`, bố cục theo mẫu dashboard seller người dùng gửi, giữ tông xanh). Khung thời gian **cố định 30 ngày gần nhất** (hôm nay − 29 → hôm nay), không còn `PeriodRangeBar`.

Header (`PageShell`):
- Eyebrow: chip vai trò (`profile.role.name`, nền xanh nhạt) + ngày hiện tại `dddd, MMMM D, YYYY`.
- Title: `Good morning/afternoon/evening, {profile.fullName}`.
- Actions: **mascot** = logo mark HasaPrint động (quả cầu + máy bay, `hasaprint-mark(-dark).svg`, 80px) kèm bong bóng thoại (chỉ ≥ md) — nội dung theo tình trạng: đang tải / số dư âm / có N đơn cần xử lý / "All clear!"; nút viên **Updated hh:mm A** (icon `RefreshCw`, quay khi đang tải) bấm để tải lại toàn bộ số liệu.

> Có một dashboard riêng cho manager tại `/dashboard-manager` (`pages/home/manager.tsx`) — xem mục 6.

---

## 2. Nội dung trang

Card chung: `rounded-[18px] border bg-surface-raised shadow-card`. Số format `Intl.NumberFormat('en-US')`, tiền `$1,234.00`.

1. **4 KPI** (xl 4 cột, sm 2, mobile 1; card là link, hover nhấc nhẹ):
   - **Orders · 30 days** = `recent.total`; phụ "Today X · 7 days Y" (từ `daily`) → All Orders.
   - **In progress** = Awaiting production (`Processing`) + In production (nhóm `IN_PRODUCTION`: InProduction, Produced, Packaging, PickupReady, ShipOut, ShipmentReceived, Manifest, USArrival, CarrierReceived, Pickup) — số **hiện tại toàn thời gian** → All Orders `?status=InProduction`.
   - **On the way** = nhóm `IN_TRANSIT` (PickedUp, PreTransit, InTransit, OutForDelivery, PartiallyDelivered, TrackingHold) hiện tại; phụ "Delivered N in 30 days" (Delivered + Completed trong 30 ngày) → `?status=InTransit`.
   - **Balance** = `profile.balance` (âm → đỏ); phụ "Spent $X in 30 days" (`recent.totalMoney`) → Top up.
2. **Last 30 days** (2/3) — bar chart recharts, cột xanh `#0071E3` bo góc trên, đủ 30 ngày (ngày trống = 0), nhãn trục mỗi 7 ngày tính lùi từ hôm nay; **Segmented Orders / Amount** đổi chỉ số; dòng tổng "Orders created: N" / "Amount spent: $X"; tooltip ngày + giá trị.
3. **Needs attention** (1/3) — dòng link tới All Orders theo status cho các trạng thái cần seller xử lý có số > 0: Missing artwork (`NoArtwork`), Unmatched products, Artwork errors (`ArtworkError`), On hold, Tracking on hold; số dư âm thêm dòng đỏ → Top up. Không có gì → ô xanh lá "All clear — nothing is waiting."
4. **Orders by status** — thanh màu xếp chồng theo tỉ lệ + lưới 9 ô (lg 3 cột) link `?status=`: Pending (+Created, Imported) · Processing · In production · In transit · Delivered (+Completed) · On hold · Artwork issues (NoArtwork, Unmatched, ArtworkError) · Canceled (+Rejected) · Refunded (+PartiallyRefunded, Returned). Ô = 0 hiện mờ. Link "Open Orders →".
5. **Top selling products · 30 days** — chỉ Admin/SuperAdmin/Manager (`isManager`).

---

## 3. Data fetching

Hai call song song tới `order.getStatisticOrders` (`GET /orders/statistic`), chạy khi mount và khi bấm nút Updated:
- `?from={hôm nay−29}&to={hôm nay}&daily=true` → `recent`: tổng 30 ngày, `totalMoney`, đếm status trong 30 ngày, và `daily: [{ date: 'YYYY-MM-DD', orders, amount }]`.
- không query → `current`: đếm status toàn thời gian (cho In progress, On the way, Needs attention, Orders by status).

**Tham số `daily`** (`GetOrderStatisticsZod`, `BooleanZod`): khi `true`, `OrderService.getStatistics` thêm facet `daily` — `$group` theo `$dateToString('%Y-%m-%d', createdAt)` (**ngày UTC**, khớp `applyDateFilters`), `orders` = số đơn, `amount` = Σ `total` với cùng điều kiện của `totalMoney` (`isPaid` và status ∉ Pending/Canceled/Refunded). Kiểu trả về `OrderStatistics` (`packages/shared/dtos/order.dto.ts`). Không truyền `daily` → response như cũ.

Balance lấy từ `profile` (MainLayout đã làm mới qua `auth.getMe`). Top Selling tự fetch (`order.getTopSellingProducts`) theo prop `query`.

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
