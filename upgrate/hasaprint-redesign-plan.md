# HasaPrint — Kế hoạch làm mới giao diện seller (phong cách apple.com, tông xanh)

> Tạo 17/11/2026, cập nhật 17/11/2026 (chốt: chỉ làm trang seller, phong cách apple.com). Đây là **Phase 10** của `upgrate/hasaprint-rebrand-plan.md`, tách thành file riêng.
> Mục tiêu: **đổi mới hoàn toàn giao diện các trang seller vào được** theo tinh thần thiết kế của **apple.com**, màu chính **xanh** (xanh da trời đậm kiểu Apple), **giữ nguyên cách hoạt động** (dữ liệu, API, quyền, luồng thao tác). Trang quản trị (Admin/Manager) **không làm lại**.

---

## 0. Cách dùng file này (dành cho AI)

1. Đọc hết mục 1–5 trước khi làm bất kỳ phase nào.
2. Mỗi lượt chỉ làm **đúng một phase** trong bảng tiến độ, theo thứ tự. Phase sau phụ thuộc phase trước (cột "Cần trước").
3. Không làm lấn sang phase khác, kể cả khi thấy chỗ xấu — ghi vào cột "Ghi chú" của phase phù hợp.
4. Xong phase: tick `[x]`, ghi ngày + tóm tắt + những gì **chưa** kiểm tra được vào cột "Ghi chú". Làm dở: để `[~]` và ghi rõ dừng ở đâu.
5. Tuân thủ `CLAUDE.md` (cập nhật tài liệu theo bảng mapping; với giao diện là `documents/Architecture/Design_System.md`).
6. Quyết định nào ở mục 2 còn "Chờ chốt" thì dùng **mặc định** đã ghi và nói rõ với người dùng là đang dùng mặc định.

---

## 1. Bảng tiến độ

| Phase | Nội dung | Cần trước | Trạng thái | Ghi chú |
|---|---|---|---|---|
| R0 | Chốt quyết định, xác minh danh sách trang seller, chụp hiện trạng, trang Playground | — | [x] | 17/11/2026. 5.2 đã xác minh; 33 ảnh "before" ở `upgrate/redesign-shots/before/` (gitignore); công cụ chụp `upgrate/tools/screenshot.mjs`; Playground `/dev/ui`. Q1–Q3, Q5–Q7 dùng **mặc định**. Câu hỏi mở: có làm lại/thêm link cho trang nhóm B không |
| R1 | Design token: đổi toàn bộ sang hệ màu/chữ kiểu Apple, tông xanh (không sửa trang) | R0 | [x] | 17/11/2026. `tailwind.config.js` (primary xanh, `copper`→sky giữ tên, surface/ink trung tính, bo góc lg12/xl18/2xl22, easing Apple, font hệ thống + Inter), `globals.css` viết lại (nền phẳng #F5F5F7/#000, bỏ aurora, dark safety-net xám trung tính, link trần mới tô xanh), `index.html` tải Inter thay Manrope/Fraunces, logo tạm đổi xanh |
| R1b | Quét màu cứng (vàng/đồng/hex) còn sót trong file seller và component dùng chung | R1 | [x] | 30/11/2026: `stone-*` (xám ấm) → `ink-*`/`surface-*` ở `BreadCrumb`, `FilterForm`, `SectionTitle`, `ProductItem`, `loading`, `ui/Skeleton`, compat `Badge`/`Timeline`, `utils/orders.tsx`; xoá comment "gold" lỗi thời ở compat `Drawer`, `StatusBadge`. Giữ `amber-*` cho trạng thái cảnh báo. Không đụng (ngoài phạm vi seller): `pages/developers`, `feedback`, `OrderReviewModal`, `ProductManager`, `productForm`, các modal chọn product/mockup/artwork (hover cam), `home/manager|tts`, `settings`. Không dùng nữa nên bỏ qua: `StatCardSkeleton`, `TableSkeleton`, `content-header`. tsc 85. Trước đó đã làm: biểu đồ Overview (`pages/home/index.tsx`, `components/home/*`), `ui/Sparkline`, `ui/Loading`, dòng "chưa thanh toán" ở bảng đơn (giữ tín hiệu: vạch cam trái, bỏ nền vàng). Còn: các trang khác — quét khi làm từng phase trang |
| R2 | Primitive 1: Button pill + ô nhập liệu | R1b | [x] | `ui/button` pill (thêm size `icon-sm`/`icon-lg`), compat Button chỉ có icon → nút tròn; viền focus xanh 1.5px + vầng 4px cho mọi ô nhập (ui + compat Input/Select/DatePicker/InputNumber) |
| R3 | Primitive 2: overlay, segmented control, tag/status, thông báo, trạng thái rỗng/đang tải | R2 | [x] | Tabs/Segmented kiểu segmented control Apple, tab line gạch chân đen; Tag/StatusPill viên nhạt không viền (màu hệ thống Apple); Modal/Dialog bo 22px, bỏ vạch vàng, overlay mờ; Tooltip đen; Pagination trang hiện tại nền đen; Card/Surface/StatCard/EmptyState phẳng. Bảng compat đã đổi header (bỏ in hoa) + dòng cao hơn — phần còn lại ở R4 |
| R4 | Hệ thống Table mới | R3 | [x] | 17/11/2026. Đã làm: compat Table cắt trang đúng quy tắc antd (sửa lỗi ghi ở R0), khung xương khi tải lần đầu, kẻ dòng mảnh theo theme; thanh bulk action bảng đơn thành viên thuốc tối nổi; tag UNPAID/chấm pending màu cam Apple (`cells.tsx`). 18/11 (cùng R13): một khung cuộn duy nhất, bóng cột cố định chỉ hiện khi có nội dung bị che, header dính khi có `scroll.y`; Pagination tự thêm pageSize hiện tại vào danh sách. **Bỏ**: TableToolbar/ColumnToggle/DensityToggle — bảng Orders đã có thanh lọc riêng ở R8/R8d, seller chỉ còn 4 cột nên không cần. Header dính theo cuộn cả trang không làm (khung bảng phải `overflow-x-auto`) |
| R5 | Khung app mới: thanh điều hướng mờ kiểu Apple + thanh điều hướng con + PageShell v2 | R4 | [x] | 17/11/2026. `TopNav.tsx` viết lại: GlobalNav 48px kính mờ, menu chữ 13px giữa, bên phải tìm kiếm (Ctrl K) · số dư · impersonate · thông báo · theme · **avatar menu** (tên/role/email, Account, Sign out — link Account là lối tắt mới tới trang seller đã vào được qua Ctrl K); LocalNav chỉ hiện khi khu vực có menu con (không thêm link mới); MobileMenu lớp phủ chữ 28px. Logic giữ nguyên (`useTopNavActions`). `MainLayout`: chuyển trang fade 0.3s, bỏ vạch vàng. `PageShell` v2 (thêm `eyebrow`, tiêu đề 40px). CommandPalette kiểu Spotlight. ImpersonatePopover + banner (dính `top-12`, cam Apple), nút Telegram nổi (`ContactFloatingButton`: xanh đặc, bỏ vòng ping). Doc: `Design_System.md` §4 viết lại. Còn cho R7: thanh chọn kỳ (PeriodRangeBar) xếp dọc ở 375px. **Chưa kiểm**: đăng nhập Admin/SellerManager (không có mật khẩu test) — `menuConfig.tsx` không sửa nên điều kiện quyền giữ nguyên; kiểm ở R12 |
| R6 | Trang đăng nhập / đăng ký / quên mật khẩu / lỗi | R5 | [x] | 17/11/2026. Login: kiểu đăng nhập Apple (logo mark, tiêu đề 40px, thẻ 440px, ô nhãn nổi, nút pill rộng); logic giữ nguyên. Đã chạy thử: submit rỗng → 2 lỗi zod; gõ email/mật khẩu → `/dashboard`, có token. TopNav ẩn nút Login khi đang ở `/login`. 404: tiêu đề lớn + Back Home, thêm TopNav. Register/ForgotPassword **không làm** (route tắt — nhóm C) |
| R7 | Seller — Overview (Dashboard) | R5 | [x] | 17/11/2026. Bento: tile Balance (số dư lớn + Top up → `/topup` + Total spent) · lưới 6 KPI · Order Growth (Segmented thay Select, vẫn ghi query `type`) · Status Mix · Top Selling (chỉ manager). Fetch/query giữ nguyên văn. `PeriodRangeBar` (dùng chung 5 trang) đổi thành segmented iOS, mobile cuộn ngang (sửa lỗi xếp dọc). Tile "cần xử lý" **không làm**: dữ liệu trang không có số đơn chưa thanh toán/issue, mà không được thêm API |
| R8 | Seller — Danh sách đơn, chi tiết đơn, tạo đơn | R5 | [x] | 18/11/2026. **R8a danh sách**: Create order lên actions PageShell; stats xuống description; status tab = segmented (`compat/Tabs` type card nay rộng vừa nội dung — ảnh hưởng mọi tab card); chip filter viên xanh nhạt; label drawer filter mobile theo token. `MobileOrderList`: thẻ bo 18px theo token + **sửa lỗi Qty luôn trống** (đọc `order.quantity` không tồn tại → cộng `lineItems[].quantity`). **R8b chi tiết**: `OrderDetailDrawer` thẻ không viền bo 18px, nhãn chữ thường, tổng tiền màu chữ chính, nền phủ kín. **R8c tạo đơn: bỏ** (`/orders/create` đã chặn seller). Bảng desktop giữ như R4. Chưa làm (để R13 nếu cần): TableToolbar/ColumnToggle/DensityToggle — trang hiện không có tính năng ẩn cột/mật độ nên không thêm. Đã xem: sáng/tối/375px, mở drawer thật |
| R9 | Seller — Import đơn, issues, exported, tracking, thanh toán đơn | R8 | [x] | 18/11/2026. **Import đơn**: bỏ hero gradient + breadcrumb → link «‹ All orders» + tiêu đề 40px + 3 bước dạng hàng (sáng theo trạng thái có data); thẻ chọn cách nhập/khối file mẫu/summary/preview bo 22px không viền; modal dán bỏ chấm đèn kiểu macOS; `PreviewOrders` bỏ viền vòng, giá màu chữ chính, nhãn chữ thường. Đã chạy thử luồng dán (mở modal → dán → preview + báo lỗi dòng). **Make payment**: breadcrumb + SectionTitle → link «‹ Orders» + tiêu đề 40px, cảnh báo màu cam Apple, tổng 34px (chưa chụp ảnh — trang cần chọn đơn từ All Orders, `location.state`). **Issues / Exported / Tracking: bỏ** (đã chặn seller) |
| R10 | Seller — Catalog, chi tiết sản phẩm, artworks | R5 | [x] | 18/11/2026. **Catalog**: bỏ hero gradient → tiêu đề "Products" 40px + nút pill theo quyền; chip danh mục active nền tối; danh mục con = link chữ xanh; empty state tile. `ProductGalleryCard` làm lại kiểu cửa hàng Apple (ảnh 4:3 lớn, tên + "From $x – $y", Shipping/Type print chữ xám, link "View details ›"; giữ đủ dữ liệu + nút admin). **Chi tiết sản phẩm**: link "‹ Catalog Lookup", tiêu đề 40px, khối bo 22px không viền, hộp giá nền xám không gradient, nhãn chữ thường; `ProductMedia`/`SelectModifierItem` bỏ màu stone/copper. **Artworks: không làm** (route `/artworks` không đăng ký — nhóm C). Ảnh sản phẩm ở local là placeholder (bucket không truy cập được). Còn sẵn (không do R10): ô chọn số dòng/trang của Pagination hiện trống |
| R8d | Làm lại cấu trúc bảng đơn (`components/Orders/ordersTable/index.tsx` + `cells.tsx`) | R8 | [x] | 18/11/2026, người dùng chọn phương án đề xuất A. Bảng thành danh sách thoáng: bỏ kẻ dọc; ô Order có ảnh mockup 72px + tên 15px + biến thể + mã + "Ship to … · Label"; cột Mockup/Design chỉ Admin/SuperAdmin; dải chấm tiến trình → `StatusLine` (chấm màu + chữ, Unpaid, tracking); bỏ cột Recipient; Updated (giữ sort) + Total 15px. Logic giữ nguyên (chọn đơn, bulk bar, menu ⋯, drawer, phân trang). Đã kiểm: tsc 85, drawer mở từ hàng. Mobile vẫn dùng `MobileOrderList` (không đổi) |
| R11 | Seller — Ví/Top up, payments, tài khoản, stores, employee, webhooks, developers, thông báo, tools, còn lại | R5 | [x] | 18/11/2026. **Wallet** `/topup`: tiêu đề "Wallet" + balance tile trắng (số dư 56px, Total topped up, nút pill Top up), segmented iOS cho Topup history/Statements, bảng trong tile; số tiền TopUpList xanh lá hệ thống. **Notifications**: viết lại render — tiêu đề lớn + "N total · N unread", link "Mark all as read", segmented lọc loại, danh sách trong 1 tile (chấm xanh = chưa đọc, "You’re all caught up." khi rỗng); bỏ BreadCrumb/SectionTitle/List compat, logic fetch/seen giữ nguyên. **Account**: tiêu đề "Account", form trong tile, mục "Sessions". **About Us**: bỏ gradient vàng/đồng + font-display → xanh, heading 32/48px; hero "We print, pack, and ship. So you can just sell.". **Tools**: tabs dạng segmented. Không làm: Payments/API keys/Webhooks/Feedback/Employee/developers (đã chặn seller), stores (không có route). Còn sẵn: `TopUpModal` gọi tỷ giá Vietcombank bị CORS ở localhost → toast "Network Error" (không do R11); TopUpModal còn rail gradient (làm ở R13) |
| R12 | Kiểm tra trang quản trị không vỡ sau các thay đổi dùng chung (không làm lại) | R5 | [x] | 18/11/2026. Tạo tài khoản **admin.test@hasaprint.local** trong DB local `hasaprint` (nhân bản user Admin WWUMHYBJ6XX0NJHF, bỏ trường Telegram; ghi ở `~/hasaprint-local/test-accounts.txt`). Chụp bằng Admin (`upgrate/redesign-shots/R12-admin/`): **Orders** đủ cột Mockup/Design + chip đẩy, hàng mở rộng, nút soát đơn, filter All users/Sync/Export, LocalNav All Orders/Exported/Label Merges/Issues; **Overview** đủ Top Selling; menu Admin Tools hiện; Catalog/Topup bình thường. Không thấy vỡ. Chưa xem từng trang admin riêng (users, pricing…) — chúng không dùng component bị đổi ngoài Tabs/PeriodRangeBar/Table |
| R13 | Dọn dẹp, gỡ đồ cũ, cập nhật tài liệu, rà soát cuối | R6–R12 | [x] | 18/11/2026. **TopUpModal**: rail gradient → tile sáng `surface-subtle` bo 22px (icon tròn xanh, "Nạp thêm" 32px xanh, ô email/số dư sau nạp trong tile trắng), modal xác nhận cũng sang tile sáng, nút pill `h-11`. Gỡ `copper-*` ngoài Dropship/Stock → `sky-*` Tailwind (provider, icon) / cam hệ thống (Input warning, variation legacy); token `copper` giữ lại chỉ cho Dropship/Stock. Gỡ mọi `font-display` (Drawer/Result/Typography/ProductVariant/Payments/register/forgot) và `gradient-brand` ở StatCard/ImagePeek/register/forgot (còn ở OrderReviewModal admin + dev-ui, đều xanh). Docs: CLAUDE.md (Styling, định danh), `Design_System.md` (token/typography/các mô tả gold), `Billing.md`. tsc 85 (không đổi). Lượt 2: bóng cột fixed chỉ hiện khi cuộn, header dính với `scroll.y`, Pagination hết ô page-size trống (xem R4). `/register` và `/forgot-password` cố ý tắt route trong `App.tsx` (đang comment) → 404, không sửa |
| R14 | Catalog + chi tiết sản phẩm: mượn bố cục từ một trang catalog POD tham khảo (teaprintee.com) — chỉ bố cục/mẫu thành phần, **giữ tông xanh + font hiện tại** (người dùng chọn phương án A 30/11/2026) | R10 | [x] | 30/11/2026. **Catalog**: hero tìm kiếm lớn + chip Popular (4 danh mục cha), tiêu đề "Browse the catalog", cột lọc trái dính (Categories + Reset all filters; mobile giữ chip), thanh "N products found" + **Sort by** mới (query `sort`/`order` có sẵn trong `PageQueryZod` — đã kiểm API trả đúng thứ tự). `ProductGalleryCard`: category in hoa xanh, giá From to, dòng ship xanh, chân thẻ code + số variation, nút ↗. **Chi tiết**: breadcrumb Catalog / category / tên, ảnh dính trái, cột phải không card: dòng `category · code`, tiêu đề 48px, thẻ giá, lưới ô màu (ô màu + tên) / size / modifier (giá bên phải), hộp Selected SKU, thẻ Pricing breakdown + Total per item, hàng 3 cam kết. Logic giá/selector giữ nguyên văn. **Không làm**: lọc Brand, giá gạch "Save", nhãn NEW, Best Sellers (thiếu dữ liệu, không thêm API), Specifications/Size chart dạng bảng (mô tả là HTML tự do). Không lấy logo/chữ/ảnh của trang tham khảo. tsc 85, build qua; ảnh `upgrate/redesign-shots/R14/` (sáng/tối/375px). Chưa chụp sản phẩm nhiều màu (DB local chỉ có ảnh placeholder) — **Lượt 2 (30/11)**: category tối đa **3 cấp** theo menu của trang tham khảo (người dùng chọn mở lên 3 cấp): BE `CATEGORY_MAX_DEPTH`, lọc sản phẩm lấy mọi con/cháu, cột lọc hiện cấp 2 có con thành tiêu đề nhóm + cấp 3; `utils/category.ts` (cây + nhãn đường dẫn) dùng ở form sản phẩm, bộ lọc Product Manager, Hapix, ô Parent trang Categories. Dữ liệu 5 gốc + 43 con chỉ ở DB local. Công cụ chụp thêm `--extra` |
| R15 | About Us làm lại theo bố cục trang about POD tham khảo (printway.io) — chỉ bố cục/hiệu ứng, nội dung HasaPrint | R11 | [x] | 30/11/2026. hero chia đôi, banner ghép sản phẩm lơ lửng + parallax chuột/cuộn, mission + 3 thẻ giao diện, dải số đếm, 6 dịch vụ, bản đồ chấm bi có đường cung, 5 bước, marquee nền tảng, CTA. Hình vẽ bằng code, tôn trọng reduced-motion. Ảnh: `upgrate/redesign-shots/R15/`. Công cụ chụp thêm `--scroll` |
| R16 | Header (TopNav) mượn bố cục header teaprintee.com — chỉ bố cục, giữ tông xanh, menu/quyền/logic không đổi | R5 | [x] | 30/11/2026. Dải thông báo tối trên cùng (≥ md), thanh 64px, logo 28px, menu 14px dồn phải + gạch chân xanh mục đang mở, ô Search viên thuốc ⌘K (≥ xl), nút CTA tối `Import orders ↗` (theo quyền, fallback Catalog; khách: Login). LocalNav/ImpersonationBanner/MobileMenu dời `top-16`. Ảnh: `upgrate/redesign-shots/R16/` |
| R17 | Dashboard seller (đổi tên mục menu Overview → Dashboard) theo mẫu dashboard người dùng gửi — tông xanh, mascot là logo động | R16 | [x] | 01/12/2026. Lời chào + chip vai trò + ngày, mascot logo + bong bóng thoại, nút Updated (tải lại); 4 KPI (Orders 30 ngày, In progress, On the way, Balance); bar chart 30 ngày Orders/Amount; Needs attention; Orders by status (thanh xếp chồng + 9 ô). API: thêm `daily=true` cho `GET /orders/statistic`. Ảnh: `upgrate/redesign-shots/R17/` (chụp với đơn mẫu tạm, đã xoá) |
| R18 | Header: bỏ ô/nút Search (Ctrl K) trên thanh, thiết kế lại chip số dư | R16 | [x] | 01/12/2026. CommandPalette vẫn mở bằng phím ⌘K/Ctrl K. Chip số dư: vòng gradient xanh + icon `Coins`, nhãn Balance + số tiền, nút `+` top up; âm → đỏ, nhãn Owed. Ảnh: `upgrate/redesign-shots/R18/` |
| R19 | Header bỏ chuông thông báo + nút sáng/tối (tắt dark mode toàn app), thêm tab **Topup**; làm lại trang Top-up và thêm trang New top-up (ảnh chứng từ bắt buộc) theo mẫu người dùng gửi, tông xanh | R18 | [x] | 01/12/2026. `/topup`: hướng dẫn 3 bước + tài khoản nhận tiền, lọc search/status/khoảng ngày, dải số dư, bảng có View image; staff giữ `TopUpList`. Đã bỏ sub-tab Statements. `/topup/new`: form 2 cột + upload ảnh `TopupImage` + balance preview. API: `GET /transactions` nhận lọc `status`. Ảnh: `upgrate/redesign-shots/R19/` (bảng chụp với giao dịch mẫu tạm, đã xoá) |
| R20 | Tab **Transactions** trên header — lịch sử thay đổi số dư (thay sub-tab Statements) theo mẫu người dùng gửi, tông xanh | R19 | [x] | 01/12/2026. `/transactions`: thẻ Balance activity + số dư, tìm mã đơn/mã giao dịch, Export Excel (client), bảng Date/Activity/Reference/Reason/Amount có dấu/Balance after. API: `search` của `GET /transactions` khớp thêm `orderIds`. Ảnh: `upgrate/redesign-shots/R20/` (chụp với dữ liệu mẫu tạm, đã xoá) |
| R22 | Đăng ký tài khoản: trang `/register` (email + mã xác thực 6 số, Google, Cloudflare Turnstile) và nút Google ở `/login` | R20 | [x] | 01/12/2026. Form nhãn nổi giống login, banner ưu đãi chào mừng $1 × 20 đơn, bước nhập mã (gửi lại sau 60s, đổi email), `?ref=` điền mã giới thiệu, `?verify=` mở thẳng bước nhập mã; TopNav khách ở `/login` hiện CTA "Sign up"; trang Make payment có dòng Welcome offer. API mới ở `auth.controller.ts` (Auth_System.md mục 7). Ảnh: `upgrate/redesign-shots/R22/` (chưa có Client ID nên chưa thấy nút Google) |
| R23 | About Us: thay khối CTA cuối trang bằng chân trang tối (2 điểm nổi bật, cột Explore/Support, dòng ©); TopNav khách thêm tab "How it works" cuộn tới chân trang | R22 | [x] | 02/12/2026. Chỉ mượn bố cục mẫu người dùng gửi, nội dung và màu của HasaPrint. Chi tiết `documents/FunctionDescription/AboutUs.md`. Ảnh: `upgrate/redesign-shots/R23/` |
| R24 | About Us làm giàu hơn, tham khảo bố cục nexfills.com: hero thêm tick + nút "See how it works", thanh Order journey 6 mốc, section Pain points, dải số liệu navy chữ gradient, Services đánh số 01–06, Principles, CTA mở tài khoản trước chân trang | R23 | [x] | 02/12/2026. Chỉ mượn bố cục, chữ viết mới cho HasaPrint, không dùng ảnh/logo của họ. Chi tiết `documents/FunctionDescription/AboutUs.md`. Ảnh: `upgrate/redesign-shots/R24/` |
| R26 | Login/Register chia đôi (form trái, panel gradient phải) mượn bố cục nexfills.com; gradient thương hiệu mới xanh dương → xanh trời → chàm cho nút chính toàn web và các mảng nền lớn | R24 | [x] | 02/12/2026. Người dùng chọn giữ tông xanh (không lấy hồng → tím của Nexfills). `components/auth/AuthSplitLayout.tsx`, token `gradient-brand` / `gradient-brand-deep`, `Button` default = gradient. Ảnh: `upgrate/redesign-shots/R26/` |
| R27 | Header: avatar + tên user (cắt "…" khi dài) là link tới `/account`, bỏ dropdown, nút Sign out dạng icon cạnh avatar; ảnh Google làm avatar khi chưa tự upload. Trang Account làm lại: banner gradient + avatar lớn, các thẻ Personal info / Contact / Security / Telegram, thanh Save dính đáy, bỏ bảng Sessions; CTA header đổi thành "Create order" và đặt trước chip số dư; modal Change Password làm lại (đầu gradient, ô có nút mắt, thanh độ mạnh); Sign out có hộp xác nhận; tạm ẩn khối Telegram | R26 | [x] | 07/12/2026. `TopNav.tsx`, `pages/account/index.tsx`, field `googleAvatarUrl` |

R7–R11 độc lập với nhau (đều chỉ cần R5, riêng R9 cần R8), có thể đổi thứ tự nếu người dùng muốn ưu tiên trang khác.

---

## 2. Quyết định

| # | Câu hỏi | Trạng thái | Mặc định / Đã chốt |
|---|---|---|---|
| Q1 | Tông xanh chính | **Chờ chốt** (mặc định theo phong cách Apple) | **Xanh Apple** `#0071E3` (xanh da trời đậm) làm màu chính; dark mode `#2997FF`. Phương án khác: xanh nước biển đậm hơn `#0B57D0` / `#1663CC` |
| Q2 | Kiểu điều hướng | **Chờ chốt** (mặc định theo phong cách Apple) | **Thanh ngang mờ** trên cùng kiểu apple.com (cao 48px) + **thanh điều hướng con** dính bên dưới cho từng khu vực (vd Orders: All · Issues · Exported · Tracking). Không dùng sidebar |
| Q3 | Giữ chế độ tối (dark mode) | **Chờ chốt** | **Giữ**, nền đen / xám than kiểu Apple. Key localStorage `hasaprint-theme` giữ nguyên |
| Q4 | Làm lại trang quản trị | **Đã chốt 17/11/2026** | **Không.** Chỉ làm những trang **seller vào được** (mục 5.2). Trang Admin/Manager chỉ tự đổi màu theo phần dùng chung; chỉ sửa khi bị vỡ không dùng được (R12) |
| Q5 | Logo | **Chờ chốt** | Đổi logo tạm sang **xanh** ở R1; có logo chính thức thì ghi đè file |
| Q6 | Font chữ | **Chờ chốt** | Font hệ thống kiểu Apple: `-apple-system, BlinkMacSystemFont` (máy Mac/iPhone hiện SF) rồi **Inter** (Windows/Android). **Không** nhúng file SF Pro (giấy phép chỉ cho nền tảng Apple). Bỏ Manrope + Fraunces |
| Q7 | Mật độ bảng | **Chờ chốt** | Mặc định thoáng (hàng ~56px) + nút chuyển "Gọn" (~44px), nhớ lựa chọn trong localStorage |
| Q8 | Trang web tham khảo | **Đã chốt 17/11/2026** | **apple.com** — lấy tinh thần thiết kế (mục 4), không sao chép tài sản (mục 3.4) |
| D1 | Thư viện UI | **Đã chốt** | Giữ shadcn/Radix + Tailwind. Không quay lại Ant Design |
| D2 | Phạm vi giữ lại | **Đã chốt** | Chỉ giữ **cách hoạt động**; giao diện được đổi tự do (mục 3.1) |
| D3 | Dropship / Stock | **Đã chốt** | **Không sửa file** của hai tính năng này (mục 3.3) |
| D4 | Bộ icon | **Đã chốt 17/11/2026** | **Phosphor** (`@phosphor-icons/react` 2.1.10, MIT), độ dày mặc định `regular`. Đã làm: file trung gian `components/icons/index.tsx` giữ tên lucide cũ (160 icon), 166 file đổi import; 17 file Dropship/Stock vẫn dùng `lucide-react` (chưa gỡ gói). Không dùng SF Symbols (giấy phép chỉ cho nền tảng Apple) |

---

## 3. Nguyên tắc bắt buộc

### 3.1 "Chỉ giữ cách hoạt động" nghĩa là

**Được đổi tự do:** màu, font, khoảng cách, bo góc, đổ bóng, icon, bố cục trang, vị trí nút, kiểu bảng, kiểu thanh điều hướng, hiệu ứng, cách nhóm thông tin, câu chữ trên nút/tiêu đề (chỉnh cho gọn được, giữ nghĩa).

**Không được đổi:**
- Gọi API: `src/apis/`, `src/services/` — không sửa endpoint, tham số, cách xử lý response.
- State: `src/store/` — không đổi cấu trúc store.
- Phân quyền: `utils/permission`, `constants/role.ts` (`permissionMap`), điều kiện `hasPer` / `validatePermission` / kiểm tra `role` trong `menuConfig.tsx` và trong trang.
- Route và URL: `constants/paths.ts`, đường dẫn trong `App.tsx`, query string trên URL (giữ tên tham số để link cũ vẫn chạy).
- Validate form: schema zod, rule bắt buộc, định dạng dữ liệu gửi đi.
- Logic xuất / import file (cột, thứ tự cột, định dạng).
- Key localStorage / sessionStorage hiện có.
- Hành vi: cùng một thao tác phải ra cùng kết quả (vd bấm "Export" vẫn export đúng tập đơn đang lọc; chọn nhiều dòng vẫn ra đúng các bulk action như cũ).

**Khi cần tách logic ra khỏi component giao diện** (vd `TopNav.tsx` vừa vẽ vừa gọi API số dư, impersonate, thông báo): **di chuyển nguyên văn** sang hook (`src/hooks/useXxx.ts`), không sửa nội dung logic, rồi component mới gọi hook đó.

**Trang dùng chung seller + admin** (vd All Orders: admin thấy thêm cột/nút): vẫn làm lại vì seller vào được; phần chỉ admin thấy phải **giữ nguyên chức năng và điều kiện hiển thị**, chỉ đổi kiểu cho đồng bộ.

### 3.2 Quy trình chuẩn cho một phase trang (R6–R11)

1. **Lập checklist hành vi** của từng trang trước khi sửa, ghi vào mục 7: các nút, filter, cột bảng, modal/drawer, bulk action, phím tắt, khác biệt theo quyền (Seller / SellerManager / Admin).
2. **Chụp ảnh trước** (sáng, tối, màn 375px) nếu có công cụ trình duyệt — đăng nhập bằng **tài khoản Seller** (không phải SuperAdmin) để thấy đúng giao diện seller.
3. Dựng lại bố cục bằng **PageShell v2** + primitive mới. Chỗ đơn giản thì thay `compat/` bằng `ui/`; Table / Select / DatePicker / Upload phức tạp thì giữ `compat/` (đã được đổi giao diện ở R2–R4).
4. Không đụng logic (mục 3.1).
5. **Kiểm tra:** `pnpm --filter folinas-fe build` qua; `tsc --noEmit` không phát sinh lỗi mới ở file đã sửa (baseline 17/11/2026: ~85 lỗi toàn web, đa số có sẵn); chạy tay checklist hành vi; xem ở sáng / tối / 375px.
6. Cập nhật `Design_System.md` + bảng tiến độ.

### 3.3 Dropship / Stock — không sửa file

Không sửa các file/thư mục sau ở mọi phase:
- `pages/orders/dropshipOrders`, `ImportDropshipOrder`, `importDropShipOrderTracking`, `UpdateDropShipOrderItemInfo`, `UpdateDropShipOrderItemWeight`, `UpdateDropShipOrderPrice`, `makePaymentDropShip`
- `pages/orders/stockOrders`, `ImportStockOrder`, `importStockOrderStatus`, `importStockOrderTracking`, `makePaymentStock`
- `pages/dropShipCommission`
- `components/Orders/ordersTable/DropShipOrderTable.tsx`, `StockOrderTable.tsx`

Các trang này **tự đổi màu theo** khi đổi token/primitive dùng chung (R1–R5) — chấp nhận được. Nếu bị vỡ giao diện vì thay đổi dùng chung thì **ghi lại, không sửa**. Ở R13 không được xoá component `compat/` nào mà các file này còn dùng.

### 3.4 Lấy cảm hứng từ apple.com — giới hạn

- Chỉ lấy **tinh thần thiết kế**: khoảng trắng rộng, chữ lớn đậm, màu tiết chế, nút bo tròn, thanh điều hướng mờ, chuyển động mượt.
- **Không dùng** logo Apple, tên/thương hiệu Apple, hình ảnh/biểu tượng/video/nội dung chữ chép từ apple.com, file font SF Pro. Giao diện vẫn là của HasaPrint (logo, tên, nội dung riêng).

### 3.5 Chiến lược kỹ thuật

- **Đổi từ gốc trước, từng trang sau.** Toàn app dùng biến CSS (`globals.css`) và thang màu `primary-50…900` trong `tailwind.config.js` (441 chỗ dùng / 79 file). Đổi giá trị token là cả app đổi màu mà không phải sửa trang.
- **`compat/` vẽ qua `ui/`.** 223 file đang dùng `compat/` (Button 136 file, Modal 67, Table 58, Select 56…). Đổi giao diện ở `ui/` + `compat/` là các trang cũ đổi theo. Sau đó mới làm lại bố cục từng trang seller.
- **Giữ tên class token, đổi giá trị.** Vd `copper-*` (61 chỗ) tạm trỏ sang màu nhấn mới ở R1, đổi tên ở R13 — tránh sửa hàng loạt file ở phase đầu.
- **Không thêm thư viện UI mới** nếu Radix/Tailwind/framer-motion làm được. Cần thêm gói nào thì ghi lý do vào Ghi chú.

---

## 4. Ngôn ngữ thiết kế mới — tinh thần apple.com (mặc định, chỉnh sau khi người dùng chốt Q1–Q7)

### 4.1 Màu

**Màu chính (xanh):**

| Token | Light | Dùng cho |
|---|---|---|
| `primary-50` | `#F0F7FF` | nền hàng được chọn, hover nhạt |
| `primary-100` | `#DDEEFF` | nền chip / badge mềm |
| `primary-200` | `#B5DAFF` | viền focus nhạt |
| `primary-300` | `#7FC0FF` | |
| `primary-400` | `#2997FF` | **màu chính ở dark mode** |
| `primary-500` | `#0077ED` | hover nút chính |
| `primary-600` | `#0071E3` | **nút chính, màu chính ở light mode** |
| `primary-700` | `#0066CC` | **link chữ** (đọc rõ trên nền trắng) |
| `primary-800` | `#00519E` | |
| `primary-900` | `#003E7A` | |
| Màu nhấn (tạm giữ tên `copper`) | sky `#0EA5E9` | điểm nhấn hiếm, biểu đồ |
| `bg-gradient-brand` | `#0071E3 → #0EA5E9` | chỉ dùng cho điểm nhấn rất ít (banner, số liệu nổi bật) |

**Trung tính (thay toàn bộ tông xám ấm):**

| Vai trò | Light | Dark |
|---|---|---|
| Nền trang | `#F5F5F7` | `#000000` |
| Card / bề mặt | `#FFFFFF` | `#1C1C1E` |
| Bề mặt phụ (ô tìm kiếm, nút phụ) | `#E8E8ED` | `#2C2C2E` |
| Viền / đường kẻ | `#D2D2D7` (đường kẻ bảng `#E5E5EA`) | `#38383A` |
| Chữ chính | `#1D1D1F` | `#F5F5F7` |
| Chữ phụ | `#6E6E73` | `#A1A1A6` |
| Chữ mờ | `#86868B` | `#6E6E73` |

**Màu trạng thái (giữ nghĩa, tiết chế):** thành công `#248A3D` · cảnh báo / chưa thanh toán `#B25000` (nền cam nhạt) · lỗi / huỷ `#D70015` · đang vận chuyển = xanh chính · **đang sản xuất** = tím `#8944AB` (thay vàng kim) · không rõ = xám. Pill trạng thái: nền nhạt 10–12% + chữ đậm cùng màu.

### 4.2 Chữ
- Font: `-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif` (một họ chữ cho cả tiêu đề và nội dung). `font-display` (51 chỗ) trỏ cùng họ này nhưng đậm + chữ khít.
- Tiêu đề trang: 40px (mobile 28px), đậm 600, `letter-spacing: -0.02em`, dòng 1.1. Có thể có **dòng eyebrow** nhỏ màu chữ phụ phía trên (vd "Orders").
- Tiêu đề khu vực: 24px / 600 / -0.015em. Tiêu đề card: 17px / 600.
- Nội dung: 15px / dòng 1.47; bảng 14px; chú thích 12px. Số dùng `tabular-nums`.
- Link chữ màu `primary-700`, kèm mũi tên `›` khi là link điều hướng ("Xem tất cả ›").

### 4.3 Hình khối & chuyển động
- Bo góc: card / tile `18px` (tile lớn `24px`), modal `20px`, ô nhập `12px`, **nút và chip bo tròn hẳn (pill)**.
- Gần như **không đổ bóng**: card phân tách bằng nền trắng trên nền `#F5F5F7`; chỉ overlay (menu, modal) có bóng mềm `0 12px 40px rgb(0 0 0 / 0.12)`.
- Khoảng trắng rộng: khoảng cách giữa các khu vực 48–64px, padding card 24–32px.
- Kính mờ (backdrop blur) **chỉ dùng cho thanh điều hướng** và overlay nền — bỏ các lớp `glass` trên card và nền aurora vàng.
- Focus: vòng `4px` màu `primary-600/25` + viền xanh, thấy rõ khi dùng bàn phím.
- Chuyển động: easing `cubic-bezier(0.28, 0.11, 0.32, 1)`, 240–400ms; vào trang fade + trượt lên 8px; tile/khối xuất hiện dần khi cuộn tới (nhẹ, một lần). Luôn tôn trọng `prefers-reduced-motion`. Bỏ hiệu ứng blur khi chuyển trang và vạch vàng quét ngang.
- Icon: Phosphor qua `@/components/icons` (quyết định D4), độ dày `regular`, cỡ 16 trong nút/bảng, 18 ở điều hướng.

### 4.4 Button (R2)
- **Pill** (`rounded-full`). Biến thể:
  - `primary`: nền `#0071E3`, chữ trắng, hover `#0077ED`.
  - `secondary`: nền `#E8E8ED`, chữ `#1D1D1F`, hover đậm hơn một chút.
  - `outline`: viền `primary-600`, chữ `primary-600`, nền trong.
  - `ghost`: chỉ chữ, hover nền `#F5F5F7`.
  - `link`: chữ `primary-700` + `›`, không nền.
  - `destructive`: chữ trắng nền `#D70015` (chỉ cho thao tác nguy hiểm).
- Cỡ: `sm` 28px (chữ 12px), `md` 36px (chữ 14px, mặc định), `lg` 44px (chữ 17px); nút chỉ có icon là hình tròn cùng cỡ.
- Trạng thái: nhấn thu nhỏ nhẹ (`scale 0.98`), `loading` hiện spinner và khoá nút, `disabled` mờ 40%.
- `compat/Button` ánh xạ `type="primary" | "default" | "dashed" | "text" | "link"`, `danger`, `size`, `loading`, `icon` sang biến thể mới — không đổi API của compat.

### 4.5 Ô nhập liệu (R2)
- Cao 44px (`md`) / 36px (`sm`), bo 12px, nền trắng, viền `#D2D2D7`; focus viền `primary-600` + vòng sáng.
- Nhãn nhỏ 12px chữ phụ nằm trên ô; lỗi hiện chữ đỏ 12px dưới ô.
- Ô tìm kiếm: dạng pill nền `#E8E8ED` (dark `#2C2C2E`), icon kính lúp bên trái, không viền.
- Select / DatePicker / Dropdown: menu bo 14px, nền trắng (dark `#2C2C2E`), mục chọn có dấu ✓ bên trái kiểu macOS.
- Checkbox / radio / switch: kiểu iOS (switch xanh khi bật, checkbox bo 6px).

### 4.6 Table (R4)
- Bảng nằm trên **card trắng bo 18px**, không viền ngoài.
- **Thanh công cụ** phía trên (trong card): ô tìm kiếm pill, **segmented control kiểu iOS** cho nhóm trạng thái (nếu trang đã có tab trạng thái), nút filter dạng pill hiện số filter đang bật, chip filter đang áp dụng (bấm ✕ để xoá), nút "Cột", nút mật độ, các nút hành động bên phải.
- Header: **không nền**, chữ 12px đậm vừa màu chữ phụ, dính trên cùng khi cuộn (nền trắng mờ).
- Hàng: cao ~56px, đường kẻ ngang mảnh `#E5E5EA` **thụt lề** theo padding (kiểu danh sách iOS), không kẻ dọc; hover nền `#F5F5F7`; hàng được chọn nền `primary-50`.
- **Thanh bulk action** nổi ở đáy màn hình (pill tối, chữ trắng) khi chọn ≥1 dòng: "Đã chọn N" + các nút hành động hiện có (chỉ đổi chỗ hiển thị, không đổi hành động).
- Chân bảng: "1–20 trên 345" + chọn số dòng/trang + phân trang tối giản (‹ 1 2 3 ›).
- Trạng thái: đang tải = skeleton theo hàng; rỗng = icon mảnh + câu ngắn + nút hành động chính (nếu có); lỗi = thông báo + "Thử lại" (nếu trang đã có hàm tải lại).
- Màn nhỏ: cuộn ngang trong card, cột đầu (mã đơn) dính trái.

### 4.7 Khung app (R5) — mặc định theo Q2
- **Thanh điều hướng chính** (toàn app, kể cả admin): cao 48px, nền `rgb(255 255 255 / 0.72)` (dark `rgb(22 22 23 / 0.8)`) + `backdrop-filter: blur(20px) saturate(180%)`, đường kẻ dưới mảnh. Trái: logo. Giữa: mục menu chữ 13px (Overview · Orders · Products · Tools · About; người có quyền quản trị thấy thêm "Admin Tools" dạng menu thả xuống như hiện tại). Phải: tìm kiếm (mở `CommandPalette`, Ctrl+K), số dư + Top up, chuông thông báo, đổi sáng/tối, avatar (menu tài khoản, impersonate).
- **Thanh điều hướng con** (dính ngay dưới, cao 52px, kính mờ): bên trái tên khu vực 21px đậm (vd "Orders"); bên phải các link con chữ 12–13px (vd All orders · Issues · Exported · Tracking) và **một nút pill xanh nhỏ** cho hành động chính (vd "Create order"). Link con lấy từ các trang seller đã có quyền vào — chỉ là lối tắt hiển thị, không thêm quyền mới.
- **Mobile (<834px):** thanh chính còn logo + icon tìm kiếm + icon menu; bấm menu mở **lớp phủ toàn màn hình** với các mục chữ lớn 28px xuất hiện lần lượt.
- **PageShell v2:** eyebrow + tiêu đề lớn + mô tả + nút hành động + tab/segmented + vùng filter, khoảng trắng rộng. Hiện chỉ 5 trang dùng `PageShell` — các phase trang chuyển dần sang.

---

## 5. Hiện trạng và phạm vi

### 5.1 Hiện trạng kỹ thuật (khảo sát 17/11/2026)
- `apps/web`: React 18 + Vite + Tailwind 3.4 (preflight tắt) + Radix (shadcn) + `lucide-react` + `@tanstack/react-table` + `react-hook-form` + `sonner` + `cmdk` + `framer-motion`. **Không còn antd.**
- Theme: `src/theme/globals.css` (biến shadcn tông vàng/đá, nền aurora vàng, glass, khối "safety-net" ép màu dark mode dòng ~266–362), `tailwind.config.js` (thang `primary` vàng kim, `copper`, `surface-*`, `ink-*`, `gradient-brand`, shadow `glow`/`field-hover` màu vàng, font Manrope + Fraunces). Font tải ở `apps/web/index.html`.
- Màu cứng: 344 mã hex / 59 file; `primary-NNN` 441 / 79 file (tự đổi theo token); `copper-NNN` 61 / 20; `amber|yellow|orange-NNN` 128 / 27; `slate|gray|stone…-NNN` 455 / 83; `bg-gradient-brand` 43 / 21; `rgba(` 73 / 53; `style={{` 170 / 99.
- Khung: `layouts/mainLayout/MainLayout.tsx` (TopNav ngang + hiệu ứng chuyển trang), `components/shell/` (`TopNav.tsx` 422 dòng, `menuConfig.tsx` 328, `CommandPalette.tsx`, `ImpersonatePopover.tsx`, `PageShell.tsx`).
- Component: `components/ui/` 37 file, `components/compat/` 39 file (lớn nhất `Table.tsx` 884 dòng, `DatePicker` 598, `Select` 578, `Upload` 532, `Input` 466).
- Routes ở `src/App.tsx`, đường dẫn ở `constants/paths.ts`, quyền ở `constants/role.ts`.

### 5.2 Trang seller — PHẠM VI LÀM LẠI

**Đã xác minh ở R0 (17/11/2026)** bằng cách đọc `App.tsx`, `routerConfig.ts`, `role.ts`, `menuConfig.tsx`, `TopNav.tsx`, `CommandPalette.tsx` và đăng nhập thử bằng tài khoản Seller test.

Phát hiện quan trọng:
- `PrivateRoute` trong `App.tsx` **chỉ kiểm tra đã đăng nhập, không kiểm tra role**. Mọi route trong `routerConfig` đều mở được bằng URL; `permissionMap` chỉ dùng để ẩn/hiện menu và nút. Redesign **không** thêm guard (giữ hành vi).
- Menu của Seller (đã thấy khi đăng nhập): **Overview · Orders · Products · About Us**, cùng chip số dư (→ `/topup`), chuông thông báo, nút sáng/tối, Sign out. Không có Tools (seller test chưa được cấp tool). Không có menu tài khoản; `/account` và `/notifications` mở từ Command Palette (Ctrl K).

**A. Seller vào được qua giao diện → làm lại**

| Đường dẫn | Trang / file | Vào từ | Phase |
|---|---|---|---|
| `/login` | `pages/login/index.tsx` | — | R6 |
| `/error/404` | `pages/errors/NotFound` | URL sai | R6 |
| `/dashboard` | `pages/home/index.tsx`, `components/home/*` (`tts.tsx` không dùng) | menu Overview | R7 |
| `/orders/list` | `pages/orders/allOrders`, `components/Orders/ordersTable/index.tsx`, `cells.tsx`, `OrderDetailDrawer`, modal huỷ đơn | menu Orders | R8 |
| `/orders/import` | `pages/orders/importOrder` | nút "Create order" ở All Orders | R9 |
| `/orders/make-payment` | `pages/orders/makePayment` | thanh toán hàng loạt ở All Orders | R9 |
| `/catalog` | `pages/catalogs/index.tsx`, `components/products/*` | menu Products | R10 |
| `/product/:id/:title` | `pages/catalogs/products/ProductDetail` | thẻ sản phẩm ở Catalog | R10 |
| `/topup` | `pages/billing/wallet` | chip số dư | R11 |
| `/notifications` | `pages/notifications` | chuông, Command Palette | R11 |
| `/account` | `pages/account` | Command Palette | R11 |
| `/about-us` | `pages/about` (nội dung viết lại cho HasaPrint — xác nhận câu chữ với người dùng) | menu About Us | R11 |
| `/developers/*` | `pages/developers` (layout công khai) | trang API keys | R11 |
| `/tools` | `pages/tools` | menu, chỉ khi seller được cấp tool | R11 |

**B. Trang phía seller đã bị CHẶN (quyết định của người dùng 18/11/2026)** — không thêm link, và Seller/SellerManager gõ URL cũng bị đưa sang 404 (`SELLER_BLOCKED_PATHS` trong `constants/role.ts`, kiểm tra ở `PrivateRoute`; xem `Auth_System.md` §4c). Admin/Manager vẫn vào được. **Không làm lại giao diện** các trang này (người dùng xác nhận 18/11/2026) — chỉ tự đổi màu theo phần dùng chung. Vì vậy R8 bỏ phần "tạo đơn", R9 chỉ còn Import đơn + Make payment, R11 bỏ Payments/API keys/Webhooks/Feedback/Employee. `/developers/*` cũng chặn seller (18/11/2026, `SELLER_BLOCKED_PREFIXES`) → R11 bỏ trang tài liệu API. Chưa chặn ở API (người dùng: chưa cần). **Ngoại lệ 12/2026:** seller được Admin bật `apiAccess` thì mở lại `/account/api-keys` + `/developers/*` (xem `Auth_System.md` §4c), API keys/partner API cũng chặn theo cờ này.

| Đường dẫn | Trang / file | Phase |
|---|---|---|
| `/orders/create` | `pages/orders/CreateOrder` (link đang bị comment) | R8 |
| `/orders/create-label-order` | `pages/orders/CreateOrder/LabelOrder` | R8 |
| `/orders/order-issues` (+ `/create`) | `pages/orders/issues` | R9 |
| `/orders/exported` | `pages/export` | R9 |
| `/tracking`, `/trackings/import` | `pages/trackings`, `components/tracking/*` | R9 |
| `/payments` | `pages/billing/payments/Payments` | R11 |
| `/account/api-keys` | `pages/account` (API keys) | R11 |
| `/webhooks` | `pages/webhooks` | R11 |
| `/feedback` | `pages/feedback` | R11 |
| `/employee` | `pages/employee` (menu chỉ hiện cho Admin/Manager) | R11 |

**C. Không có route (đang comment / không đăng ký) → không làm**: `/register`, `/forgot-password` (route bị comment trong `App.tsx`; file vẫn đổi logo), `/artworks`, `/stores`, `/activities`, `/user-settings`, `/orders/import-trackings`, `/orders/import-ship-outs`.

**D. Chỉ Admin thấy nút (không phải seller)**: Export order, Import trackings (Admin/Manager/Logistics), Duplicate product (`/orders/duplicate-product`), Match product (`/orders/match-product`) ở All Orders → thuộc 5.3.

### 5.3 Trang KHÔNG làm lại (chỉ tự đổi màu theo phần dùng chung)
- Quản trị: `/dashboard-manager` (`home/manager.tsx`), `/orders/manager`, `/orders/order-issues-manager`, `/orders/label-merges`, `/catalog/products`, `/products/create`, `/products/edit/:id` (`catalogs/productForm`, `catalogs/products`), `/category-manager`, `/topup-manager`, `/payment-manager`, `/users`, `/roles`, `/custom-roles`, `/departments`, `/providers`, `/pricing`, `/mail-history`, `/mail-template`, `/settings`, `/notifications-manager`, `/api-keys-manager`, `/store-manager`, `/activities-manager`, `/export-customs-file`.
- Vai trò khác: `/commission`, `/referrer-manager` (Referrer).
- Dropship / Stock (mục 3.3).

---

## 6. Chi tiết từng phase

### R0 — Chốt quyết định, xác minh phạm vi, chụp hiện trạng, Playground
- Hỏi người dùng các mục "Chờ chốt" ở mục 2; ghi câu trả lời vào bảng.
- Xác minh bảng 5.2: đọc guard route trong `App.tsx`, đối chiếu `permissionMap`; giải quyết danh sách "chưa rõ". Cần **một tài khoản Seller để test** ở local (DB local hiện vẫn còn user cũ; nếu đã chạy script xoá user thì tạo tài khoản qua trang Register rồi gán role Seller).
- Chụp ảnh hiện trạng (sáng / tối / 375px) bằng tài khoản Seller: đăng nhập, Overview, All Orders, chi tiết đơn, Create Order, Import Order, Catalog, chi tiết sản phẩm, Top up, Account, Tools. Lưu ở `upgrate/redesign-shots/before/` (thêm vào `.gitignore` nếu ảnh nặng).
- Tạo trang **Playground** chỉ chạy ở dev (`import.meta.env.DEV`), route `/dev/ui`: hiển thị mọi component `ui/` và `compat/` ở các biến thể/kích thước/trạng thái, có nút đổi sáng/tối. Không hiện trong menu, không build vào production.
- **Xong khi:** mục 2 đã chốt (hoặc ghi rõ dùng mặc định), bảng 5.2 đã xác minh, có ảnh "before", `/dev/ui` chạy được.
- **Kết quả (17/11/2026):**
  - Tài khoản Seller test ở DB local `hasaprint`: email `seller.test@hasaprint.local`, mật khẩu ghi ở `C:\Users\Admin\hasaprint-local\test-accounts.txt` (ngoài repo). Nhân bản từ một seller thật: 40 đơn, 48 line item, 1 store, số dư $500. Mã đơn/tracking/barcode thêm hậu tố `T` để không trùng.
  - Chụp ảnh: `node upgrate/tools/screenshot.mjs --out upgrate/redesign-shots/<before|after-Rx>` với biến môi trường `HS_SHOT_EMAIL` / `HS_SHOT_PASSWORD` (Node ≥ 22, Edge/Chrome headless, không cần cài gói). 11 trang × 3 biến thể (1440 sáng, 1440 tối, 375 sáng). Mỗi phase trang chụp lại vào thư mục `after-Rx` để so.
  - Playground: `apps/web/src/pages/dev-ui/index.tsx`, đăng ký trong `App.tsx` chỉ khi `import.meta.env.DEV` (production không có route, không bundle). Lần đầu mở Vite có thể mất ~10 giây để tối ưu dependency.
  - Lỗi sẵn có phát hiện qua Playground (sửa ở R4, không phải do redesign): `compat/Table` khi truyền `pagination={{ pageSize, total }}` với dữ liệu cục bộ thì **không tự cắt trang** (hiện cả 8 dòng dù pageSize=5) — antd sẽ cắt. Kiểm tra các trang có đang dựa vào hành vi này không trước khi sửa.
  - Câu hỏi nhóm B (5.2) đã trả lời 18/11/2026: không thêm link, chặn seller vào bằng URL (đã làm).

### R1 — Design token kiểu Apple, tông xanh
- `globals.css`: viết lại biến `:root` và `.dark` theo mục 4.1; nền trang phẳng `#F5F5F7` / `#000`; bỏ aurora vàng; đổi màu link, `info-box-*`, Quill, thanh cuộn sang tông mới.
- `tailwind.config.js`: thang `primary` → xanh (4.1); `copper` → sky (giữ tên); `gradient-brand*`, `gradient-mesh` → xanh; shadow `glow`, `field-hover` → xanh; `surface-*`, `ink-*` → bảng trung tính 4.1; `fontFamily.sans` và `display` → stack 4.2; `borderRadius` theo 4.3; thêm easing Apple vào `transitionTimingFunction`.
- `index.html`: bỏ Manrope + Fraunces, tải Inter (Google Fonts).
- Logo tạm (`assets/images/hasaprint-*.svg`): đổi vàng → xanh.
- **Không sửa file trang.**
- **Xong khi:** mở các màn chính thấy tông mới ở cả sáng/tối; liệt kê chỗ còn vàng/đồng do màu cứng vào Ghi chú cho R1b.

### R1b — Quét màu cứng còn sót
- Phạm vi: file trang seller (5.2) + component dùng chung (`components/`, `layouts/`, `utils/orders.tsx`). **Không** sửa trang ở 5.3.
- Tìm: hex vàng/đồng (`#B8860B`, `#D4AF37`, `#E2C876`, `#C77B30`…), `rgba(184,134,11,…)`, `rgba(212,175,55,…)`, `amber|yellow|orange-*` dùng làm **màu thương hiệu**, xám ấm cứng (`stone-*`).
- Thay bằng token. **Giữ amber/cam khi mang nghĩa cảnh báo** (Unpaid, pending…).
- `StatusPill` / `utils/orders.tsx`: trạng thái sản xuất đổi từ vàng kim sang tím.
- **Xong khi:** tìm lại các mẫu trên trong phạm vi không còn kết quả dùng làm màu thương hiệu; ghi số liệu trước/sau.

### R2 — Primitive 1: Button pill + ô nhập liệu
- `ui/`: `button`, `input`, `textarea`, `select`, `checkbox`, `radio-group`, `switch`, `label`, `form`, `calendar`.
- `compat/`: `Button`, `Input` (Password/Search/TextArea), `InputNumber`, `Select`, `DatePicker`, `Checkbox`, `Radio`, `Switch`, phần nhìn của `Upload`.
- Theo spec 4.4–4.5. Giữ nguyên **props và hành vi** của compat.
- **Xong khi:** `/dev/ui` hiển thị đúng mọi biến thể; đăng nhập, Create Order, Account không vỡ; build qua.

### R3 — Primitive 2: overlay, segmented, trạng thái, phản hồi
- `ui/`: `dialog`, `alert-dialog`, `sheet`, `popover`, `dropdown-menu`, `tooltip`, `tabs`, `badge`, `StatusPill`, `alert`, `card`, `Surface`, `StatCard`, `Skeleton`, `Loading`, `EmptyState`, `pagination`, `avatar`, `progress`, `command`. Thêm `segmented-control` kiểu iOS (dùng cho tab trạng thái).
- `compat/`: `Modal`, `Drawer`, `Popconfirm`, `Popover`, `Dropdown`, `Tooltip`, `Tabs`, `Segmented`, `Tag`, `Badge`, `Alert`, `Spin`, `Skeleton`, `Empty`, `Result`, `Pagination`, `Timeline`, `Avatar`, `List`, `Typography`, `Divider`.
- Modal bo 20px, tiêu đề 21px, nút pill; Drawer trượt phải bo góc trái; bỏ vạch vàng mép trên.
- Toast (`sonner`): pill tối giản, góc trên giữa.
- **Xong khi:** như R2 cho nhóm này.

### R4 — Hệ thống Table mới
- `ui/table.tsx` và `compat/Table.tsx` theo spec 4.6; giữ nguyên API compat Table (columns, dataSource, rowSelection, pagination, onChange, expandable, scroll…).
- Thêm component trình bày dùng chung: `TableToolbar`, `FilterChips`, `ColumnToggle`, `DensityToggle`, `BulkActionBar`, `TableFooter` — chỉ phần vẽ; trang truyền dữ liệu/handler sẵn có vào.
- Đổi kiểu thư viện cell đơn hàng `components/Orders/ordersTable/cells.tsx` theo màu mới (không sửa `DropShipOrderTable` / `StockOrderTable`).
- Mật độ (Q7): key mới `hasaprint.table.density`.
- **Xong khi:** All Orders và Catalog hiển thị bảng mới đúng dữ liệu, chọn dòng / phân trang / sắp xếp / mở rộng dòng như cũ; mở thử 2 trang admin có bảng thấy không vỡ.

### R5 — Khung app mới
- Tách logic khỏi `TopNav.tsx` sang hook (số dư, thông báo, impersonate, logout, theme) — di chuyển nguyên văn (mục 3.1).
- Dựng `GlobalNav`, `LocalNav`, `MobileMenu` theo 4.7; `MainLayout.tsx` dùng khung mới; chuyển trang = fade ngắn.
- `menuConfig.tsx`: chỉ được thêm icon / thứ tự / dữ liệu link con cho thanh điều hướng con; **không đổi** `hasPer`, điều kiện `role`, `path`, `key`. Menu "Admin Tools" vẫn hiện đúng như trước cho người có quyền (chỉ đổi kiểu thả xuống).
- Đổi kiểu `CommandPalette` (kiểu Spotlight: ô lớn giữa màn hình, kính mờ), `ImpersonatePopover`, `FeedbackFloatingButton`.
- `PageShell` v2 (giữ props cũ để 5 trang đang dùng không vỡ).
- **Xong khi:** đăng nhập Seller, SellerManager, Admin đều thấy đúng mục menu như trước (so với ảnh "before"); Ctrl+K, số dư, thông báo, impersonate, đổi theme, logout hoạt động; mobile 375px mở/đóng menu được.

### R6 — Đăng nhập / đăng ký / quên mật khẩu / lỗi
- `pages/login` (`index.tsx`, `ForgotPassword.tsx`), `pages/register`, `pages/errors`.
- Bố cục tối giản kiểu trang đăng nhập Apple: nền `#F5F5F7`, logo + tiêu đề lớn căn giữa, form hẹp (~400px) trên card trắng, nút pill xanh rộng hết form, link phụ màu xanh.
- Giữ nguyên field, validate, `recaptchaToken: ''`, điều hướng sau đăng nhập.

### R7 — Seller: Overview (Dashboard)
- `pages/home/index.tsx` (+ `tts.tsx` nếu seller thấy — xác minh ở R0), `components/home/*`.
- Bố cục **lưới tile** (bento) kiểu Apple: tile lớn chào + số dư + nút Top up; tile số liệu đơn theo trạng thái; tile biểu đồ (`recharts`, nét mảnh, màu xanh); tile "cần xử lý" (đơn chưa thanh toán, issue…) **chỉ từ dữ liệu trang đã có**. Không thêm API mới.

### R8 — Seller: Danh sách đơn, chi tiết đơn, tạo đơn
- `pages/orders/allOrders`, `components/Orders/ordersTable/index.tsx` (+ `cells.tsx` và component con dùng chung), drawer/trang chi tiết đơn, `pages/orders/CreateOrder`.
- Có thể chia: R8a danh sách, R8b chi tiết, R8c tạo đơn. Ghi rõ đã làm phần nào.
- Checklist hành vi bắt buộc chi tiết (filter trạng thái/ngày/store/provider, tìm kiếm, tab trạng thái, bulk action, export, thanh toán, mở drawer, copy mã, cột/nút chỉ admin thấy…).

### R9 — Seller: Import đơn, issues, exported, tracking, thanh toán đơn
- `pages/orders/importOrder`, `pages/orders/issues`, trang Exported, `pages/orders/makePayment`, `pages/trackings`, `components/tracking/*` (+ các trang "chưa rõ" ở 5.2 nếu R0 xác minh là của seller).
- Luồng import kiểu từng bước (tải file → xem trước → xác nhận) với thanh tiến trình rõ ràng; giữ nguyên định dạng file mẫu và thông báo lỗi từng dòng.

### R10 — Seller: Catalog, chi tiết sản phẩm, artworks
- `pages/catalogs/index.tsx`, trang chi tiết sản phẩm (`/product/:id/:title`), `components/products/*` (phần seller dùng), `pages/artworks`, `components/artworks/*`.
- Catalog dạng lưới thẻ sản phẩm kiểu trang "Mua" của Apple: ảnh lớn trên nền xám nhạt, tên + giá gọn, filter dạng pill/segmented. Chi tiết sản phẩm: ảnh lớn bên trái, thông tin + chọn biến thể (pill chọn màu/size) bên phải.
- **Không sửa** `catalogs/productForm`, `catalogs/products`, `catalogs/categories` (trang quản trị).

### R11 — Seller: Ví, payments, tài khoản, cài đặt, developers, tools, còn lại
- `pages/billing` (wallet `/topup`, payments), `pages/account` (+ api-keys), trang `/user-settings`, `pages/stores`, `pages/employee`, `pages/webhooks`, `pages/activities`, `pages/notifications`, `pages/developers`, `pages/feedback`, `pages/tools`, `pages/about`.
- Trang tài khoản/cài đặt theo kiểu "Settings" của Apple: danh sách nhóm trong card bo góc, mỗi dòng một thiết lập, mũi tên `›` khi mở trang con.
- `pages/about`: viết lại nội dung cho HasaPrint (xác nhận câu chữ với người dùng).

### R12 — Kiểm tra trang quản trị (không làm lại)
- Đăng nhập Admin, mở lần lượt các trang ở 5.3 (trừ Dropship/Stock).
- Chỉ sửa khi **vỡ không dùng được** do thay đổi dùng chung (chữ không đọc được, nút mất, bảng tràn…), sửa tối thiểu, ghi lại từng chỗ.
- **Xong khi:** mọi trang quản trị mở được và thao tác chính dùng được.

### R13 — Dọn dẹp và rà soát cuối
- Xoá component `compat/` không còn file nào dùng (**trừ** cái mà trang quản trị hoặc Dropship/Stock còn dùng).
- Xoá utility cũ không còn dùng: `glass*`, `gradient-silver`, keyframe thừa; khối "safety-net" dark mode trong `globals.css` chỉ xoá khi trang quản trị vẫn đọc được ở dark mode (vì trang quản trị không được làm lại, có thể vẫn cần khối này).
- Đổi tên `copper` → `accent` (sửa các chỗ còn dùng).
- Viết lại `documents/Architecture/Design_System.md` theo hệ thiết kế mới.
- Rà soát cuối: build, tsc (không tăng so với baseline), ảnh "after" sáng / tối / 375px so với "before", checklist hành vi mục 7.
- Cập nhật Phase 10 trong `upgrate/hasaprint-rebrand-plan.md`.

---

## 7. Checklist hành vi theo trang

> Điền dần ở từng phase (bước 1 của mục 3.2). Mỗi dòng là một hành vi phải còn hoạt động sau khi đổi giao diện.

_(chưa có)_
