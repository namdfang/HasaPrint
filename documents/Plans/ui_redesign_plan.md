> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Kế hoạch Redesign UI/UX — PrintVerse Web App

Kế hoạch thay đổi hoàn toàn giao diện và trải nghiệm người dùng, giữ nguyên toàn bộ tính năng hiện tại.

---

## 1. Phân tích hiện trạng

### UI hiện tại

| Khía cạnh | Hiện tại | Vấn đề |
|-----------|----------|--------|
| **UI Framework** | Ant Design 5 (mặc định) | Giao diện "admin panel" generic, dễ nhận ra |
| **Layout** | Sidebar trái cố định + Header trên | Truyền thống, không có gì nổi bật |
| **Màu sắc** | Primary `#e65800` (cam) | Chỉ dùng 1 màu, thiếu hệ thống color token |
| **Styling** | Tailwind + styled-components + Ant Design inline | 3 cách styling lẫn lộn, khó maintain |
| **Icons** | Ant Design Icons + Lucide React | 2 bộ icon khác nhau, không nhất quán |
| **Typography** | Mặc định hệ thống (sans-serif) | Không có brand font |
| **Dark mode** | Không có | Thiếu tính năng phổ biến |
| **Animation** | Không có | Trải nghiệm tĩnh, thiếu sinh động |
| **Mobile** | Chặn layout trên mobile | Không responsive thực sự |

### Kiến trúc cần giữ nguyên

- React 18 + TypeScript + Vite
- React Router v6 (lazy loading)
- Zustand stores (authStore, notificationStore)
- Service layer (callApi, RepositoryRemote)
- Tất cả 50+ pages và tính năng nghiệp vụ
- Hệ thống phân quyền (role-based routes, permission checks)
- Shared package imports (enums, DTOs, constants)

---

## 2. Phương hướng thiết kế mới

### 2.1 Design System: Từ "Admin Panel" → "Modern SaaS Dashboard"

Lấy cảm hứng từ: **Linear, Vercel Dashboard, Stripe Dashboard** — clean, spacious, professional.

### 2.2 Hai lựa chọn UI Framework

#### Lựa chọn A: Giữ Ant Design + Custom Theme triệt để (Khuyến nghị)

**Ưu điểm:**
- Không cần rewrite component — chỉ override theme
- Ant Design 5 có **Design Token** rất mạnh, thay đổi được gần như mọi thứ
- Giảm rủi ro, tiết kiệm thời gian 60-70%
- Tất cả component (Table, Form, Modal, Select...) vẫn hoạt động

**Nhược điểm:**
- Vẫn là Ant Design bên dưới, người am hiểu có thể nhận ra

#### Lựa chọn B: Chuyển sang Shadcn/UI + Radix + Tailwind

**Ưu điểm:**
- Hoàn toàn mới, không ai nhận ra
- Trending, hiện đại, cộng đồng lớn
- Full control mọi pixel

**Nhược điểm:**
- Phải rewrite từng component (Table, Form, Modal, DatePicker, Select, Upload...)
- Ant Design Table rất mạnh (sort, filter, pagination, selection, expandable) — Shadcn table đơn giản hơn nhiều
- Thời gian: 3-6 tháng cho 50+ pages
- Rủi ro cao, nhiều bug tiềm ẩn

### Khuyến nghị: Lựa chọn A — Ant Design + Custom Theme

Lý do: Dự án có 50+ pages phức tạp (Orders, Products, Tracking...) dùng rất nhiều component Ant Design (Table, Form, Modal, Select, DatePicker, Upload, Tabs, Dropdown...). Rewrite toàn bộ quá rủi ro. Thay vào đó, **thay đổi theme triệt để + cải tiến layout + thêm animation** sẽ tạo cảm giác hoàn toàn mới mà vẫn an toàn.

---

## 3. Kế hoạch thực hiện

### Phase 1: Design Token & Color System (1-2 ngày)

**Mục tiêu:** Thay đổi toàn bộ bảng màu và typography, tạo cảm giác khác biệt ngay lập tức.

#### 1.1 Tạo file theme mới

Tạo file `apps/web/src/theme/index.ts`:

```typescript
import type { ThemeConfig } from 'antd';

export const theme: ThemeConfig = {
  token: {
    // === Brand Colors ===
    colorPrimary: '#6366F1',        // Indigo — thay cam cũ
    colorSuccess: '#10B981',
    colorWarning: '#F59E0B',
    colorError: '#EF4444',
    colorInfo: '#3B82F6',

    // === Background ===
    colorBgContainer: '#FFFFFF',
    colorBgLayout: '#F8FAFC',       // Xám nhạt — thay #f5f5f5
    colorBgElevated: '#FFFFFF',

    // === Border ===
    colorBorder: '#E2E8F0',
    colorBorderSecondary: '#F1F5F9',
    borderRadius: 10,               // Bo tròn hơn — thay 6px
    borderRadiusLG: 14,
    borderRadiusSM: 8,

    // === Typography ===
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontSize: 14,
    fontSizeHeading1: 28,
    fontSizeHeading2: 22,
    fontSizeHeading3: 18,
    lineHeight: 1.6,

    // === Spacing ===
    padding: 16,
    paddingLG: 24,
    paddingSM: 12,
    margin: 16,

    // === Shadow ===
    boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    boxShadowSecondary: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  },

  components: {
    // === Table — Thay đổi lớn nhất ===
    Table: {
      headerBg: '#F8FAFC',
      headerColor: '#64748B',
      headerSplitColor: 'transparent',
      rowHoverBg: '#F8FAFC',
      borderColor: '#F1F5F9',
      cellPaddingBlock: 14,
      cellPaddingInline: 16,
      headerBorderRadius: 10,
    },

    // === Button ===
    Button: {
      controlHeight: 38,
      controlHeightLG: 44,
      controlHeightSM: 32,
      borderRadius: 8,
      primaryShadow: 'none',
      defaultShadow: 'none',
      dangerShadow: 'none',
    },

    // === Input ===
    Input: {
      controlHeight: 40,
      borderRadius: 8,
      activeBorderColor: '#6366F1',
      hoverBorderColor: '#A5B4FC',
    },

    // === Select ===
    Select: {
      controlHeight: 40,
      borderRadius: 8,
    },

    // === Card ===
    Card: {
      borderRadiusLG: 14,
      paddingLG: 24,
      boxShadowTertiary: '0 1px 3px 0 rgb(0 0 0 / 0.06)',
    },

    // === Modal ===
    Modal: {
      borderRadiusLG: 16,
      paddingContentHorizontalLG: 28,
      titleFontSize: 18,
    },

    // === Menu (Sidebar) ===
    Menu: {
      itemBorderRadius: 8,
      itemMarginInline: 8,
      itemHeight: 42,
      iconSize: 18,
      itemSelectedBg: '#EEF2FF',
      itemSelectedColor: '#6366F1',
      itemHoverBg: '#F8FAFC',
    },

    // === Tabs ===
    Tabs: {
      inkBarColor: '#6366F1',
      itemSelectedColor: '#6366F1',
      itemHoverColor: '#818CF8',
    },

    // === Tag ===
    Tag: {
      borderRadiusSM: 6,
    },

    // === Badge ===
    Badge: {
      dotSize: 8,
    },

    // === DatePicker ===
    DatePicker: {
      controlHeight: 40,
      borderRadius: 8,
    },
  },
};
```

#### 1.2 Apply theme vào main.tsx

```typescript
import { ConfigProvider } from 'antd';
import { theme } from './theme';

<ConfigProvider theme={theme}>
  <App />
</ConfigProvider>
```

#### 1.3 Cập nhật Tailwind config

```javascript
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',  // primary
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81',
        },
        slate: { /* Tailwind slate mặc định */ },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgb(0 0 0 / 0.06)',
        dropdown: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
      },
    },
  },
};
```

#### 1.4 Thêm font Inter

Thêm vào `index.html`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
```

#### 1.5 Cập nhật constants

```typescript
// constants/index.ts
PRIMARY_COLOR: '#6366F1',
PRIMARY_BACKGROUND_COLOR: 'rgba(99, 102, 241, 0.1)',
```

---

### Phase 2: Layout Redesign (2-3 ngày)

**Mục tiêu:** Thay đổi bố cục tổng thể — người dùng cảm nhận "app mới" ngay khi mở lên.

#### 2.1 Sidebar mới — Compact & Clean

Thay đổi file `components/sidebar/Sidebar.tsx` và `Sidebar.style.ts`:

**Thiết kế mới:**
- Chiều rộng: 260px (mở) / 72px (thu gọn)
- Background: trắng tinh với border phải nhẹ
- Logo: nhỏ gọn, căn giữa khi thu gọn
- Menu items: bo tròn, icon + text, hover mượt
- Nhóm menu có label phân cách (ví dụ: "MAIN", "MANAGEMENT", "SETTINGS")
- Footer sidebar: avatar nhỏ + tên user + nút logout
- Transition mượt khi collapse/expand

```
┌─────────────────────┐
│  🟣 PrintVerse        │
├─────────────────────┤
│                     │
│  MAIN               │  ← Label nhóm (chữ nhỏ, xám)
│  📊 Dashboard       │
│  📦 Orders      ▸   │  ← Submenu arrow
│  📂 Catalog         │
│  🚛 Tracking        │
│                     │
│  FINANCE            │
│  💰 Topup           │
│  💳 Payments        │
│  🔔 Notifications   │
│                     │
│  MANAGEMENT         │  ← Chỉ hiện cho Admin/Manager
│  👥 Users           │
│  🏷️ Products        │
│  ⚙️ Settings        │
│                     │
├─────────────────────┤
│  👤 Nguyen Van A    │  ← User info ở footer
│     Seller          │
└─────────────────────┘
```

#### 2.2 Header mới — Minimal & Functional

Thay đổi file `components/header/index.tsx` và `Index.style.ts`:

**Thiết kế mới:**
- Không border/shadow — chỉ dùng background color phân biệt
- Bên trái: Breadcrumb (thay vì nằm trong page content)
- Bên phải: Search (global) + Notifications + Wallet badge + Avatar dropdown
- Height: 64px
- Sticky top

```
┌────────────────────────────────────────────────────────┐
│  Dashboard > Orders > All Orders    🔍  🔔  $1,234  👤│
└────────────────────────────────────────────────────────┘
```

#### 2.3 Content Area

- Background: `#F8FAFC` (slate-50) — thay `#f5f5f5`
- Padding: 24px
- Max-width: không giới hạn, nhưng table content có horizontal scroll
- Bỏ react-custom-scrollbars — dùng native scroll với CSS custom

---

### Phase 3: Component Styling Overhaul (3-5 ngày)

**Mục tiêu:** Mỗi component phải trông khác so với Ant Design mặc định.

#### 3.1 Status Tags — Pill style

Hiện tại dùng Ant Design Tag mặc định. Chuyển sang pill badges với màu riêng cho từng status:

```typescript
// components/common/StatusBadge.tsx
const statusColors = {
  Pending:       { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B' },
  Processing:    { bg: '#DBEAFE', text: '#1E40AF', dot: '#3B82F6' },
  InProduction:  { bg: '#E0E7FF', text: '#3730A3', dot: '#6366F1' },
  Delivered:     { bg: '#D1FAE5', text: '#065F46', dot: '#10B981' },
  Canceled:      { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444' },
  // ...
};
```

#### 3.2 Data Tables — Clean & Spacious

- Bỏ border ngoài, chỉ dùng horizontal dividers nhẹ
- Header chữ uppercase nhỏ, màu xám
- Row hover: background nhẹ + subtle left border accent
- Pagination: simple style (< 1 2 3 ... 10 >)
- Empty state: illustration + message thay vì text trắng

#### 3.3 Filter/Search Area — Inline & Collapsible

- Filter nằm cùng hàng với title page
- Advanced filters: collapsible panel
- Active filters: hiển thị dạng chips có nút xóa
- Date range: preset buttons (Today, 7d, 30d, Custom)

#### 3.4 Cards & Statistics

Dashboard cards hiện tại dùng Ant Design Card mặc định. Chuyển sang:
- Large number + trend arrow (↑12% hoặc ↓3%)
- Icon accent ở góc phải
- Subtle gradient background
- Responsive grid: 4 cột desktop, 2 cột tablet, 1 cột mobile

#### 3.5 Modal & Drawer

- Modal: rounded corners 16px, overlay blur nhẹ
- Close button: icon ở góc phải, hover effect
- Form trong modal: spacing thoáng hơn
- Drawer: dùng cho order detail (thay vì modal nếu nội dung nhiều)

#### 3.6 Form Controls

- Input: 40px height, border nhẹ, focus ring thay vì đổi border color
- Select: custom dropdown với search
- DatePicker: giữ Ant Design nhưng override style
- Upload: drag-and-drop zone với icon và text rõ ràng

---

### Phase 4: Dọn dẹp Styling (1-2 ngày)

**Mục tiêu:** Thống nhất 1 cách styling duy nhất.

#### 4.1 Loại bỏ styled-components

- Chuyển toàn bộ styled-components sang Tailwind classes
- Xóa các file `.style.ts`: `MainLayout.style.ts`, `Index.style.ts`, `Sidebar.style.ts`
- Giảm bundle size, tăng consistency

#### 4.2 Thống nhất icon

- Chọn **1 bộ icon duy nhất**: Lucide React (đã có sẵn, modern hơn Ant Design Icons)
- Replace tất cả `@ant-design/icons` imports bằng Lucide equivalents
- Có thể giữ Ant Design Icons cho những icon đặc thù không có trong Lucide

#### 4.3 CSS Reset

Tạo file `apps/web/src/theme/globals.css`:

```css
/* Custom scrollbar */
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: #94A3B8; }

/* Ant Design overrides không thể dùng Design Token */
.ant-table-wrapper { border-radius: 12px; overflow: hidden; }
.ant-modal-mask { backdrop-filter: blur(4px); }
.ant-menu-submenu-popup { border-radius: 10px !important; }
```

---

### Phase 5: Animation & Micro-interactions (1-2 ngày)

**Mục tiêu:** Thêm chuyển động tinh tế, tạo cảm giác mượt mà.

#### 5.1 Thêm Framer Motion

```bash
pnpm add framer-motion --filter folinas-fe
```

#### 5.2 Page Transitions

Wrap `<Outlet />` trong MainLayout với `AnimatePresence`:

```typescript
<AnimatePresence mode="wait">
  <motion.div
    key={location.pathname}
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.2 }}
  >
    <Outlet />
  </motion.div>
</AnimatePresence>
```

#### 5.3 Component Animations

- Sidebar menu: smooth expand/collapse
- Table rows: fade in khi load
- Cards: subtle scale on hover
- Modals: slide up + fade
- Notifications: slide in từ phải
- Status changes: color transition

#### 5.4 Loading States

- Skeleton loading thay vì spinner (Ant Design Skeleton)
- Table: skeleton rows
- Cards: skeleton blocks
- Progress indicator trên header khi đang load API

---

### Phase 6: Dark Mode (2-3 ngày — tùy chọn)

Ant Design 5 hỗ trợ dark mode native qua `algorithm`:

```typescript
import { theme as antTheme } from 'antd';

const darkTheme: ThemeConfig = {
  algorithm: antTheme.darkAlgorithm,
  token: {
    colorPrimary: '#818CF8',
    colorBgContainer: '#1E293B',
    colorBgLayout: '#0F172A',
    // ...
  },
};
```

- Toggle button ở header hoặc sidebar footer
- Lưu preference vào localStorage
- Tailwind: thêm `dark:` prefix cho các class

---

### Phase 7: Login & Public Pages (1 ngày)

**Mục tiêu:** Ấn tượng đầu tiên.

#### Login page mới:
- Layout 2 cột: trái = branding/illustration, phải = form
- Hoặc: centered card với background gradient/pattern
- Logo mới + tagline
- Social login buttons (nếu có Google OAuth)
- "Remember me" toggle
- Animation khi chuyển giữa Login ↔ Register ↔ Forgot Password

#### Catalog public pages:
- Hero section với search
- Product grid: card hover effects
- Category navigation: horizontal chips hoặc sidebar filter

---

## 4. Thứ tự ưu tiên & Timeline

| Phase | Công việc | Thời gian | Impact |
|-------|-----------|-----------|--------|
| **1** | Design Token & Color System | 1-2 ngày | Cao — thay đổi toàn bộ màu sắc ngay lập tức |
| **2** | Layout Redesign (Sidebar + Header) | 2-3 ngày | Rất cao — layout mới = app mới |
| **3** | Component Styling | 3-5 ngày | Cao — chi tiết từng component |
| **4** | Dọn dẹp Styling | 1-2 ngày | Trung bình — code quality |
| **5** | Animation | 1-2 ngày | Trung bình — polish |
| **6** | Dark Mode | 2-3 ngày | Thấp — nice to have |
| **7** | Login & Public Pages | 1 ngày | Trung bình — first impression |

**Tổng thời gian ước tính: 10-18 ngày** (tùy mức độ chi tiết).

> Chỉ cần Phase 1 + 2 (3-5 ngày) là đã tạo cảm giác "app hoàn toàn mới" cho người dùng.

---

## 5. Files cần thay đổi

### Tạo mới

| File | Mục đích |
|------|---------|
| `src/theme/index.ts` | Ant Design theme config |
| `src/theme/globals.css` | Global CSS overrides |
| `src/components/common/StatusBadge.tsx` | Status tag component mới |
| `src/components/common/PageHeader.tsx` | Page header component mới |
| `src/components/common/StatCard.tsx` | Dashboard stat card mới |
| `src/components/common/EmptyState.tsx` | Empty state component |

### Sửa đổi lớn

| File | Thay đổi |
|------|---------|
| `src/main.tsx` | Thêm ConfigProvider theme |
| `index.html` | Thêm font Inter |
| `tailwind.config.js` | Hệ thống màu mới |
| `src/constants/index.ts` | PRIMARY_COLOR mới |
| `src/components/sidebar/Sidebar.tsx` | Layout + style mới hoàn toàn |
| `src/components/sidebar/Sidebar.style.ts` | Xóa hoặc rewrite |
| `src/components/header/index.tsx` | Layout + style mới |
| `src/components/header/Index.style.ts` | Xóa hoặc rewrite |
| `src/layouts/mainLayout/MainLayout.tsx` | Structure mới |
| `src/layouts/mainLayout/MainLayout.style.ts` | Xóa hoặc rewrite |

### Sửa đổi nhỏ (thay class/style)

- Tất cả pages trong `src/pages/` — thay inline styles, thay styled-components
- Components dùng `#e65800` hoặc `#FF5F1F` → thay bằng token mới
- Components dùng Ant Design Icons → thay bằng Lucide (tùy chọn)

---

## 6. Rủi ro & Cách xử lý

| Rủi ro | Xác suất | Giải pháp |
|--------|----------|-----------|
| Ant Design component bị vỡ layout khi đổi token | Thấp | Design Token chỉ thay đổi visual, không ảnh hưởng logic. Test từng page |
| Xung đột Tailwind + Ant Design | Trung bình | Giữ Tailwind preflight disabled. Dùng Tailwind cho layout, Ant token cho component |
| Regression trên các trang phức tạp (Orders, Products) | Trung bình | Test manual từng page sau mỗi phase. Ưu tiên test Orders + Dashboard |
| Font Inter load chậm | Thấp | Dùng `font-display: swap`, preconnect |

---

## 7. Bắt đầu từ đâu?

**Bước 1 ngay bây giờ:** Tạo file `src/theme/index.ts` và apply vào `main.tsx`. Chỉ thay đổi `colorPrimary`, `borderRadius`, `fontFamily` — toàn bộ app đã trông khác ngay.

**Bước 2:** Redesign Sidebar — đây là phần tạo impact lớn nhất vì người dùng nhìn thấy nó ở mọi page.

**Bước 3:** Redesign Header — kết hợp breadcrumb vào header, thêm global search.

Sau 3 bước này (2-3 ngày), app đã trông hoàn toàn khác. Các phase còn lại là polish thêm.

---

## Tài liệu liên quan

- [Project Structure](../Foundation/Project_Structure.md) — Cấu trúc code
- [System Overview](../Foundation/System_Overview.md) — Tổng quan tính năng
- [Auth System](../Architecture/Auth_System.md) — Hệ thống phân quyền (ảnh hưởng sidebar menu)
