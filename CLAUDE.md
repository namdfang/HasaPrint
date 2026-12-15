# HasaPrint — Coding Rules

> Đọc file này trước khi code bất kỳ thứ gì. Tuân thủ 100% các quy tắc bên dưới.

---

## Định danh dự án — ĐỌC TRƯỚC TIÊN

- **Tên sản phẩm: HasaPrint.** Domain: `hasaprint.com` (API `api.hasaprint.com`, CDN `cdn.hasaprint.com`, email `no-reply@hasaprint.com` / `support@hasaprint.com`). Viết tắt thương hiệu: `HS` (mã đơn `HS_…`, SKU `HS-…`).
- **Nguồn gốc:** codebase này fork từ dự án cũ **PrintVerse** ngày 16/11/2026. HasaPrint là sản phẩm độc lập — dự án này **không còn là PrintVerse**. Thư mục trên máy có thể vẫn tên `PrintVerse`; đó chỉ là tên thư mục cũ.
- **Quy tắc đặt tên:** code, text giao diện và tài liệu mới luôn dùng "HasaPrint" / `hasaprint` / `HS`. Chữ "PrintVerse" / `printverse` / `PV` chỉ còn ở các mục trong "Danh sách giữ lại" bên dưới (và trong file Dropship/Stock); thấy chỗ khác là sót, đổi đi.
- **Tên đối tác tích hợp dùng mã:** hệ thống đẩy design/fulfillment = **Orbit** (`orbit`, env `ORBIT_*`), nhà máy kho Mỹ + nguồn Supplier Catalog = **Nexus** (`nexus`, env `NEXUS_*`). Không ghi tên thật, tên miền hay link của đối tác vào code, chữ giao diện, tài liệu, câu lỗi API hay file `.env*.example`; host chỉ nằm trong env thật của server (`ORBIT_BASE_URL`, `ORBIT_FUNDS_BASE_URL`, `NEXUS_BASE_URL`, `NEXUS_WEB_URL`, `NEXUS_IMAGE_HOSTS`).
- **Phạm vi tính năng:** HasaPrint **không dùng đơn Dropship và Stock**. Code của hai tính năng này (`apps/api/src/modules/{dropship-order,dropship-order-item,stock-order,stock-order-item}/`, hằng số/DTO riêng của chúng trong `packages/shared`, các trang Dropship/Stock bên web) còn trong repo nhưng là di sản — không sửa, không refactor, không mở rộng, trừ khi người dùng yêu cầu rõ.
- **Giao diện seller** đã được làm lại khác hẳn PrintVerse (phong cách apple.com, tông xanh — xong R0–R13). Design system gold/copper, Manrope/Fraunces của PrintVerse đã bỏ.
- **Tiến độ đổi tên:** xem `upgrate/hasaprint-rebrand-plan.md` (bảng tiến độ theo phase, các quyết định đã chốt). Trước khi làm việc đổi tên, đọc file đó.
- **Làm mới giao diện (phong cách apple.com, tông xanh, chỉ trang seller):** xem `upgrate/hasaprint-redesign-plan.md`. Trước khi sửa bất kỳ giao diện nào trong `apps/web`, đọc file đó (chỉ giữ cách hoạt động, không sửa API/store/quyền/route; không làm lại trang Admin/Manager; không sửa file Dropship/Stock).

### Danh sách giữ lại (tên cũ cố ý không đổi)

Chốt ở Phase 9 ngày 30/11/2026 (`upgrate/hasaprint-rebrand-plan.md`):

| Vị trí | Giá trị giữ lại | Lý do / khi nào đổi |
|---|---|---|
| `apps/web/src/constants/order.ts` (chỉ trang Import Dropship dùng) | `printversecdn.iamzic.com/printverse-dev/...` | URL ảnh mẫu thật trên bucket PrintVerse — đổi sau Phase 7D |
| `pages/orders/CreateOrder/LabelOrder/PlatformInfo.tsx` | `cdn.printverse.press/image/...` | URL icon thật — đổi sau Phase 7D |
| `packages/shared/enums/provider-code.ts` | `i.ibb.co/.../printverse.png` | URL logo provider thật — đổi khi có logo HasaPrint (Phase 6) |
| `apps/api/.env.development.example` | `AWS_S3_IMAGES_BUCKET_NAME=printverse-dev`, `LABEL_SERVICE_API_URL=https://testsv.printverse.press/...` | Bucket dev và dịch vụ label thật — đổi khi có hạ tầng riêng |
| Tool "PV → HS" (`PvToHsTool.tsx`, `ToolSettings.tsx`, `tool.dto.ts`, `Tools.md`) | chữ "PrintVerse" / `PV` chỉ **hệ nguồn** | Tool nhập đơn export từ PrintVerse vào HasaPrint — giữ vĩnh viễn |
| `apps/api/scripts/hasaprint-clean-cloned-db.js`, `hd.md` (khối dump/restore) | `printverse`, `PV-`, `PRINTVERSE` | Tên DB / giá trị của hệ nguồn cần để chuyển dữ liệu |
| `dropship-order.service.ts`, `stock-order.service.ts` | `thomffngoai@printverse.press`, prefix `PS_` | Dropship/Stock không dùng — không đụng |
| `apps/api/scripts/fix-order-*.js` | SKU `PV-...` | Script một lần cho đơn cũ của PrintVerse |
| `apps/web/src/assets/images/hasaprint-*.svg` | Logo HasaPrint **tạm** (vẽ bằng code) | Có logo chính thức thì ghi đè đúng tên file (xem `Design_System.md` §1) |
| `documents/Plans/*` (trừ 3 file vận hành), `documents/risks/*`, `documents/ShipBySeller.md`, `.impeccable/` | Toàn bộ | Tài liệu lịch sử, có ghi chú đầu file |
| `documents/FunctionDescription/Billing.md` | `quanlyprintverse@gmail.com` | Tài khoản nhận tiền thật của PrintVerse — chờ người dùng cho tài khoản HasaPrint |
| `documents/Architecture/GDrive_Image_CDN.md` | `printversecdn.iamzic.com` (env `CDN_URL`) | CDN R2/S3 thật đang chạy — đổi sau Phase 7D |
| `documents/datas/order-import-samples/*` | URL ảnh `printversecdn.iamzic.com/...` | File mẫu trỏ ảnh thật — đổi sau Phase 7D |
| `documents/datas/product-restore/restore-products.cjs` | DB `printverse` trong `MONGO_URI` mẫu | Script khôi phục sản phẩm từ DB hệ nguồn |
| `hd.md` (khối lấy dữ liệu), `documents/FunctionDescription/Scripts.md`, `Tools.md`, `README.md`, `Design_System.md` (tên file logo cũ) | "PrintVerse" | Nói về hệ nguồn / nguồn gốc fork — giữ vĩnh viễn |
| `cspell.json` | từ `printverse` | Tên cũ còn xuất hiện hợp lệ ở các mục trên |

---

## Documentation Rules — BẮT BUỘC, LÀ BƯỚC CUỐI CỦA MỌI TASK

> Task có thay đổi code trong `apps/` hoặc `packages/` được coi là CHƯA HOÀN THÀNH nếu chưa thực hiện checklist dưới đây. Đây là bước bắt buộc ngang hàng với việc code chạy được — không phải việc "làm sau".

Áp dụng cho **mọi thay đổi**: feature mới, sửa logic, fix bug, refactor, đổi config/hạ tầng, đổi UI/theme — **kể cả thay đổi nhỏ** (sửa style 1 component, đổi label, sửa 1 dòng logic). KHÔNG được tự đánh giá "thay đổi nhỏ nên không cần doc" rồi bỏ qua trong im lặng.

Checklist bắt buộc TRƯỚC KHI báo cáo hoàn thành:
1. Tra bảng mapping bên dưới để tìm file doc tương ứng với phần code vừa thay đổi.
2. Có file phù hợp → cập nhật trong CÙNG lần làm việc: mô tả behavior hiện tại, xoá phần đã lỗi thời.
3. Chưa có file phù hợp → tạo file mới trong đúng thư mục (`FunctionDescription/` cho chức năng, `Architecture/` cho kiến trúc/hạ tầng, `Plans/` cho kế hoạch triển khai) **và thêm dòng mapping mới vào bảng dưới đây**.
4. Nếu kết luận KHÔNG cần update doc (thay đổi không làm sai lệch bất kỳ mô tả nào trong doc hiện có) → PHẢI ghi rõ trong câu trả lời cuối cùng một dòng: `Doc: không cần update vì <lý do cụ thể>`. Bỏ qua mà không nói gì = vi phạm rule.

Doc viết ngắn gọn, mô tả hiện trạng (không viết dạng changelog), tiếng Việt hoặc English nhất quán theo file sẵn có.

### Mapping: File doc ↔ Chức năng

| File doc | Chức năng tương ứng |
|---|---|
| `Foundation/System_Overview.md` | Tổng quan hệ thống, tech stack, luồng nghiệp vụ chính |
| `Foundation/Project_Structure.md` | Cấu trúc monorepo, thư mục, workspace, alias |
| `Foundation/Glossary.md` | Thuật ngữ domain (order, variant, provider, fulfillment...) |
| `Architecture/Auth_System.md` | Auth, JWT, roles/permissions, guards, rate limit |
| `Architecture/C4_Model.md` | Sơ đồ kiến trúc tổng thể (C4) |
| `Architecture/Event_Driven.md` | RabbitMQ, BullMQ, message/event flow, background jobs |
| `Architecture/Infrastructure.md` | MongoDB, Redis, Docker, VPS, CDN/R2, backup |
| `Architecture/Design_System.md` | UI/UX: design tokens (màu, font), theme light/dark, shell/TopNav, shadcn hybrid, component conventions |
| `Architecture/GDrive_Image_CDN.md` | Proxy CDN link Google Drive khách → preview/thumb/original/metadata (`gimagecdn.iamzic.com`, env `GDRIVE_CDN_URL`), luồng lưu file id + `parseUrls`, hướng dẫn tái sử dụng cho dự án khác |
| `FunctionDescription/Dashboard.md` | Trang Overview (`/dashboard`): KPI, Order Growth, Order Status Mix donut, Top Selling (mockup ảnh), PeriodRangeBar |
| `FunctionDescription/AllOrders.md` | Orders: tạo/quản lý order, status flow, dropship, stock, issues, export |
| `FunctionDescription/LabelMerge.md` | Gộp label nhiều đơn thành 1 PDF (admin): job async RabbitMQ, upload R2, trang `/orders/label-merges`, cron cleanup 7 ngày |
| `FunctionDescription/OrderReview.md` | Soát đơn (proofing): chọn đơn Processing-trở-đi → modal full-screen soát design vs mockup từng item, 3 kết quả (Đi đơn/Chờ des/Cần sửa tay), field `reviewStatus` tách khỏi OrderStatus, tự đẩy in khi full Approved |
| `FunctionDescription/Billing.md` | Wallet/topup, payments, transactions, số dư |
| `FunctionDescription/Catalogs.md` | Products, categories, variants, product matching |
| `FunctionDescription/Pricing.md` | Pricing, commission, referrer |
| `FunctionDescription/Feedback.md` | Feedback của user |
| `FunctionDescription/Users.md` | User management: bảng/form user, seller info (shopName, sellerRemark, referrerId), create/update/export |
| `FunctionDescription/AboutUs.md` | Trang About Us (`/about-us`): tab header, hero, timeline, categories, stats, CTA |
| `Plans/deployment-ubuntu-vps.md` | Deploy VPS, PM2, nginx, migrate data |
| `Plans/white-label-clone-vps.md` | Clone dự án sang VPS thứ 2 độc lập (white-label): env cần tách riêng, migrate data VPS→VPS, rủi ro trùng side-effect (provider API/Telegram/SMTP), checklist branding |
| `Plans/cicd-github-actions-runner.md` | CI/CD |
| `Plans/partner-api-implementation.md`, `Plans/partner-public-api-plan.md` | Public/Partner API, API keys, webhooks, developer docs pages |
| `Plans/ui_redesign_plan.md`, `Plans/ui_transformation_v2.md` | Lịch sử kế hoạch redesign UI (chỉ tham khảo — hiện trạng UI ghi ở `Architecture/Design_System.md`) |
| `Plans/variation-refactor.md` | Kế hoạch cải tiến variation product: variant chỉ Color×Size, tách Print Side/Type Print/Shipping Method thành modifier, SKU public mới ẩn factory SKU, form import đơn mới |
| `Plans/order-review-proofing.md` | Kế hoạch triển khai tính năng Soát đơn (proofing) — tham khảo; hiện trạng ở `FunctionDescription/OrderReview.md` |
| `FunctionDescription/Scripts.md` | Scripts tiện ích chạy tay trong `apps/api/scripts/` (reset trạng thái soát/đẩy orbit, migrate, backup...) |
| `FunctionDescription/Tools.md` | Tab Tools (`/tools`): tool tiện ích (Price Check tính giá đơn theo externalId; PE → HS convert form PrintEra sang form Import Order; Cotik → HS convert file đơn Cotik sang form Import Order; PV → HS nhập đơn export từ PrintVerse; Hapix Clone clone sản phẩm hapixprint.com sang form Create Product; Nexus Clone clone sản phẩm nguồn Nexus (giá CNY÷6.7, Ship By Label/Seller, gợi ý + tạo category, chỉ SuperAdmin) sang form Create Product; Catalog Studio nhập bộ sản phẩm dựng từ ảnh phôi bằng skill `/them-san-pham` + `apps/api/scripts/catalog-studio/build.js`; API `tools/studio/*` cho nút "Dựng ảnh chuẩn" ở Edit Product, SuperAdmin), phân quyền hiển thị per-tool per-user (system-config `tool_visibility`), tab Settings cho SuperAdmin |
| `FunctionDescription/SupplierCatalog.md` | Tab Tools → Supplier Catalog (SuperAdmin): đồng bộ sản phẩm kho Mỹ của nhà cung cấp vào kho riêng (`supplierFactories/Listings/Groups`), tách tên + gộp nhóm theo mặt in/size, trục Factory `F<n> (bang)`, giá CNY÷6.7+$2.5, tỷ lệ giao 24h, gợi ý + tự tạo category, đẩy lên catalog (ẩn), `skuMap` tra factory SKU; quy tắc không lộ nguồn |
| `FunctionDescription/NexusIntegration.md` | Đẩy đơn ship-by-label sang nhà máy Nexus qua Open API (chỉ SuperAdmin), import đơn dán theo mã phôi Nexus (`nexus-import.service.ts`, thẻ «Dán đơn Nexus» ở trang Import, mã phôi đã tra lưu ở `nexusProductCodes`): module `apps/api/src/modules/nexus/`, env `NEXUS_*`, map SKU qua `skuMap` của Supplier Catalog, material + quickCreate + tạo đơn, thanh toán ví Nexus + tự tải label, cron đồng bộ 30 phút, collection `nexusOrders`, menu Nexus + chip trạng thái ở bảng Orders |
| `Plans/nexus-orders-dashboard.md` | Kế hoạch trang «Đơn Nexus» (SuperAdmin): đồng bộ toàn bộ đơn trên tài khoản Nexus (kể cả đơn đẩy tay) vào `nexusOrders`, trạng thái/tiến độ/tracking/label, cảnh báo đơn kẹt — chờ duyệt |
| `FunctionDescription/Notifications.md` | Gửi Telegram nội bộ (`UserService.sendNotification`): kênh Admin/User/Manager, điều kiện gửi theo `teleBotToken`/`teleChannelId`, quan hệ với chuông thông báo web (`NotificationEntity`) |
| `risks/security-audit-2026-04-03.md` | Audit bảo mật, risks |
| `upgrate/hasaprint-rebrand-plan.md` (ở gốc repo, ngoài `documents/`) | Kế hoạch và tiến độ đổi tên PrintVerse → HasaPrint |
| `upgrate/hasaprint-redesign-plan.md` (ở gốc repo, ngoài `documents/`) | Kế hoạch và tiến độ làm mới giao diện seller (phong cách apple.com, tông xanh, phase R0–R13) |

Chưa có doc (tạo mới khi đụng tới lần đầu): mail, trackings, employee/departments management, seed.

---

## Monorepo Structure

```
apps/
  api/        → NestJS + Fastify backend
  web/        → React + Vite frontend
packages/
  shared/     → Shared DTOs, enums, constants, Zod schemas (used by both FE & BE)
```

- **Package manager:** pnpm workspaces
- **Shared types:** Frontend và Backend cùng import từ `shared` package. Khi tạo mới DTO/enum/constant, đặt trong `packages/shared/`.

---

## Frontend Rules (apps/web)

### Tech Stack
- React 18 + TypeScript + Vite
- shadcn/ui + Radix primitives (`src/components/ui/`) — KHÔNG còn Ant Design (đã gỡ hoàn toàn 08/2026)
- Compat layer (`src/components/compat/`) — component mô phỏng API antd trên nền shadcn/Radix/TanStack; phần lớn code cũ import từ đây. Code MỚI: ưu tiên dùng shadcn trực tiếp; dùng compat khi cần API kiểu antd (Table, Select, DatePicker, Upload...)
- Tailwind CSS (layout, spacing, custom styles)
- i18next + react-i18next (đa ngôn ngữ EN/VI): chữ hiển thị mới dùng `t('key')`, thêm key vào cả `src/i18n/locales/en/<khu-vực>.json` và `vi/<khu-vực>.json`; lỗi zod ghi key i18n (chi tiết `Design_System.md` §4a)
- Zustand (state management)
- React Router v6 (lazy loading routes)
- Lucide React (icons)
- Framer Motion (page transitions only — KHÔNG thêm animation vào Modal, Popover, Dropdown, Tooltip vì Radix/shadcn đã có sẵn)
- sonner (toast — `toast.success/error/...`), react-hook-form + zod (forms), @tanstack/react-table v8 (tables, qua compat Table)

### Project Structure
```
src/
├── apis/          → Axios instance, callApi wrapper
├── assets/        → Images, icons, styles
├── components/    → Reusable UI components
├── constants/     → PATHS, CONFIG, routerConfig, status maps
├── hooks/         → Custom hooks (useDebounce, etc.)
├── layouts/       → MainLayout (Sidebar + Header + Content)
├── pages/         → Route-level page components
├── services/      → RepositoryRemote (API layer)
├── store/         → Zustand stores
├── theme/         → globals.css (CSS vars shadcn + design tokens + overrides)
├── types/         → TypeScript interfaces
└── utils/         → Helper functions
```

### Component Rules
- Functional components only. Dùng `function ComponentName()` hoặc `const ComponentName: React.FC<Props>`.
- Props type: interface với suffix `Props` (e.g., `FilterFormProps`).
- Default export cho page components, named export cho utilities.
- File naming: **PascalCase** cho components (e.g., `FilterForm.tsx`, `StatCard.tsx`).

### State Management
- Zustand stores với `persist` middleware cho data cần giữ qua sessions.
- Store interface naming: `[Name]Store` (e.g., `AuthStore`, `ThemeStore`).
- File naming: **camelCase** + suffix `Store` (e.g., `authStore.ts`).

### API Calls
- **Luôn** dùng `RepositoryRemote` — KHÔNG gọi axios trực tiếp.
- Service files ở `src/services/`, grouped by domain (auth, order, catalog...).
- URL format: `/${CONFIG.API_VERSION}/[endpoint]`.

### Error Handling
- **Mọi async operation** phải wrap trong `try-catch` với `handleAxiosError(error)`.
- KHÔNG dùng `console.log` cho errors trong production code.

### Styling
- **Tailwind** cho layout, spacing, colors, responsive.
- **shadcn CSS vars** (HSL `--primary/--background/--radius`... trong `globals.css`) cho component styling; component variant qua cva.
- **globals.css** cho CSS overrides mà Design Token không hỗ trợ.
- KHÔNG dùng styled-components.
- KHÔNG dùng inline styles trừ khi bắt buộc (e.g., dynamic values).
- Dark mode: dùng `dark:` prefix trong Tailwind classes.
- Color system (phong cách apple.com): primary = xanh `#0071E3` (`primary-*`, dark mode dùng `primary-400`), phụ = `sky-*` có sẵn của Tailwind, nền/chữ `surface-*`, `ink-*`; màu trạng thái theo bảng màu hệ thống (`#34C759`, `#FF9F0A`, `#FF3B30`, `#5E5CE6`...). KHÔNG dùng `copper-*` (chỉ còn cho file Dropship/Stock), không gradient vàng/đồng. Font: font hệ thống (`-apple-system`, fallback Inter); không dùng `font-display`, không nhúng SF Pro. Chi tiết token ở `documents/Architecture/Design_System.md`.

### Routing
- Mọi path phải define trong `constants/paths.ts` object `PATHS`.
- Lazy load page components trong `routerConfig.ts`.
- Permission check: dùng `validatePermission()` và `permissionMap`.

### Import Order
```typescript
// 1. React + third-party
import React, { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { toast } from 'sonner';

// 1a. Icon (Phosphor qua file trung gian, tên giữ kiểu lucide)
import { Search } from '@/components/icons';

// 1b. UI components (compat/shadcn)
import { Button, Table, type TablePaginationConfig } from '@/components/compat';
import { Input } from '@/components/ui/input';

// 2. Constants
import { PATHS } from '@/constants/paths';

// 3. Store
import { useAuthStore } from '@/store/authStore';

// 4. Services
import { RepositoryRemote } from '@/services';

// 5. Components
import FilterForm from '@/components/common/FilterForm';

// 6. Utils
import { handleAxiosError } from '@/utils';
```

### Icons
- **Bộ icon: Phosphor** (`@phosphor-icons/react` 2.1.10, MIT). **Luôn import từ `@/components/icons`**, không import thẳng `lucide-react` hay `@phosphor-icons/react` trong trang.
- `components/icons/index.tsx` xuất icon theo **tên lucide cũ** (vd `Search` → Phosphor `MagnifyingGlass`) nên props `size`, `className`, `color`, `strokeWidth` vẫn dùng như cũ; có thể truyền `weight` (`thin|light|regular|bold|fill|duotone`). Độ dày mặc định: `DEFAULT_ICON_WEIGHT` = `regular`. Kiểu `LucideIcon` cũng xuất từ file này.
- Thêm icon mới: thêm 1 dòng `export const TênLucide = wrap(TênPhosphorIcon, 'TênLucide')` + import tương ứng (tra tên ở phosphoricons.com, dùng tên có hậu tố `Icon`). Xem tất cả icon ở `/dev/ui` (chỉ có ở dev).
- Ngoại lệ: 17 file Dropship/Stock (`upgrate/hasaprint-redesign-plan.md` mục 3.3) vẫn import `lucide-react` — không sửa; vì vậy chưa gỡ `lucide-react`.
- Size mặc định: `size={16}` cho inline, `size={18}` cho menu, `size={20}` cho header.

### Animation
- Page transitions: Framer Motion `motion.div` trong MainLayout.
- CSS transitions: chỉ dùng `transition-*` Tailwind classes cho hover/focus.
- **KHÔNG** thêm CSS `animation` hoặc `@keyframes` cho overlay components (Dialog, Popover, Dropdown, Tooltip, Sheet) — Radix/shadcn (tailwindcss-animate) đã có animation riêng, thêm vào sẽ gây nhấp nháy.

### Form Handling
- Dùng **react-hook-form + zod**: schema zod + `useForm({ resolver: zodResolver(schema), defaultValues })`, type values qua `z.infer`.
- JSX: `<Form {...form}>` → `FormField/FormItem/FormLabel/FormControl/FormMessage` từ `@/components/ui/form`.
- Widget trong form: shadcn `Input` hoặc compat `Select/DatePicker/Upload/InputNumber...` bind qua `field.value/onChange`.
- Form chia sẻ instance giữa nhiều component: `FormProvider` + `useFormContext`; mảng động: `useFieldArray`.
- Mẫu chuẩn: `pages/login/index.tsx`, `pages/register/index.tsx`, cụm `pages/catalogs/productForm/`.

---

## Backend Rules (apps/api)

### Tech Stack
- NestJS + Fastify adapter
- MongoDB + Mongoose (ODM)
- Zod validation (DTOs qua `@anatine/zod-nestjs`)
- Winston logger
- Redis (caching via `RedisCacheService`)
- BullMQ (job queue)
- RabbitMQ (messaging)

### Module Structure
**Mỗi feature module BẮT BUỘC có đủ các file:**
```
modules/[feature]/
├── [feature].module.ts       → NestJS module
├── [feature].controller.ts   → HTTP endpoints
├── [feature].service.ts      → Business logic
├── [feature].repository.ts   → Data access
├── [feature].entity.ts       → Mongoose schema
└── [feature]-log.entity.ts   → (Optional) Audit log
```

- Folder/file naming: **kebab-case** (e.g., `dropship-order/`, `product-variant.service.ts`).
- Một controller per module.
- Entity name: **PascalCase** + suffix `Entity` (e.g., `UserEntity`, `OrderEntity`).

### Controller Rules
```typescript
@Get()
@Auth([RoleType.Admin])
@ApiOperation({ summary: 'Get all users' })
@HttpCode(HttpStatus.OK)
@ApiOkResponse({ type: GetUsersResDto })
async getUsers(
  @Query() getUsersDto: GetUsersDto,
  @AuthUser() user: UserDocument,
): Promise<GetUsersResDto> {
  this.logger.info({ message: JSON.stringify({ method: 'GET', url: '/users', userId: user._id }) });
  return { success: true, ...(await this.userService.getUsers(getUsersDto)) };
}
```

- **Logging BẮT BUỘC** ở mọi endpoint — dùng Winston `this.logger.info()`.
- Response format: `{ success: boolean, data, total?, message? }`.
- Dùng decorators: `@AuthUser()`, `@ClientIp()`, `@UserAgent()`, `@AccessToken()`.

### Auth & Guards
```typescript
@Auth(
  [RoleType.Admin, RoleType.Manager],   // roles
  [PermissionType.ViewProduct],          // permissions
  { public: false }                      // options
)
```
- `@Auth()` tự apply: AuthGuard → RateLimiterGuard → PermissionsGuard → RolesGuard.
- Public routes: `@Auth([], [], { public: true })`.
- Role/Permission types: import từ `shared` package.

### Entity/Schema Definition
```typescript
@DatabaseEntity({ collection: 'users' })
export class UserEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ ref: 'RoleEntity' })
  roleId: string;
}

export const UserSchema = SchemaFactory.createForClass(UserEntity);
UserSchema.virtual('role', { ref: 'RoleEntity', localField: 'roleId', foreignField: '_id', justOne: true });

export type UserDocument = HydratedDocument<UserEntity> & { role?: RoleDocument };
```

- References: string IDs với `@Prop({ ref: 'EntityName' })`, populate khi cần.
- Virtuals cho relationships.
- Document type: `HydratedDocument<Entity> & { virtual fields }`.

### DTO & Validation (Zod)
```typescript
// 1. Define Zod schema (trong shared package)
export const CreateUserZod = z.object({
  email: EmailZod,
  fullName: NameZod,
  password: PasswordZod,
});
export type CreateUser = z.infer<typeof CreateUserZod>;

// 2. Create DTO class (trong shared package)
export class CreateUserDto extends createZodDto(extendApi(CreateUserZod)) {}

// 3. Response DTO
export class CreateUserResDto extends createZodDto(extendApi(ResZod.extend({ data: UserZod }))) {}
```

- **Mọi endpoint** phải có Request DTO + Response DTO.
- KHÔNG dùng `any` type.
- Reuse Zod validators từ `shared/constants` (IDZod, NameZod, EmailZod, PriceZod...).

### Repository Pattern
```typescript
export class UserRepository extends DatabaseRepositoryAbstract<UserEntity, UserDocument> {
  constructor(@InjectModel(UserEntity.name) private readonly userModel: Model<UserEntity>) {
    super(userModel);
  }
}
```
- Mọi data access qua Repository — KHÔNG gọi Model trực tiếp trong Service.

### Error Handling
- Throw custom exceptions: `BadRequestException`, `NotFoundException`, etc.
- Câu lỗi mới mà seller/staff thấy trên web: thêm bản dịch vào `apps/web/src/i18n/apiErrors/vi.json` (câu tiếng Anh) hoặc `en.json` (câu tiếng Việt) — web dịch lỗi API theo từ điển này (`Design_System.md` §4a).
- Global filters tự handle response format.
- KHÔNG try-catch trong controller — để NestJS exception filters xử lý.

### Caching
- Redis cache cho read operations.
- Cache key format: `entity:${id}`.
- **Luôn invalidate cache** khi update/delete entity.

---

## Shared Package Rules (packages/shared)

### What goes here
- DTOs (Zod schemas + class DTOs)
- Enums (RoleType, Status, OrderStatus, PermissionType...)
- Constants (validation lengths, Zod validators)
- Types (PageQuery, PageRes, BaseEntity)

### What does NOT go here
- Business logic
- Framework-specific code (NestJS decorators, React components)
- Configuration

### Naming
- DTO files: `[feature].dto.ts`
- Enum files: `[name].enum.ts`
- Constant files: descriptive name (e.g., `validation.ts`)

---

## General Rules

### TypeScript
- **Strict mode** — no `any` type trừ khi thật sự cần thiết.
- Dùng `import type { }` cho type-only imports.
- Interface naming: PascalCase, mô tả rõ ràng (e.g., `GetUsersResDto`, `FilterFormProps`).
- Enum pattern: `const` object with `as const` assertion.

### Git
- Commit message: English, concise, bắt đầu bằng verb (add, fix, update, remove, refactor).
- KHÔNG commit files chứa secrets (.env, credentials).

### Code Quality
- KHÔNG để `console.log` trong production code (dùng logger ở backend).
- KHÔNG tạo file mới nếu có thể edit file hiện tại.
- KHÔNG thêm comments/docstrings cho code self-explanatory.
- KHÔNG thêm error handling cho scenarios không thể xảy ra.
- KHÔNG tạo abstractions cho operations chỉ dùng 1 lần.

