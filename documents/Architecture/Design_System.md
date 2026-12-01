# Design System — HasaPrint

> Hiện trạng hệ thống giao diện của `apps/web` sau đợt làm mới phong cách apple.com tông xanh (R0–R13 của `upgrate/hasaprint-redesign-plan.md`, xong 18/11/2026). Trang Admin/Manager không làm lại nhưng dùng chung token nên cũng sang tông xanh.

---

## 1. Nhận diện thương hiệu

- **Concept:** phong cách apple.com — nền xám rất nhạt/trắng, chữ gần đen, một màu nhấn xanh `#0071E3`, tile bo 22px bóng mềm, nhiều khoảng trắng. Không dùng logo, tên, ảnh, SF Pro hay SF Symbols của Apple.
- **Logo (TẠM, 16/11/2026):** bộ SVG vẽ bằng code, chờ file logo HasaPrint chính thức — có logo thật thì ghi đè đúng các file dưới đây (giữ tên) là xong, không phải sửa import. Mark = chữ "H" hai cột ink `#1D1D1F` + thanh chéo xanh (gradient `#5AB0FF → #2997FF → #0071E3`); chữ "HASA" ink + "PRINT" xanh, chữ dựng bằng nét path (không phụ thuộc font máy). Gradient không dùng cho nét chữ vì nét thẳng đứng có bounding box rộng 0 → gradient `objectBoundingBox` không render.
- **Logo lockup:** `src/assets/images/hasaprint-logo.svg` (viewBox 344×64). Dùng ở **TopNav desktop** (`h-[28px]`), và **auth pages** (login/register/forgot, `h-12 md:h-14 mx-auto` trên tagline).
- **Mark:** `src/assets/images/hasaprint-mark.svg` (64×64, nền trong suốt) — **TopNav mobile** (`h-7`).
- **Icon có nền:** `src/assets/images/hasaprint-icon.svg` (nền tối bo góc, cột sáng + thanh xanh) — **favicon** (`<link rel="icon" type="image/svg+xml">` trong `index.html`) và icon desktop notification (`MainLayout`); có nền để đọc rõ trên cả tab sáng lẫn tối.
- **Biến thể dark:** `hasaprint-logo-dark.svg` / `hasaprint-mark-dark.svg` — phần ink đổi sang màu sáng, giữ nguyên xanh. Hiển thị bằng cặp `<img>` `dark:hidden` / `hidden dark:block`; TopNav mobile chọn asset theo `isMobile`.
- **File không dùng:** `logo.svg`, `favicon.png` (logo thương hiệu khác, không còn ai import). Logo PrintVerse cũ (`Print1*.png`, `Print2*.png`, `printverse-mark.svg`) đã gỡ khỏi repo.
- **Chi tiết nhận diện:** không còn đường kẻ vàng kim (gold hairline) trên TopNav/Modal/Drawer/chuyển trang — bỏ ở R3/R5 của `upgrate/hasaprint-redesign-plan.md`.
- **Title tab:** "HasaPrint — Premium Print & Fulfillment".

## 2. Màu sắc (design tokens)

Định nghĩa tại `tailwind.config.js` + CSS vars trong `src/theme/globals.css` và plugin `addBase`.

| Token | Light | Dark | Ghi chú |
|---|---|---|---|
| `primary-600` / DEFAULT | `#0071E3` xanh | `#2997FF` (`primary-400`, qua `--primary`) | Ramp 50–900 trong tailwind config; link `primary-700` |
| `sky-*` (Tailwind có sẵn) | `#0EA5E9`… | — | Màu phụ (tên provider, icon phụ). Token `copper` (giá trị xanh da trời) chỉ còn cho file Dropship/Stock không được sửa — code mới KHÔNG dùng |
| `surface-base` | `#F5F5F7` | `#000000` | Nền trang |
| `surface-raised` | `#FFFFFF` | `#1C1C1E` | Card/tile |
| `surface-border` | `#E5E5EA` | `#38383A` | Viền (ít dùng — ưu tiên `border-black/[0.06]`) |
| `ink-primary/secondary/tertiary` | `#1D1D1F` + xám | `#F5F5F7` + xám | Chữ 3 cấp |
| Màu hệ thống (hardcode) | `#34C759` / `#248A3D` xanh lá · `#FF9F0A` / `#B25000` cam · `#FF3B30` / `#D70015` đỏ · `#5E5CE6` chàm · `#32ADE6` xanh trời | bản sáng tương ứng (`#30D158`, `#FF6961`…) | Trạng thái, số tiền, cảnh báo |

- Neutrals xám trung tính kiểu Apple. Tile chuẩn: `rounded-[22px] bg-surface-raised shadow-card`; segmented: track `rounded-full bg-black/[0.05] p-[3px]`, mục active `bg-surface-raised shadow-[0_1px_3px_rgba(0,0,0,0.12)]`; easing `ease-apple`.
- Gradients (đều tông xanh): `gradient-brand` (`#0071E3→#2997FF`, chỉ còn ở modal soát đơn admin và trang `/dev/ui`), `gradient-brand-soft` (`Surface` tone brand), `gradient-mesh` (nền Loading). Không còn gradient vàng/đồng.
- Nền body: màu phẳng `surface-base`.
- shadcn CSS vars (HSL, chuẩn `--background/--primary/--muted`...): đầu file `globals.css`, đủ light + dark — đây là nguồn token duy nhất cho component (antd theme `src/theme/index.ts` đã xóa cùng đợt gỡ antd).

## 3. Typography

- **Sans (UI):** font hệ thống `-apple-system, BlinkMacSystemFont` → fallback **Inter** (Google Fonts trong `index.html`), Segoe UI… — `font-sans`. Không nhúng SF Pro.
- **Tiêu đề:** cùng font sans, đậm + tracking âm: tiêu đề trang `text-[32px] sm:text-[40px] font-bold tracking-[-0.025em]`. Token `font-display` còn trong config (= sans) nhưng code không dùng nữa.
- **Mono:** `ui-monospace`, SFMono-Regular, JetBrains Mono, Menlo… (font máy).

## 4. Layout / Shell

- **GlobalNav** (`src/components/shell/TopNav.tsx`; R5 kiểu apple.com, R16 mượn bố cục header catalog POD tham khảo teaprintee.com — `upgrate/hasaprint-redesign-plan.md`) — KHÔNG dùng sidebar. Trên cùng: **AnnouncementBar** nền `#1d1d1f` chữ trắng 80% 12.5px căn giữa (hằng `ANNOUNCEMENT`, chỉ ≥ md, cuộn đi theo trang). Thanh chính `sticky top-0` cao **64px**, kính mờ (`glass-strong`), kẻ mảnh mép dưới. Trái: logo `h-[28px]` (mobile: mark `h-7`). Phải (dồn sát phải): menu chữ **14px** medium, không icon, mục đang mở đậm + **gạch chân xanh 2px** (span `scale-x`, hover hiện gạch xám), mục có con mở shadcn DropdownMenu; menu lấy từ `menuConfig.tsx` (điều kiện quyền không đổi — Orders chỉ Admin/SuperAdmin có dropdown All Orders / Exported / Issues). Tiếp theo: ô **Search viên thuốc** 200px có `⌘K/Ctrl K` (≥ xl; nhỏ hơn là nút icon — đều mở CommandPalette) · chip số dư · ImpersonatePopover · chuông thông báo (Popover desktop / Drawer mobile) · toggle theme · **nút CTA tối** `h-10` pill `#1d1d1f` (dark: trắng) + `↗`, hover chuyển xanh: `Import orders` → `/orders/import` nếu `validatePermission(permissionMap[IMPORT_ORDER])` và không bị `isSellerBlockedPath`, ngược lại `Catalog`; khách chưa đăng nhập → `Login` (ẩn ở `/login`; mobile chỉ hiện khi chưa đăng nhập) · **avatar** 34px.
  - **Chip số dư**: viên `h-7` nền xám nhạt, link `/topup`; số dư âm → chip đỏ + icon `TrendingDown` + `-$nợ`.
  - **Avatar** mở DropdownMenu: tên, role · email, **Account** (`/account`), **Sign out** (đỏ). Logic đăng xuất nằm trong hook `useTopNavActions`.
  - **LocalNav**: thanh con `sticky top-16` cao 52px (tên khu vực 21px + link con 12px) — chỉ hiện khi mục đang mở có `children` (vd Admin Tools); không thêm link ngoài menuConfig.
  - **Mobile**: nút ☰ bên phải mở lớp phủ toàn màn hình (`fixed top-16`, kính mờ), nhãn nhóm nhỏ + mục chữ 28px hiện lần lượt; tự đóng khi đổi route, khoá cuộn body khi mở.
  - **Guest mode (chưa đăng nhập)**: logo link về `/catalog` (bị `PrivateRoute` redirect `/login`), ẩn Search/số dư/chuông/avatar, thay bằng nút viên xanh **Login**; giữ toggle theme.
  - **ImpersonationBanner**: dải cam `#FF9F0A` dính `top-16` ngay dưới GlobalNav khi đang mạo danh.
- `MainLayout` = TopNav + content `max-w-[1440px]` (`px-4 md:px-8`, `pt-6 pb-10 md:pt-10 md:pb-16`) + CommandPalette + FeedbackFloatingButton (2 cái sau chỉ mount khi có profile; guest không poll notifications).
- `ContactFloatingButton` (`components/contact/`): nút tròn 48px xanh `primary-600` (icon Send/Telegram, không còn vòng ping) góc dưới phải; bấm pop card kính mờ bo 22px với QR Telegram `@PRINT_VERSE` (ảnh `assets/images/telegram-contact.png`, transition scale+fade origin góc, icon xoay Send↔X, đóng khi click ngoài/Esc) + nút viên mở `https://t.me/PRINT_VERSE`. Mount ở CẤP `App` (ngoài Routes) nên hiện ở MỌI trang kể cả CHƯA đăng nhập. FeedbackFloatingButton hiện đang comment (tạm tắt) nên góc này chỉ có nút contact.
- **Public pages (không cần đăng nhập)**: chỉ còn `/about-us` render trong MainLayout (có TopNav guest); `/login` cũng gắn TopNav trên đầu. `PrivateRoute` (App.tsx, 10/2026): `/catalog` và `/product/:id/:title` **không còn public** — guest vào path khác `/about-us` → redirect thẳng `/login`. BE siết tương ứng: `GET /products`, `GET /products/detail/:id`, `GET /categories`, `GET /categories/all`, `POST /pricing/resolve|resolve-modifiers|resolve-ranges` đổi từ public/không guard sang `@Auth()` (bắt buộc JWT, không giới hạn role).
- **Chuyển trang (framer-motion)**: fade + nhích lên 6px, 300ms, ease `[0.28,0.11,0.32,1]`; exit fade 120ms. `prefers-reduced-motion` → chỉ fade.
- **CommandPalette** (Ctrl K): kiểu Spotlight — khung 640px bo 22px kính mờ, ô gõ chữ 20px, nền phủ `bg-black/20` mờ nhẹ.
- `PageShell` v2 — khung tiêu đề trang: `eyebrow?` (14px xanh), title 32/40px bold, description 17px, actions, slot `tabs`/`filters`.
- Menu labels (đổi so với nền tảng cũ): Overview, Orders, Products, Admin Tools. Nhóm: Workspace / Management (nhóm Finance đã bỏ khỏi nav). Trang Balance (`/topup`, gộp Wallet + Billing với sub-tab **Topup history** / **Statements** — mỗi sub-tab 1 bảng riêng) **không còn tab trên nav**; vào bằng cách bấm chip số dư ở TopNav. Route `/payments` vẫn tồn tại nhưng không trên nav. Các tab Shipments/Notifications cũng đã ẩn — Notifications vẫn truy cập qua chuông góc phải TopNav.

## 5. Component

> **Ant Design đã bị gỡ HOÀN TOÀN (08/2026)** — không còn import antd nào trong src, package đã uninstall, antd theme (`src/theme/index.ts`) + `ConfigProvider` đã xóa, CSS override `.ant-*` đã purge. Toàn bộ UI chạy trên shadcn/ui + Radix + TanStack qua 2 tầng:

- **shadcn/ui** — `src/components/ui/*` (file chữ thường): `button`, `badge`, `card`, `dialog`, `dropdown-menu`, `input`, `textarea`, `label`, `separator`, `tooltip`, `form`, `table`, `checkbox`, `select`, `tabs`, `sheet`, `alert-dialog`, `popover`, `command`, `radio-group`, `switch`, `avatar`, `alert`, `pagination`, `breadcrumb`, `calendar` (react-day-picker v9), `progress`, `scroll-area`. Config: `components.json`; thêm component: `pnpm dlx shadcn@latest add <tên>` (nếu CLI cần package mới → `pnpm add` trước vì CLI gọi npm sẽ lỗi trong pnpm workspace).
- Component tự viết (PascalCase, cùng thư mục `ui/`): `Surface`, `StatCard`, `Skeleton`, `Sparkline`, `EmptyState`, `StatusPill`, `Loading`, `ImagePeek`.
- **`ImagePeek`** — component ảnh chuẩn của app (thay compat `Image` kiểu antd, đã gỡ khỏi mọi nơi dùng): thumbnail là `<a target="_blank">` mở link ảnh ở tab mới; hover hiện preview to (portal fixed, khung **vuông** `aspect-square` + `object-cover`, viền 2px `bg-surface-raised` bo `rounded-xl` + `shadow-pop`, nền **caro transparency** kiểu Photoshop 16px — conic-gradient trắng/xám 7% — để ảnh có nét/nền trắng vẫn rõ biên, tự tránh mép viewport, `pointer-events-none`); props `src/previewSrc/alt/size|width/height/href/peekWidth/imgClassName/disabled`. KHÔNG dùng lightbox modal cho ảnh đơn nữa.
- **compat `Table`**: một khung cuộn duy nhất (`<table>` thuần, không qua wrapper `overflow-auto` của `ui/table`). Cột `fixed: 'left'|'right'` dính bằng `sticky`; **bóng mép chỉ hiện khi phía đó còn nội dung bị che** (theo dõi `scrollLeft` + ResizeObserver) — bảng vừa khung thì không có vệt bóng. Có `scroll.y` → header dính `sticky top-0` trong khung. Header dính theo cuộn cả trang chưa hỗ trợ (khung cần `overflow-x-auto`).
- **compat `Pagination`**: nếu `pageSize` hiện tại không nằm trong `pageSizeOptions` (vd catalog 24) thì tự thêm vào danh sách để ô chọn không bị trống.
- **Quy ước khi viết UI mới:** ưu tiên shadcn trực tiếp; dùng compat khi cần API kiểu antd (Table/Select/DatePicker/Upload) hoặc khi sửa code cũ đang dùng compat.

#### Ngôn ngữ interaction Origin UI (08/2026)

Áp dụng ngôn ngữ thiết kế của [Origin UI](https://coss.com/ui) (đổi domain từ originui.com) lên toàn bộ field/control:
- **Focus ring:** `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` — ring 3px mềm ôm sát element (thay ring 2px cứng + offset cũ). `--ring` = xanh `#0071E3` (dark `#2997FF`). Áp cho input, select, button, textarea, datepicker, inputnumber, checkbox, switch, radio, tabs, dialog, sheet, badge.
- **Transition:** `transition-[color,box-shadow]` (chỉ animate màu + shadow → mượt, không giật layout).
- **Rest state:** field borderless (`border-transparent`) + `bg-surface-raised` + hairline qua box-shadow `shadow-field` (`0 0 0 1px rgb(0 0 0/0.07)` + 2 lớp lift; dark = `shadow-field-dark`) → field nổi rõ trên nền kem mà KHÔNG cần `border` cứng; hover đậm hairline (`hover:shadow-field-hover`), focus thêm ring 3px.
- **Base reset (QUAN TRỌNG):** Tailwind preflight bị TẮT (`corePlugins.preflight: false` trong `tailwind.config.js`) → phải tự khôi phục reset trong `globals.css`: `*,::before,::after { border-width:0; border-style:solid; border-color:hsl(var(--border)) }` + `button,input,select,textarea { appearance:none; background-color:transparent }`. Thiếu reset này thì viền mặc định của `<input>`/`<button>` native rò ra thành hộp đen xấu (vd ô search trong Select, từng ô ngày trong Calendar) và mọi utility `border-*` không có `border-style` sẽ không hiện.
- **Checkbox/Radio:** viền trung tính khi chưa chọn (`border-black/20 dark:border-white/25`), xanh primary khi chọn; checkbox dùng SVG checkmark sắc nét của Origin UI, bo `rounded-[5px]`, `size-[18px]`.
- **Switch:** geometry gọn (`h-6 w-10`, thumb `size-5`), track off = `black/15`.
- **Placeholder:** `text-muted-foreground/70` (dịu hơn).
- **Chiều cao field đồng bộ:** Input / ui-Select / DatePicker / compat-Select đều căn theo `h-8` (small) / `h-10` (middle) / `h-11` (large). Compat `SIZE_CLS` dùng `min-h-*` (không phải `h-*`) để multi-select xuống dòng được, nhưng cùng mốc chiều cao với Input.
- **aria-invalid states:** field tự chuyển viền/ring sang destructive khi `aria-invalid`.
- **Overlay** (Popover/Dropdown/Select content): `rounded-xl` + viền mờ `border-black/[0.06]` + `shadow-pop`; menu item `rounded-md`, hover nền accent.

**Registry:** `components.json` đã đăng ký `@originui` → `https://coss.com/ui/r/{name}.json`. Lấy thêm component Origin UI: `pnpm dlx shadcn@latest add @originui/<tên>` (vd `@originui/input`). Nếu CLI báo lỗi npm trong pnpm workspace → `pnpm add` dependency trước.

#### Pattern chuẩn cho Operate pages (08/2026, đợt khác biệt hóa wave 2)

Áp dụng lần đầu ở All Orders (`pages/orders/allOrders`), manager dashboard (`pages/home/manager.tsx`) và cụm money-flow (TopUp/Make Payment); là chuẩn cho các trang list/admin còn lại khi migrate:

- **PageShell bắt buộc** cho mọi trang: title 32/40px bold + description + actions + slot `tabs`/`filters`. KHÔNG dùng BreadCrumb + SectionTitle kiểu cũ.
- **Filter có label hiển thị** (span `text-xs text-ink-tertiary` phía trên control), không dùng placeholder-only. Text input search phải **debounce 500ms** trước khi ghi URL; Enter/nút Search = commit ngay.
- **Applied-filter chips**: hàng chip viền `primary-500/30` nền `primary-500/5` dưới filter bar, mỗi chip bấm để gỡ, kèm "Clear all".
- **Floating bulk-action bar**: `fixed bottom-4` căn giữa content (`md:max-w-[900px] md:mx-auto`), nền `bg-surface-raised/95 backdrop-blur`, viền `border-primary-500/30`, `shadow-pop`. KHÔNG offset theo sidebar (sidebar không tồn tại).
- **Destructive action bắt buộc confirm**: shadcn `AlertDialog` nêu tên entity + hệ quả, nút xác nhận `bg-destructive`. Đã áp cho delete webhook / department / mail template / tracking.
- **Trigger menu hàng trong bảng**: `<button type="button" aria-label="...">` với hover `bg-accent` + focus ring Origin UI — KHÔNG dùng `<span onClick>`.
- Icon-only button phải có `aria-label` (+ Tooltip nếu ý nghĩa không hiển nhiên).

#### Ngôn ngữ status thống nhất (StatusPill)

- `components/common/StatusBadge` giờ là wrapper mỏng trên `ui/StatusPill` (pill bo tròn + chấm màu + viền mờ, dark-mode đầy đủ). Variant legacy `purple` render bằng **accent (primary xanh)** — trạng thái sản xuất (Processing/In Production) mang màu thương hiệu.
- Ngữ nghĩa màu (áp trong `utils/orders.tsx`, khớp với donut ở Dashboard): **đang di chuyển** (Ship Out, Pre/In Transit, Out For Delivery) = info/sky · **kết thúc tốt** (Delivered, Completed) = success/emerald · **chờ/giữ** = warning/amber · **lỗi/hủy/refund** = error/rose · **sản xuất** = accent primary · **status lạ** fallback = neutral (KHÔNG đỏ).
- Bảng: row hover/selected = tint primary (`primary-500/[0.04]`, selected `primary-50/60`) — set ở `ui/table.tsx`; empty state của compat Table render `EmptyState` (thay chuỗi "No data" trần).
- Modal + Drawer compat: bo góc 22px, nền phủ `bg-black/40` mờ nhẹ, nút đóng tròn; không còn gold hairline.
- Cell bảng KHÔNG dùng gray/blue lạnh hardcode (`#77808f`, `text-blue-700`, `text-gray-*`) — dùng `ink-*`, link hover `primary-*`, tên provider = `sky-600`.
- Xám trung tính: chữ dùng `ink-primary/secondary/tertiary`, nền/viền dùng `surface-subtle/raised/border` (tự đổi theo theme). KHÔNG dùng `stone-*` (xám ấm của PrintVerse) trong file seller và component dùng chung. `amber-*` chỉ dùng cho trạng thái cảnh báo/chờ.

#### Row anatomy bảng orders — cell library dùng chung

`components/Orders/ordersTable/cells.tsx` — thư viện cell thuần trình bày, dùng bởi cả 4 bảng orders (index/Stock/DropShip/Manager); mọi state/handler/phân quyền vẫn nằm trong từng bảng và truyền vào qua props:

- `OrderIdentityCell` — anchor `#externalId` (semibold, click mở drawer), order code **mono 11px** ink-tertiary, copy button đi kèm từng dòng, badge Partner API = StatusPill (Test=warning, API=accent), note seller/system là button có aria-label + tooltip.
- `ThumbStack` — thumbnail **xếp chồng** (`-space-x-2`, ring surface) + chip "+N"; dùng cho Artworks/Mockups.
- Mọi badge đếm "+N" (tên sản phẩm, Design, ô cuối ThumbStack, extraCount của ProductSummaryCell) dùng **nền `bg-primary-600` + chữ trắng bold** để nổi bật.
- `ProductSummaryCell` — thumb 44 ring hairline + title 13px medium + variant 11px tertiary + provider **sky** + hàng `meta` (mono 11px, label uppercase 9px, copy tùy chọn) cho SKU/Local Tracking/Barcode/provider order id; "+N" pill cho line item còn lại.
- `LogisticsCell` — recipient 12px, shipping type = **micro uppercase tracking-wider**, StatusPill tracking, tracking number mono `…last8` link 17track + copy, `onRefresh` tùy chọn.
- `MoneyCell` — căn phải, total `$1,234.00` (Intl currency, tabular-nums semibold), dòng phụ "3 items · 5 qty" 11px.
- `DateCell` — ngày tabular + tên/email người tạo (role-gated bởi bảng).
- `PaidCell` — StatusPill success "Paid" / **warning (amber) + dot pulse + bold "Unpaid"** để nổi bật đơn chưa thanh toán. Bảng orders cũng tô hàng unpaid nền amber nhạt + vạch trái amber (`rowClassName` theo `record.isPaid`).

Quy ước: cell KHÔNG truy cập store/API — nhận mọi thứ qua props để 4 bảng (khác quyền, khác hành vi) dùng chung một diện mạo.

Bổ sung cho bố cục "Ledger + Progress track" (đang áp ở All Orders, sẽ lan ra 3 bảng kia):

- `CopyChip` — chip mono nền surface-subtle, **bấm vào chính text là copy** (✓ emerald 1.4s, icon copy chỉ hiện khi hover). Thay thế toàn bộ icon copy rời.
- `ProgressTrack` — dải 5 chấm Paid→Production→Shipped→Transit→Delivered; map `OrderStatus`→stage trong `orderProgress()`; chấm hiện tại `animate-ping` primary; unpaid hiện "· Unpaid" amber; terminal status render `fallback` (StatusPill). Kèm chip tracking `…last8` + link 17track.
- `ActivityCell` + `timeAgo()` — thời gian tương đối ("2d ago", "↺ 4h ago"), tooltip = ngày tuyệt đối qua `formatDate`.

### Compat layer (`src/components/compat/`)

39 module mô phỏng API antd trên nền shadcn/Radix/TanStack — toàn bộ code cũ import từ `@/components/compat` thay vì antd. Export qua `compat/index.ts` (kèm alias type `TablePaginationConfig`, `TableColumnsType`, `CheckboxValueType`).

- **Cơ bản:** `Button` (map type primary→default, text→ghost, primary+ghost→outline; base shadcn có sẵn `cursor-pointer` cho MỌI button. ⚠️ tránh `type="primary" ghost` + `style={{color:'#fff'}}` — outline nền sáng + chữ trắng = tàng hình; primary action dùng `type="primary"` đặc), `Tag` (preset màu antd → Tailwind), `Tooltip` (12 placement), `Spin` (PrintLoader), `Typography` (Text/Title/Paragraph), `Divider`, `Badge`, `Avatar`, `Alert`, `Empty`, `Skeleton`, `Timeline`, `List`, `Space`, `Row`/`Col` (Grid.tsx, 24-col + responsive), `Affix`, `Result`, `Breadcrumb`, `Carousel`, `Segmented`.
- **Form widgets (bind RHF qua field.value/onChange):** `Input` (+TextArea/Password/Search, e.target.value như antd), `InputNumber` (min/max/step/precision/formatter), `Select` (Popover+cmdk combobox: options/children Option, multiple/tags, showSearch/filterOption, onChange(value, option)), `DatePicker` (+RangePicker giá trị **Dayjs**, showTime, presets, disabledDate; RangePicker hiện 2 tháng và **tắt outside days** để ngày ở ranh giới tháng không bị highlight trùng ở cả 2 panel) + `TimePicker`, `Upload` (vòng đời UploadFile/beforeUpload/customRequest/onChange({file,fileList}), listType picture-card, Dragger) , `Checkbox` (+Group, e.target.checked), `Radio` (+Group/Button, e.target.value giữ kiểu gốc), `Switch` (onChange(checked)).
- **Overlay:** `Modal` (Radix Dialog; outside-click guard cho popup: selector `.hasaprint-popover`, `[data-radix-popper-content-wrapper]`), `Drawer` (Sheet, 4 hướng, cùng guard), `Popconfirm`, `Popover`, `Dropdown` (menu items kiểu `MenuProps['items']`, submenu, danger/divider), `Menu`.
- **Data:** `Table` (TanStack v8: column id suy ra từ `key` → `dataIndex` → index; cột khai báo `dataIndex: ''`/thiếu key (kiểu cột Actions của antd) tự fallback về index, không crash; **⚠️ hai cột visible cùng bảng KHÔNG được trùng `key`** — TanStack lẫn accessor khiến cột render sai dữ liệu (từng gây bug cột Status hiện value của Updated → luôn "InActive"). Compat Table `console.error` cảnh báo duplicate id ở DEV; sorter client/server, **filters** client (`onFilter`)/server (qua `onChange` filters shape antd), **expandable** (controlled/uncontrolled), **column groups** (`children`) + `Table.Column`/`Table.ColumnGroup` JSX, sticky fixed, rowSelection, pagination client/server, sortDirections; paginate GIỮ sorter hiện hành như antd), `Pagination` standalone, `Tabs`, `Tree` (checkable, parent-child), `Upload` (xem trên).
- Quy ước popup: mọi PopoverContent/DropdownMenuContent trong compat có class `hasaprint-popover` để dùng được bên trong Modal/Drawer (guard outside-interaction).
- Compat `Dropdown` hỗ trợ pattern antd cũ `label: <p onClick={...}>`: Radix dispatch click trực tiếp trên menu item nên element con trong label KHÔNG nhận được click — compat tự gỡ `onClick` khỏi label element và gọi nó trong `onSelect` (cùng `item.onClick`/`menu.onClick`, không double-fire). Code mới nên khai báo `item.onClick` thay vì gắn vào label.
- **Toast:** `toast.success/error/...` từ `sonner` (Toaster mount ở `main.tsx`). KHÔNG có compat cho `message`/`notification`.

**Toast:** dùng `toast.success/error/info/warning` từ `sonner` — KHÔNG dùng `message` của antd. `<Toaster position="top-center" richColors theme={mode}>` mount ở `main.tsx`.

### Form pattern (react-hook-form + zod)

Form mới viết theo pattern này (mẫu chuẩn: `pages/login/index.tsx`, `pages/register/index.tsx`):
- Schema zod cục bộ (hoặc reuse Zod từ `shared`) + `z.infer` cho type values.
- `useForm({ resolver: zodResolver(schema), defaultValues })`.
- JSX: `<Form {...form}>` → `<FormField control name render>` → `FormItem/FormLabel/FormControl/FormMessage` (từ `@/components/ui/form`) + `Input`/`Button` shadcn.
- Antd `Form` còn lại (~56 file) migrate dần theo pattern trên, mỗi form phải test tay sau khi chuyển.

### Lịch sử migrate (hoàn tất 10/08/2026 — antd đã gỡ 100%)
1. ~~`sonner` thay `message`~~ ✅ (195 lời gọi / 104 file)
2. ~~Button/Tag/Tooltip/Spin~~ ✅ compat (166 file)
3. ~~Modal → Dialog~~ ✅ compat `Modal` (64 file) — lưu ý Radix unmount content khi đóng (form trong modal reset khi đóng, prefill qua `form.reset(record)` trong useEffect)
4. ~~Form → react-hook-form + zod~~ ✅ (56/56 file, FormProvider + useFieldArray cho productForm). Hành vi khác antd: không dấu * đỏ, validate khi submit, layout vertical. Bug fix kèm: LabelOrder production line, MailTemplate validation.
5. ~~Table → TanStack~~ ✅ TOÀN BỘ 59 bảng (36 đợt đầu + 23 bảng khó đợt cuối: ordersTable×4, 13 Preview* import [editable-cell antd thực chất là dead code — chỉ port hiển thị + validate Zod], pricing×2 expandable, ProductVariant/artworksTable filters, ProductDuplicate/Match Column JSX). Compat Table được mở rộng: filters, expandable, column groups, Column/ColumnGroup JSX, sortDirections.
6. ~~Widget form + mọi component còn lại → compat~~ ✅ 33 compat module mới (Input/InputNumber/Select/DatePicker/Upload/Image/Tabs/Drawer/Dropdown/Popconfirm/...), codemod 163 file, 3 cụm fallout fix.
7. ~~Gỡ antd~~ ✅ `pnpm remove antd`, xóa `ConfigProvider` + `src/theme/index.ts`, purge `.ant-*` CSS trong globals.css/index.css. Bug thật phát hiện nhờ type chặt hơn: typo `tracking.orderID`, export gửi chuỗi rỗng làm `z.coerce.date` fail phía server.

Đã migrate ngoài lộ trình: TopNav dropdowns → shadcn DropdownMenu.

## 6. Auth pages

- **Login** (`pages/login/index.tsx`, R6): kiểu trang đăng nhập tài khoản Apple — TopNav guest trên cùng (ẩn nút Login khi đang ở `/login`), nền phẳng `bg-surface-base`, logo mark `h-14` + tiêu đề "Sign in to HasaPrint" 32/40px + phụ đề 17px căn giữa; thẻ `rounded-[28px] bg-surface-raised` rộng tối đa 440px; ô nhập **nhãn nổi** (nhãn nằm trong ô h-14, thu nhỏ 12px lên trên khi focus/có chữ — dùng `peer` + `placeholder:text-transparent`), lỗi zod hiện dưới ô; nút pill xanh rộng hết form "Sign in →".
- **Register / ForgotPassword**: route đang tắt trong `App.tsx` → chưa làm lại (vẫn giao diện cũ).
- **404** (`pages/errors/NotFound.tsx`, R6): TopNav + khối căn giữa — "Error 404" xanh 17px, tiêu đề "This page can’t be found." 40/56px, mô tả 17–19px, nút pill **Back Home** → `PATHS.HOME`.
