# About Us — Trang giới thiệu (`/about-us`)

Trang marketing giới thiệu HasaPrint, render bên trong `MainLayout` (TopNav + page transition chung). Truy cập qua tab **About Us** trên header.

## Điều hướng & phân quyền

- Path: `PATHS.ABOUT = '/about-us'` (`constants/paths.ts`).
- Route: lazy `pages/about` trong `constants/routerConfig.ts`.
- Nav: section **About Us** (icon `Sparkles`) trong group `Workspace` của `components/shell/menuConfig.tsx`, đặt sau tab Products.
- Quyền: `permissionMap['/about-us'] = []` → `validatePermission` trả `true` cho **mọi role** (kể cả chưa có profile theo cùng cơ chế các route public khác).

## Bố cục trang (`pages/about/index.tsx` + `pages/about/WorldDotMap.tsx`)

Thứ tự section mượn bố cục trang about của một nền tảng POD tham khảo (hero chia đôi → banner ghép sản phẩm → mission + thẻ giao diện → dải số liệu → dịch vụ → bản đồ → đối tác), giữ tông xanh Apple và nội dung riêng của HasaPrint; không dùng ảnh/logo của bên tham khảo. Chưa có ảnh thật nên mọi hình minh hoạ vẽ bằng code (icon Phosphor + Tailwind + SVG).

1. **Hero** — grid 2 cột: trái eyebrow + H1 44/72px ("We print, pack and ship. You **sell.**"), phải đoạn giới thiệu + nút xanh Browse products → catalog + link "Talk to our team ›" (`#contact`).
2. **Banner ghép sản phẩm** (`HeroBanner`) — khối bo 32px gradient `primary-600 → sky-400` + lưới chấm mờ. Trái: tiêu đề trắng + nút trắng Explore the catalog. Phải (≥ lg): collage thẻ sản phẩm (Mugs, Tote bags, Home décor, Accessories + thẻ hoodie tối có khung "Your design here") và pill logo HasaPrint; mỗi thẻ **lơ lửng** (`Float`), **di theo chuột** với độ sâu khác nhau (`ParallaxLayer`, spring) và cả cụm **parallax theo cuộn** (`useScroll`). < lg: lưới 2–3 cột tĩnh.
3. **Mission** — trái: tiêu đề + 2 đoạn + 2 thẻ Mission/Vision. Phải (`MissionCollage`): 3 thẻ giao diện mô phỏng lơ lửng — Design editor (áo + khung design + thanh công cụ), Items sold (số đếm + sparkline tự vẽ `pathLength`), Orders syncing (logo giữa, TikTok Shop/Amazon/Etsy/eBay nối bằng nét đứt chạy liên tục, chip API/CSV/Manual).
4. **Stats** — khối gradient xanh bo 32px "Let's talk numbers", 5 số (`STATS`) **đếm tăng dần** khi cuộn tới (`CountUp`; giá trị không phải số như `24–48h` giữ nguyên) + pill "100% US fulfillment" bật lên đè mép dưới.
5. **Services** — nền `surface-subtle` tràn viền, lưới 3×2 (`SERVICES`): hover nhấc thẻ, ô icon chuyển xanh đặc, vạch xanh chạy dưới đáy.
6. **Global reach** — trái tiêu đề "Sell to the US from anywhere in the world."; phải `WorldDotMap`: bản đồ chấm bi (đa giác lục địa thô → lưới chấm 3.2°), ghim nơi seller ở (Vietnam, UK, EU, Australia) + đường cung nét chấm tự vẽ về ghim **HasaPrint · USA** có 2 vòng sóng lan liên tục.
7. **How it works** — 5 bước ngang (`STEPS`), đường nối xanh chạy từ trái sang khi cuộn tới, từng bước hiện lần lượt; mobile xếp dọc.
8. **Works with** — 2 dải chip chạy ngang ngược chiều vô hạn (`PlatformMarquee`, mờ 2 đầu): TikTok Shop, Amazon FBM, Etsy, eBay, USPS, UPS, FedEx, CSV import, Partner API (chữ, không logo).
9. **CTA + contact** (`#contact`) — khối tối bo 32px, quầng xanh, nút Browse products + email `support@hasaprint.com`.

## Chuyển động

- Trang này là **ngoại lệ có chủ đích** của quy tắc "Framer Motion chỉ cho page transition": dùng framer-motion cho reveal khi cuộn (`Reveal`: materialize + un-blur, `once`), lơ lửng, parallax, đếm số, vẽ đường SVG, marquee. Không đụng overlay (Dialog/Popover…).
- `prefers-reduced-motion`: tắt lơ lửng/parallax/marquee/sóng (marquee thành lưới tĩnh), số hiện giá trị cuối ngay, reveal chỉ fade.
- Chụp kiểm tra: `node upgrate/tools/screenshot.mjs --only about --scroll 1` (`--scroll` cuộn hết trang trước khi chụp để hiệu ứng khi-cuộn-tới kịp chạy).

## Theme

Token `primary-*`, `sky-*`, `surface-*`, `ink-*`, `shadow-pop`/`shadow-card`; tiêu đề section 34/52px. Dark mode: thẻ sản phẩm/giao diện nền `#1c1c1e`, nhãn bản đồ đảo màu (đen ↔ trắng); nút trắng trong banner dùng `bg-[#fff]` cố định (không đổi theo theme).

> Assets: chưa có ảnh mockup/nhà xưởng thật. Khi có, thay `ProductTile`/`HoodieHero` trong banner và `EditorCard` bằng ảnh.
