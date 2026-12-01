> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Kế hoạch Lột Xác UI/UX v2 — PrintVerse Web App

> **Bối cảnh:** Đã thực hiện Phase 1-5 của [ui_redesign_plan.md](./ui_redesign_plan.md) (đổi token Indigo, Inter font, dark mode, framer-motion, globals.css). Tuy nhiên người dùng vẫn **nhận ra là app cũ** — vì "bộ xương" AntD (Sidebar trái + Header trên + Table dày đặc) không thay đổi. Kế hoạch này nhắm đến **thay đổi kiến trúc UI**, không chỉ visual token.

---

## 1. Tại sao v1 chưa đủ?

| Yếu tố | v1 đã làm | Vấn đề còn lại |
|--------|-----------|----------------|
| Màu sắc | Indigo `#6366F1` | Màu khác nhưng **bố cục giống hệt** — não người nhận diện pattern trước màu |
| Typography | Inter font | Scale typography vẫn nhỏ, dày đặc kiểu AntD |
| Layout | Vẫn Sidebar-trái + Header-trên | **Đây là điểm nhận diện #1** — mọi admin panel đều trông như vậy |
| Components | AntD với token mới | Table/Form/Card của AntD có spacing & shape "ngôn ngữ AntD" rất đặc trưng |
| Information density | Giữ nguyên | Table 10+ cột, filter dày đặc → cảm giác "tool nội bộ" |
| Motion | Page transition + row fade | Thiếu shared element, layout animations, hover depth |

**Kết luận:** Muốn lột xác → phải thay đổi **3 tầng**:
1. **Navigation paradigm** (cách user di chuyển trong app)
2. **Information architecture** (cách trình bày data — bớt table, thêm card/list/board)
3. **Custom surface components** (thay AntD Card/Statistic/Tag/Progress bằng custom)

---

## 2. Phân tích lựa chọn thư viện (lại)

Sau khi khảo sát codebase (486 AntD imports trên 209 files, Table/Form/Modal dùng rất nhiều):

### Phương án A — Full Shadcn migration
- ❌ **KHÔNG khuyến nghị**: rewrite 50+ pages, tốn 3-6 tháng, rủi ro regression cực cao
- Shadcn Table đơn giản hơn AntD Table rất nhiều (sort/filter/pagination/selection/expandable — phải tự code)

### Phương án B — Giữ AntD, tweak token thêm
- ❌ **Đã thử, không đủ** (chính là v1)

### Phương án C (KHUYẾN NGHỊ) — **Hybrid 2-layer architecture**
Chia UI thành 2 tầng rõ ràng:

| Tầng | Dùng gì | Ví dụ |
|------|---------|-------|
| **Shell & Surfaces** (tầng nhìn thấy đầu tiên) | **Custom Tailwind + Radix primitives** | Sidebar, Header, Command Palette, Dashboard widgets, StatCard, EmptyState, PageHeader, Breadcrumb, Toast |
| **Data & Forms** (tầng chi tiết) | **Giữ AntD** (với token mới) | Table, Form, DatePicker, Upload, Select-with-search, Modal form, Drawer |

**Lý do:**
- User nhìn thấy Shell trước → thay shell = "app mới"
- Data/Form là nơi AntD mạnh nhất → giữ → tiết kiệm 80% effort
- Radix (cài thêm `@radix-ui/react-*` theo nhu cầu) cung cấp headless primitives cho các component custom (Dialog, Popover, Dropdown, Tooltip, Tabs) — nhẹ, a11y tốt, không conflict AntD
- Ước lượng: **20-30 ngày** thay vì 3-6 tháng cho full rewrite

### Packages cần thêm
```bash
pnpm add @radix-ui/react-dialog @radix-ui/react-dropdown-menu \
  @radix-ui/react-popover @radix-ui/react-tooltip @radix-ui/react-tabs \
  @radix-ui/react-slot cmdk class-variance-authority clsx tailwind-merge \
  --filter folinas-fe
```
- `cmdk` — command palette (Cmd+K) — **key differentiator**
- `cva` + `clsx` + `tailwind-merge` — quản lý variants cho custom components
- Radix primitives — headless, dùng khi cần a11y mà không muốn AntD styling

---

## 3. Triết lý thiết kế mới

**Inspiration:** Linear, Vercel, Raycast, Notion, Attio, Cal.com.

### 3.1 Navigation paradigm shift
Từ **"menu browser"** (click sidebar → page) sang **"command-first"**:
- **Cmd+K palette** là trung tâm — search page, action, data (order #, user email...), AI assist
- Sidebar thu nhỏ thành **icon rail** (56px) — chỉ hiện icon + badge, hover mở secondary panel
- **Contextual tabs** trong từng page thay vì nhồi hết vào sidebar

### 3.2 Information architecture
- **Bento grid dashboard** thay vì 4 card + 1 chart
- **List view** (compact row với inline actions) làm default, Table view là option
- **Detail page dùng 2-column layout** (main + rail) thay vì modal/drawer

### 3.3 Visual language
- **Spacing tăng 1.25×** — `py-6` thành `py-8`, page padding `p-6` thành `p-8`
- **Typography scale mới**: H1 32px/700, H2 24px/600, body 14px/normal, micro 12px tracking-wider uppercase
- **Elevation system 4 cấp**: flat → card → popover → modal, bằng combo shadow + border + backdrop-blur
- **Glass surfaces** cho overlay (header, dropdown, modal) — `backdrop-blur-xl bg-white/80 dark:bg-slate-900/80`
- **Subtle gradients** cho accent (button hover, active menu, stat card)
- **Motion language**: layout animations (framer-motion `layout` prop), shared element transitions, spring physics

### 3.4 Ngôn ngữ component mới
| Component cũ (AntD) | Thay bằng |
|---------------------|-----------|
| `Card` | Custom `Surface` với 3 variants (flat, raised, glass) |
| `Statistic` | Custom `StatCard` (number + trend + sparkline) |
| `Tag` (status) | Custom `StatusPill` (dot + label, 8 semantic variants) |
| `Button` (AntD) | Giữ, nhưng thêm custom `IconButton`, `GhostButton`, `SplitButton` |
| `Menu` (sidebar) | Custom `NavRail` + `NavPanel` |
| `Breadcrumb` | Custom inline với contextual actions |
| `Empty` | Custom `EmptyState` với illustration |
| `Progress` | Custom `ProgressRing`, `ProgressBar` |
| `Tooltip` | Radix Tooltip (nhẹ hơn, consistent với Popover) |
| `Drawer` (detail) | Custom `SidePanel` với slide-from-right + layout animation |

### 3.5 KHÔNG thay đổi
- AntD `Table`, `Form`, `Select`, `DatePicker`, `Upload`, `TreeSelect`, `Transfer`, `Calendar`, `TimePicker` — giữ nguyên để tận dụng logic phức tạp.

---

## 4. Lộ trình thực hiện

### Phase A — Foundation & Primitives (2-3 ngày)
**Mục tiêu:** Xây hạ tầng cho custom components.

#### A.1 Utility system
- Tạo `src/utils/cn.ts` — `cn()` helper (clsx + tailwind-merge)
- Tạo `src/utils/variants.ts` — wrapper cho `cva`
- Mở rộng `tailwind.config.js`:
  - Color: thêm `slate` scale đầy đủ, `surface-*` semantic tokens
  - Spacing: thêm `18`, `22` (72px, 88px)
  - Shadow: thêm `glow`, `inset-border`
  - Animation: thêm `shimmer`, `slide-up`, `scale-in`
  - Backdrop blur utilities

#### A.2 Typography & Layout tokens
- Cập nhật `theme/index.ts`:
  - `fontSizeHeading1: 32` (hiện 28)
  - `padding: 20`, `paddingLG: 32` (tăng spacing)
  - Thêm `fontWeightStrong: 600`
- Thêm `src/theme/tokens.ts` export constants cho animation duration, z-index scale, breakpoints

#### A.3 Install Radix + cmdk + cva
- Chạy `pnpm add` ở trên
- Tạo `src/components/ui/` folder cho primitives mới

---

### Phase B — Shell Redesign (4-5 ngày)  ⭐ **IMPACT CAO NHẤT**

#### B.1 NavRail (icon rail) thay cho Sidebar
**File mới:** `src/components/shell/NavRail.tsx`

**Thiết kế:**
- Width cố định **56px**, background glass `bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl`
- Border phải 1px subtle
- Logo trên cùng (40×40 square, rounded-lg)
- Icon buttons: 40×40, bo tròn, active state = gradient bg + glow
- Hover 200ms mở **NavPanel** (secondary panel 240px) slide-in từ trái
- Tooltip bên phải cho mỗi icon khi rail-only mode
- Bottom: theme toggle + user avatar (click → popover menu)

**File mới:** `src/components/shell/NavPanel.tsx`
- Slide-out panel hiển thị submenu của section đang hover
- Group headers chữ micro uppercase
- Item = icon + label + optional badge
- Pin panel (click ghim → panel stay open, rail + panel = 296px total)

#### B.2 TopBar tối giản (thay Header)
**File mới:** `src/components/shell/TopBar.tsx`

**Thiết kế:**
- Height **56px** (giảm từ 64px)
- Background transparent + backdrop-blur khi scroll
- Bên trái: Breadcrumb inline với page actions
- **Giữa: Command bar** — input giả `[⌘K Search anything...]` click mở CommandPalette
- Bên phải: balance pill + notification bell + avatar
- Không có border bottom — phân tách bằng content scroll shadow

#### B.3 CommandPalette (Cmd+K) ⭐
**File mới:** `src/components/shell/CommandPalette.tsx`

Dùng `cmdk`:
- Hotkey `⌘K` / `Ctrl+K` global
- Groups: Navigation, Actions, Recent, Search Results (Orders/Users/Products via API)
- Keyboard-first UX (arrow keys, enter, escape)
- AI placeholder slot (future — "Ask PrintVerse AI...")
- Design: centered modal, backdrop blur, rounded-2xl, shadow-2xl

**Impact:** Đây là feature mà **không admin panel nào có** → user nhận ra ngay đây là app mới.

#### B.4 MainLayout rewrite
**File:** `src/layouts/mainLayout/MainLayout.tsx`

- Bỏ `Layout` của AntD, dùng pure Tailwind grid:
  ```
  grid-cols-[56px_1fr] grid-rows-[56px_1fr]
  ```
- NavRail (row-span-2) + TopBar + Content
- Page transition giữ framer-motion, nhưng thêm `mode="wait"` + `AnimatePresence`
- Scroll container có custom scrollbar từ globals.css

#### B.5 Dark mode toggle mới
- Segmented control 3 states: Light / Dark / System
- Lưu vào Zustand `themeStore`
- CSS transition khi đổi theme (200ms)

---

### Phase C — Dashboard & Surface Components (3-4 ngày)

#### C.1 Custom Surface primitive
**File mới:** `src/components/ui/Surface.tsx`

3 variants via cva:
- `flat` — bg subtle, no shadow
- `raised` — bg white, shadow-card, border
- `glass` — backdrop-blur, bg transparent, border

Replace tất cả `<Card>` ở dashboard.

#### C.2 StatCard với sparkline
**File mới:** `src/components/ui/StatCard.tsx`

```
┌──────────────────────┐
│ 📦 Total Orders      │
│                      │
│ 1,284                │
│ ↑ 12% vs last week   │
│       ╱╲    ╱╲       │  ← sparkline (recharts)
│  ___╱  ╲__╱  ╲___    │
└──────────────────────┘
```
- Recharts đã có sẵn → dùng `<Sparkline />` wrapper
- Trend chip với màu semantic (green/red)
- Icon accent với gradient background (`from-primary-500 to-primary-600`)

#### C.3 Dashboard Bento Grid
**File:** `src/pages/home/managerHome/index.tsx` (và tts variant)

Layout 12-col grid với spans bất đối xứng:
```
┌─────────────┬──────────┬──────────┐
│   Revenue   │  Orders  │  Growth  │
│   (span 6)  │ (span 3) │ (span 3) │
├─────────────┴──────┬───┴──────────┤
│   Chart (span 8)   │  Top products│
│                    │   (span 4)   │
├────────────────────┼──────────────┤
│  Recent orders     │  Activity    │
│    (span 7)        │  feed(span 5)│
└────────────────────┴──────────────┘
```
- Mỗi widget là `Surface` variant khác nhau
- Hover: subtle scale + shadow tăng
- Loading: skeleton mới (shimmer gradient)

#### C.4 StatusPill (thay Tag)
**File mới:** `src/components/ui/StatusPill.tsx`

8 variants (success, warning, error, info, pending, processing, neutral, accent) — mỗi variant có bg-tint + text + dot. Replace all `<Tag>` trong status columns.

#### C.5 EmptyState & ErrorState
**File mới:** `src/components/ui/EmptyState.tsx` + `ErrorState.tsx`
- SVG illustration inline (không dùng image để tận dụng currentColor cho dark mode)
- Primary CTA + secondary action

---

### Phase D — Data Pages Polish (4-5 ngày)

**Mục tiêu:** Giữ AntD Table nhưng wrap trong shell mới.

#### D.1 PageShell component
**File mới:** `src/components/shell/PageShell.tsx`

Standard wrapper cho mọi page:
```tsx
<PageShell
  title="All Orders"
  description="Manage customer orders across all stores"
  breadcrumbs={[...]}
  actions={<Button>New Order</Button>}
  tabs={[...]}   // optional contextual tabs
  filters={<InlineFilter />}
>
  <Table ... />  {/* giữ AntD Table */}
</PageShell>
```

- Sticky header (title + tabs)
- Filter row riêng với active filter chips
- Content area có max-width tùy trang

#### D.2 InlineFilter bar
**File mới:** `src/components/shell/InlineFilter.tsx`
- Search input bên trái
- Filter chips (date range, status, etc.) inline
- "Advanced" button → Popover với full filter form
- Active filters hiện dưới dạng removable chips

#### D.3 Table overrides (globals.css)
- Header uppercase tracking-wider text-xs
- Row hover có left accent border (2px primary)
- Pagination compact style
- Empty state slot dùng EmptyState mới

#### D.4 Danh sách pages cần migrate sang PageShell (prioritized)
1. **Dashboard (home)** — Bento grid (Phase C.3)
2. **Orders (allOrders)** — PageShell + InlineFilter + Table
3. **Products (catalogs)** — Grid view toggle (card grid + table toggle)
4. **Users** — PageShell + Table
5. **Tracking** — PageShell + Timeline view option
6. **Billing/Wallet** — Custom layout với stat cards + transaction list
7. **Pricing** — PageShell
8. Còn lại migrate dần khi touch

#### D.5 SidePanel cho detail view
**File mới:** `src/components/shell/SidePanel.tsx`
- Thay `Drawer` cho Order Detail, User Detail
- Slide-from-right với spring animation
- Có thể resize (drag border)
- Keyboard: `Esc` close, `←→` navigate prev/next item

---

### Phase E — Auth & Public Pages (2 ngày)

#### E.1 Login mới — Split screen
**File:** `src/pages/login/index.tsx`

Layout:
- **Trái (60%):** Gradient mesh background + logo lớn + tagline + feature highlights với icon
- **Phải (40%):** Form card glass, bo góc 24px, shadow-2xl
- Transition khi chuyển Login ↔ Register: slide horizontal

#### E.2 Register + ForgotPassword
- Cùng pattern với Login
- Multi-step register với progress indicator (nếu có nhiều field)

#### E.3 Landing/Public (nếu có)
- Hero với gradient + CTA
- Product showcase grid

---

### Phase F — Motion & Polish (2-3 ngày)

#### F.1 Motion tokens
`src/theme/motion.ts`:
- Duration: fast 150ms, base 200ms, slow 300ms
- Easing: `[0.4, 0, 0.2, 1]` standard, `[0.34, 1.56, 0.64, 1]` overshoot
- Spring configs: soft, stiff, bouncy

#### F.2 Layout animations
- Dùng `motion.div layout` cho grid items (dashboard bento)
- Shared element: order row → order detail (layoutId)
- Stagger children cho list/table rows

#### F.3 Micro-interactions
- Button press: scale 0.97 + opacity
- Checkbox/toggle: spring animation
- Tab switch: underline slide (layoutId)
- Notification toast: slide-up + fade, dismissible

#### F.4 Loading states chuẩn hóa
- Skeleton component với shimmer gradient (đã có keyframes)
- Spinner chỉ dùng cho button inline loading
- Page load: progress bar trên top (như NProgress) thay vì full spinner

---

### Phase G — QA & Regression (2 ngày)

- Smoke test **mọi role** (Admin, Manager, Seller, TTS...)
- Test **mọi page** đã migrate PageShell
- Dark mode test từng page
- Mobile responsive (sidebar → drawer, topbar → compact)
- Performance: Lighthouse score, bundle size check
- A11y: keyboard navigation cho NavRail, CommandPalette, SidePanel

---

## 5. Timeline tổng hợp

| Phase | Nội dung | Thời gian | Impact |
|-------|----------|-----------|--------|
| **A** | Foundation & Primitives | 2-3 ngày | Nền tảng |
| **B** | Shell Redesign (NavRail + TopBar + CommandPalette) | 4-5 ngày | ⭐⭐⭐ Rất cao |
| **C** | Dashboard & Surfaces | 3-4 ngày | ⭐⭐⭐ Rất cao |
| **D** | Data Pages Polish | 4-5 ngày | ⭐⭐ Cao |
| **E** | Auth & Public Pages | 2 ngày | ⭐⭐ Cao |
| **F** | Motion & Polish | 2-3 ngày | ⭐ Trung bình |
| **G** | QA & Regression | 2 ngày | Bắt buộc |

**Tổng: 19-24 ngày làm việc** (~4-5 tuần cho 1 dev full-time).

> **Fast track (ship "app mới" trong 2 tuần):** Phase A + B + C.3 + C.4 (StatusPill) + E.1 (Login) = ~10 ngày. User sẽ cảm nhận ngay đây là app khác hoàn toàn.

---

## 6. Thứ tự ưu tiên nếu chỉ có 1 tuần

Nếu chỉ có 5-7 ngày, làm đúng 3 thứ này:

1. **CommandPalette (Cmd+K)** — 1 ngày. Feature "signature" mà admin panel thường không có.
2. **NavRail + TopBar mới** — 2-3 ngày. Đổi hoàn toàn "bộ xương".
3. **Dashboard Bento + StatCard** — 2 ngày. Impression đầu tiên khi login.

3 thứ này đủ để **không ai nhận ra app cũ**.

---

## 7. Files sẽ tạo mới

```
src/
├── components/
│   ├── shell/
│   │   ├── NavRail.tsx            ⭐
│   │   ├── NavPanel.tsx
│   │   ├── TopBar.tsx             ⭐
│   │   ├── CommandPalette.tsx     ⭐
│   │   ├── PageShell.tsx          ⭐
│   │   ├── InlineFilter.tsx
│   │   └── SidePanel.tsx
│   └── ui/
│       ├── Surface.tsx
│       ├── StatCard.tsx
│       ├── StatusPill.tsx
│       ├── EmptyState.tsx
│       ├── ErrorState.tsx
│       ├── Sparkline.tsx
│       ├── ProgressRing.tsx
│       └── Skeleton.tsx
├── theme/
│   ├── motion.ts
│   └── tokens.ts
├── utils/
│   ├── cn.ts
│   └── variants.ts
└── store/
    └── commandStore.ts            (state cho CommandPalette)
```

## 8. Files sẽ sửa lớn

| File | Thay đổi |
|------|---------|
| `src/layouts/mainLayout/MainLayout.tsx` | Rewrite dùng Tailwind grid, bỏ AntD Layout |
| `src/components/sidebar/Sidebar.tsx` | **Thay thế** bằng NavRail (giữ logic menu items) |
| `src/components/header/index.tsx` | **Thay thế** bằng TopBar |
| `src/theme/index.ts` | Spacing + typography scale update |
| `src/theme/globals.css` | Table overrides, scrollbar, backdrop utilities |
| `tailwind.config.js` | Mở rộng colors, spacing, shadow, animation |
| `src/pages/home/*` | Bento grid layout |
| `src/pages/login/*`, `register/*` | Split screen redesign |
| `src/pages/orders/*`, `users/*`, `catalogs/*`... | Wrap PageShell |

---

## 9. Rủi ro & Mitigation

| Rủi ro | Xác suất | Mitigation |
|--------|----------|------------|
| NavRail không đủ rộng cho nhiều menu items (Admin có 15+ items) | Cao | NavPanel slide-out để scale tốt, group icon logic |
| CommandPalette search API chậm | Trung bình | Debounce 300ms + cancel inflight requests + cache kết quả gần nhất |
| Radix + AntD z-index conflict | Trung bình | Chuẩn hóa z-index scale trong `tokens.ts`, document rõ |
| Bundle size tăng do Radix | Thấp | Radix tree-shake tốt, chỉ import component dùng. Theo dõi qua `vite-bundle-visualizer` |
| Regression trên role ít dùng (TTS, Seller) | Cao | QA matrix 4 role × 10 page chính = checklist bắt buộc trước ship |
| User quen với sidebar cũ, resistance | Trung bình | Ship với tooltip onboarding (react-joyride hoặc custom), thu thập feedback sau 1 tuần |

---

## 10. Metrics đánh giá thành công

- [ ] **Blind test**: cho 5 người dùng cũ xem screenshot mới + cũ, hỏi "có phải cùng 1 app không?" → 4/5 nói KHÔNG
- [ ] **Command palette adoption**: 30%+ user dùng Cmd+K trong tuần đầu
- [ ] **Time to first action** trên dashboard giảm 20%
- [ ] **Bundle size** không tăng quá 15% (nhờ tree-shake AntD component không dùng nữa)
- [ ] **Lighthouse performance** ≥ 85 (hiện chưa biết baseline, đo trước khi ship)
- [ ] **0 regression** trên 10 page critical flows

---

## 11. Bắt đầu từ đâu — Checklist ngày 1

```
□ Cài packages: @radix-ui/react-dialog, cmdk, class-variance-authority, clsx, tailwind-merge
□ Tạo src/utils/cn.ts
□ Mở rộng tailwind.config.js (colors, spacing, shadow)
□ Tạo src/components/ui/Surface.tsx (primitive đầu tiên)
□ Tạo src/components/shell/CommandPalette.tsx — skeleton với cmdk, chưa wire API
□ Bind Cmd+K global trong MainLayout
□ Demo cho stakeholder → validate hướng đi trước khi build tiếp
```

---

## Tài liệu liên quan

- [ui_redesign_plan.md](./ui_redesign_plan.md) — Kế hoạch v1 đã triển khai (token layer)
- [Project Structure](../Foundation/Project_Structure.md)
- [System Overview](../Foundation/System_Overview.md)
- [Auth System](../Architecture/Auth_System.md) — ảnh hưởng menu theo role trong NavRail
- [C4 Model](../Architecture/C4_Model.md)
