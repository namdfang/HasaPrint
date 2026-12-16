# Pricing Management — Function Description

> **Folder BE:** `apps/api/src/modules/pricing/`
> **Folder FE:** `apps/web/src/pages/pricing/`, `apps/web/src/components/pricing/`
> **Route chính:** `/pricing`

---

## 1. Overview

Module **Pricing** cho phép Admin quản lý giá linh hoạt theo nhóm khách hàng (Price Group) và giá riêng từng customer (Customer Price Override). Khi tạo đơn hàng, hệ thống tự động resolve giá theo thứ tự ưu tiên:

```
1. Customer Price Override  (per-user, per-variant)   ← Cao nhất
2. Price Group Item         (per-group, per-variant)
3. Default variant.price                               ← Mặc định
```

> **Lưu ý (mô hình variant Color × Size):** `resolvePrice` chỉ resolve **giá base** của variant (Color × Size) theo user. Các trục tách khỏi variant — Print Side / Type Print / Shipping Method — cộng thêm bằng **modifier cấp product** (`product.modifiers`). Từ nay các modifier này **có thể override riêng theo user hoặc theo price group** (xem §8). Giá cuối = `resolveModifiers(user, product)` overlay lên `product.modifiers` rồi `resolvePrice(user, variant).price + printSideDelta + printTypeDelta` (ship theo shippingMethod). Vì variant giờ chỉ Color × Size nên số dòng pricing giảm nhiều; UI pricing hiển thị **SKU public** (`variant.sku`), không lộ factory SKU. Xem `Catalogs.md` §6.0.

---

## 2. Cấu trúc Files

### Backend

```
modules/pricing/
├── pricing.module.ts              → NestJS module definition
├── pricing.controller.ts          → 16 REST endpoints
├── pricing.service.ts             → Business logic + resolvePrice() core
├── price-group.entity.ts          → Mongoose schema: price_groups collection
├── price-group.repository.ts      → Data access cho PriceGroup
├── price-group-item.entity.ts     → Mongoose schema: price_group_items collection
├── price-group-item.repository.ts → Data access cho PriceGroupItem
├── customer-price.entity.ts       → Mongoose schema: customer_prices collection
├── customer-price.repository.ts   → Data access cho CustomerPrice
├── modifier-price.entity.ts       → Mongoose schema: modifier_prices collection (override modifier theo owner × product)
└── modifier-price.repository.ts   → Data access cho ModifierPrice
```

### Frontend

```
pages/pricing/
├── index.tsx                      → Trang chính: Tabs Price Groups / Customer Overrides
├── PriceGroupTab.tsx              → Tab 1: CRUD Price Groups
└── CustomerOverrideTab.tsx        → Tab 2: Quản lý customer overrides

components/pricing/
├── PriceGroupTable.tsx            → Bảng price groups (expandable row → items)
├── PriceGroupFormModal.tsx        → Modal tạo/sửa price group
├── PriceGroupItemTable.tsx        → Bảng variant prices trong 1 group + nút "Modifier Prices"
├── SelectVariantModal.tsx         → Modal chọn product → provider → variants + set giá (dùng chung cho Price Group & Customer Override)
├── CustomerPriceTable.tsx         → Bảng customer overrides phân cấp (User → Product → Variant) với inline editing + nút "Modifiers" mỗi user
├── ModifierPriceEditor.tsx        → Form chỉnh delta Print Side/Type + phí Customer/Factory Label theo product (presentational)
└── ModifierPriceModal.tsx         → Modal chọn product → override modifier (dùng chung scope customer/group)

components/users/
└── UserPricingDrawer.tsx          → Drawer pricing trong Users table
```

### Shared

```
packages/shared/dtos/pricing.dto.ts → Zod schemas + DTO classes
```

---

## 3. Data Model

### 3.1 Price Group (`price_groups`)

| Field | Type | Mô tả |
|-------|------|-------|
| `name` | string | Tên nhóm giá (VIP, Gold, Silver...) |
| `code` | string | Mã nhóm, unique, uppercase |
| `description` | string? | Mô tả nhóm |
| `status` | Status | Active / Inactive |

**Indexes:** `{ name: 1 }`, `{ code: 1 }` (unique)

### 3.2 Price Group Item (`price_group_items`)

| Field | Type | Mô tả |
|-------|------|-------|
| `priceGroupId` | ref → PriceGroup | Thuộc nhóm giá nào |
| `variantId` | ref → ProductVariant | Variant nào |
| `productId` | ref → Product | Product nào (denormalized) |
| `providerId` | ref → Provider? | Nhà cung cấp nào (denormalized) |
| `price` | number | Giá nhóm |
| `shippingFee` | number? | Phí ship override |
| `extraItemFee` | number? | Phí item thêm override |

**Indexes:** `{ priceGroupId: 1, variantId: 1 }` (unique compound), `{ priceGroupId: 1, productId: 1 }`

### 3.3 Customer Price Override (`customer_prices`)

| Field | Type | Mô tả |
|-------|------|-------|
| `userId` | ref → User | Customer nào |
| `variantId` | ref → ProductVariant | Variant nào |
| `productId` | ref → Product | Product nào (denormalized) |
| `providerId` | ref → Provider? | Nhà cung cấp nào (denormalized) |
| `price` | number | Giá riêng cho customer |
| `shippingFee` | number? | Phí ship override |
| `extraItemFee` | number? | Phí item thêm override |
| `note` | string? | Ghi chú |

**Indexes:** `{ userId: 1, variantId: 1 }` (unique compound), `{ userId: 1, productId: 1 }`, `{ variantId: 1 }`

### 3.4 Modifier Price Override (`modifier_prices`)

Override giá modifier theo owner × product. Xem chi tiết §8.

| Field | Type | Mô tả |
|-------|------|-------|
| `scope` | `'customer' \| 'group'` | Loại owner |
| `ownerId` | ref (User hoặc PriceGroup) | userId hoặc priceGroupId |
| `productId` | ref → Product | Product nào |
| `modifiers` | `{ printSide?[], printType?[], shippingMethod?[] }` | Chỉ chứa `name` được override |

**Indexes:** `{ scope: 1, ownerId: 1, productId: 1 }` (unique compound)

### 3.5 User Entity (mở rộng)

Thêm field `priceGroupIds` (array ref → PriceGroup) vào `UserEntity` để gán user vào **nhiều nhóm giá**. Khi resolve giá, nếu user thuộc nhiều group, hệ thống chọn **giá thấp nhất** từ các group.

---

## 4. Trang Pricing Management

**Route:** `/pricing`

### Layout

```
BreadCrumb: Home > Pricing Management
SectionTitle: "Pricing Management"
┌──────────────────────┬────────────────────────┐
│  Tab: Price Groups   │  Tab: Customer Overrides│
└──────────────────────┴────────────────────────┘
(Tab content)
```

### 4.1 Tab: Price Groups

#### Luồng hoạt động

```
Admin truy cập /pricing → Tab "Price Groups"
  → fetchPriceGroups() lấy danh sách groups
  → Render: Search bar + Create button → PriceGroupTable
  → Click expand row → hiển thị PriceGroupItemTable (variant prices trong group)
```

#### Bộ lọc

| Filter | Mô tả |
|--------|-------|
| Search | Tìm theo name hoặc code |

#### Chức năng

- **Tạo Price Group**: Nút "Create Group" → PriceGroupFormModal (name, code, description)
- **Sửa Price Group**: Dropdown menu → Edit → PriceGroupFormModal
- **Xóa Price Group**: Dropdown menu → Delete (kiểm tra nếu còn user đang gán thì báo lỗi)
- **Expand row**: Click chevron → hiển thị bảng variant prices trong group
- **Thêm variant prices**: Nút "Add Variant Prices" → SelectVariantModal
  - Chọn Product → hiển thị danh sách providers (Segmented tabs nếu nhiều provider)
  - Chọn Provider → hiển thị bảng variants của provider đó
  - **Batch Edit**: Nhập price/shippingFee/extraItemFee → "Apply to Selected" áp dụng cho các variants đã chọn
  - Checkbox chọn variants + nhập giá mới cho từng variant (inline InputNumber)
  - Submit → bulk upsert vào group (kèm providerId)
- **Xóa variant price**: Nút Trash → confirm → xóa item khỏi group

#### Bảng Price Group

| Column | Mô tả |
|--------|-------|
| Name | Tên nhóm giá |
| Code | Mã nhóm (Tag blue) |
| Description | Mô tả |
| Users | Số user đang thuộc group |
| Items | Số variant prices đã set |
| Status | Active / Inactive (Tag) |
| Updated | Ngày cập nhật |
| Actions | Dropdown: Edit, Delete |

#### Bảng Price Group Items (expandable)

| Column | Mô tả |
|--------|-------|
| Product | Tên product |
| Provider | Tên nhà cung cấp |
| Variant | Tên variant + options (Tags) |
| Default Price | Giá gốc variant (gray) |
| Group Price | Giá nhóm (green, bold) |
| Shipping | Phí ship override |
| Extra Item | Phí item thêm override |
| Action | Nút xóa |

### 4.2 Tab: Customer Overrides

#### Luồng hoạt động

```
Admin chọn Tab "Customer Overrides"
  → fetchCustomerPrices() lấy tất cả overrides (limit=500)
  → Group theo User → Product → Variant trên frontend
  → Render: Filter by customer + Add Override button → CustomerPriceTable (hierarchical)
```

#### Bộ lọc

| Filter | Mô tả |
|--------|-------|
| Customer | Dropdown chọn user (search by name/email) |

#### Chức năng

- **Thêm Override (top-level)**: Nút "Add Override" → Modal chọn Customer → SelectVariantModal
  - Bước 1: Chọn Customer trong modal nhỏ → nhấn "Continue"
  - Bước 2: SelectVariantModal mở ra → Chọn Product → Provider (Segmented tabs) → Variants table
  - Inline InputNumber cho price/shippingFee/extraItemFee + Batch Edit
  - Submit → bulk upsert customer prices (kèm userId, providerId)
- **Thêm Override (per-user)**: Nút "Add Prices" trên hàng user trong bảng → mở SelectVariantModal trực tiếp cho user đó
- **Sửa giá inline**: Thay đổi price/shippingFee/extraItemFee trực tiếp trong bảng variant → icon Save xuất hiện → click Save → upsert
- **Xóa Override**: Nút Trash → confirm → xóa

#### Bảng Customer Prices (Hierarchical Expandable)

**Level 1 — User rows:**

| Column | Mô tả |
|--------|-------|
| Customer | Tên + email |
| Products | Số product có override (Tag) |
| Overrides | Tổng số override (Tag blue) |
| Action | Nút "Add Prices" |

**Level 2 — Product rows (expand từ User):**

| Column | Mô tả |
|--------|-------|
| Product | Tên product |
| Variants | Số variant có override (Tag) |

**Level 3 — Variant rows (expand từ Product, inline editing):**

| Column | Mô tả |
|--------|-------|
| Provider | Tên nhà cung cấp |
| Variant | Tên variant + options (Tags) |
| SKU | Mã SKU |
| Default | Giá gốc variant (gray) |
| Override Price | InputNumber — giá override (editable) |
| Shipping | InputNumber — phí ship (editable) |
| Extra Item | InputNumber — phí item thêm (editable) |
| Actions | Save (khi có thay đổi), Delete |

---

## 5. User Pricing Drawer

**Truy cập:** Users table → Dropdown menu → "Pricing"

### Layout

```
Drawer (right, 680px width):
  Title: User name + email
  ┌──────────────────────────────────────────┐
  │ Price Group: [Select dropdown ▾]         │
  │ Description of selected group            │
  ├──────────────────────────────────────────┤
  │ Customer Price Overrides (count)         │
  │ [+ Add Override]                         │
  │ ┌────────┬────────┬───────┬─────┬──────┐ │
  │ │Product │Variant │Default│Price│Action│ │
  │ └────────┴────────┴───────┴─────┴──────┘ │
  ├──────────────────────────────────────────┤
  │ Price Resolution Priority:               │
  │ 1. Customer Override                     │
  │ 2. Price Group                           │
  │ 3. Default variant price                 │
  └──────────────────────────────────────────┘
```

### Chức năng

- **Gán Price Groups**: Multi-select dropdown → chọn nhiều groups → auto save vào user.priceGroupIds qua API `/pricing/users/:userId/groups`
- **Bỏ Price Groups**: Clear dropdown → set priceGroupIds = []
- **Thêm Override**: Nút "Add Override" → SelectVariantModal (bulk select variants + set giá, auto gắn userId)
- **Xóa Override**: Nút Trash → confirm → xóa

---

## 6. Price Resolution (Core Logic)

### Luồng resolve giá

```
resolvePrice(userId, variantId)
  │
  ├── Check Redis cache (key: pricing:{userId}:{variantId})
  │   └── Hit → return cached result
  │
  ├── Step 1: Query customer_prices (userId + variantId)
  │   └── Found → return { price, source: 'customer_override' }
  │
  ├── Step 2: Get user.priceGroupIds → Query price_group_items (groupIds + variantId) → pick lowest price
  │   └── Found → return { price, source: 'price_group' }
  │
  └── Step 3: Get variant.price (default)
      └── return { price, source: 'default' }
```

### Redis Cache Strategy

| Key pattern | TTL | Invalidate khi |
|-------------|-----|----------------|
| `pricing:{userId}:{variantId}` | 1 hour | Update/delete customer price, Update/delete group item (nếu user thuộc group), Thay đổi user.priceGroupIds |

### Guest Resolution (khách chưa đăng nhập)

3 endpoint `POST /pricing/resolve|resolve-modifiers|resolve-ranges` mở `@Auth([], [], { public: true })`. Không có user → controller đọc system-config `guest_price_group_id` (`getGuestGroupIds()`, card "Guest Pricing" ở Settings) rồi gọi `resolvePrices/resolveModifiers/resolvePriceRanges('', ids, guestGroupIds)`: `userId` rỗng = khách → bỏ qua customer override, chỉ dùng price group của guest (chưa set = giá base của variant/product). Kết quả của khách **không cache** (tránh lệch khi admin đổi group hoặc giá trong group). Có JWT → hành vi cũ (customer override > price group của user > default, Admin/Manager được truyền `userId` để xem trước).

### Batch Resolution

`resolvePrices(userId, variantIds[])` — resolve nhiều variants cùng lúc, dùng khi tạo order.

### Modifier Resolution

`resolveModifiers(userId, productIds[])` → `Record<productId, ModifierOverride>`. Overlay theo thứ tự **Customer override > Group override (nhiều group → lấy delta/phí thấp nhất) > default (`product.modifiers`)**, resolve theo từng `name`. Chỉ trả về các `name` được override; caller merge lên `product.modifiers`.

**Lọc theo base:** `resolveModifiers` chỉ trả `name` **còn tồn tại trong `product.modifiers` mặc định** — row `modifier_prices` cũ có thể chứa name đã bị xoá/đổi trên product (vd printSide `Blank/Front/Back/2 Side` từ scheme đặt tên trước variation-refactor), không được lộ ra seller. Các điểm merge (`order.service.applyModifierOverride`, FE `ProductDetail.mergeModifiers`) cũng chỉ **thay** name đã có trong base, không thêm name lạ. Dọn hẳn data gốc: script `clean-stale-modifier-prices.js` (Scripts.md).

### Price Range Resolution (list catalog)

`resolvePriceRanges(userId, productIds[])` → `[{ productId, minPrice, maxPrice }]` — khoảng giá min–max qua các variant của product theo user (mỗi variant: customer override > group item thấp nhất > `variant.price`). **Chỉ trả product có override chạm tới**; product không có → FE giữ `minPrice`/`maxPrice` mặc định của product. Endpoint `POST /pricing/resolve-ranges` (`@Auth()`, Admin/Manager truyền được `userId` để xem theo user khác). FE `pages/catalogs/index.tsx` gọi sau khi tải list rồi overlay lên `ProductGalleryCard` → cột FROM/UP TO trên card hiển thị đúng giá theo user.

**Dùng ở preview import đơn:** `product-variant.service.getProductVariantsByCodes` (endpoint validate SKU/code khi import) ngoài resolve giá base theo user, nay còn `resolveModifiers(userId, productIds)` rồi **merge lên `product.modifiers`** (mergeByName) → gắn `modifiers` (effective) vào từng variant trả về. Nhờ đó `PreviewOrders.tsx` tính được delta Print Side/Type Print + phí Ship By và cột Total tạm tính (xem `AllOrders.md` §12). Response không strip field lạ nên `modifiers` truyền thẳng như `productName`/`image`/`defaultPrice`.

**Giá đơn theo loại ship (12/2026, `order.service.processLineItems`):** **Customer Label** (đơn có label) = Σ giá base × qty (+ label fee, hiện 0). **Factory Label / seller shipping** (đơn không có label, `shippingType = Normal`) = Σ giá base × qty + **phí ship của món đầu** + **extraItemFee cho mỗi món còn lại** (món thứ 2 trở đi, tính cả các món sau trong cùng dòng). Giá base = giá variant (đã resolve theo user/group) + delta Print Side/Type Print — **không** trừ phí ship ra khỏi giá. Món đầu = dòng có phí ship cao nhất (đơn nhiều sản phẩm khác nhau); đơn lưu `shippingFee` của món đó, `extraItemFee` tổng, line item lưu `extraItemFee` của dòng. Phí ship/món: modifier Factory Label (sau override theo user/group) > `variant.shippingFee` > `product.shippingFee`. extraItemFee/món: modifier Factory Label `extraItemFee` (override theo user/group, 0 = miễn) > `variant.extraItemFee` > `product.extraItemFee` > 0; ở variant/product, 0 coi là chưa cấu hình nên đi tiếp xuống cấp dưới. Ví dụ áo $6, ship $6, extra $1: 1 áo = $12, 2 áo = $19, 3 áo = $26. Áp cho mọi đường tạo đơn (manual, import/paste, partner API). Path edit/match order không tính lại phí ship.

Ở `order.service.createOrder` (path tạo đơn thật, gồm cả import/paste vì import gọi `createOrder`), `processLineItems`: sau khi resolve giá base variant, gọi `resolveModifiers` rồi `applyModifierOverride` overlay lên `product.modifiers` in-memory → delta/phí ship tự thành giá theo user. **Lưu ý:** `findProducts` phải `select` cả field `modifiers` (đã bổ sung) — trước đây thiếu nên cả modifier mặc định lẫn override đều bị bỏ khi tính đơn. Việc match theo `name`: `lineItem.printSide/printType/shippingMethod` so với tên modifier (no print/1 side/2 side, DTG/DTF/Embroidery, Customer Label/Factory Label — tên cũ Ship By Label/Seller được `normalizeProductShippingMethod` đổi sang tên mới) **không phân biệt hoa/thường, gộp khoảng trắng** (`findModifierByName` — paste `1 Side`/`dtf`/`customer label` vẫn ăn delta/phí); giá trị lưu vào lineItem được **chuẩn hoá về đúng name trên `product.modifiers`**. FE preview import (`PreviewOrders.priceInfo`) match cùng luật (`sameModName`). Path **edit order** hiện không cộng modifier delta (kể cả mặc định) nên không áp modifier override. Modifier override **không cache riêng**; khi upsert/delete sẽ invalidate cache giá base của owner (user, hoặc tất cả user trong group).

---

## 7. API Endpoints

### Price Groups

| Method | Endpoint | Auth | Mô tả |
|--------|----------|------|-------|
| GET | `/v1/pricing/groups` | Admin | Danh sách price groups (phân trang, search) |
| POST | `/v1/pricing/groups` | Admin | Tạo price group |
| PATCH | `/v1/pricing/groups/:id` | Admin | Sửa price group |
| DELETE | `/v1/pricing/groups/:id` | Admin | Xóa price group (kiểm tra user count) |

### Price Group Items

| Method | Endpoint | Auth | Mô tả |
|--------|----------|------|-------|
| GET | `/v1/pricing/groups/:groupId/items` | Admin | Danh sách variant prices trong group |
| POST | `/v1/pricing/groups/:groupId/items` | Admin | Bulk upsert variant prices (max 500) |
| DELETE | `/v1/pricing/groups/:groupId/items/:itemId` | Admin | Xóa 1 variant price khỏi group |

### Customer Price Overrides

| Method | Endpoint | Auth | Mô tả |
|--------|----------|------|-------|
| GET | `/v1/pricing/customer-prices` | Admin | Danh sách overrides (filter by userId, productId) |
| POST | `/v1/pricing/customer-prices` | Admin | Upsert 1 override (user + variant) |
| POST | `/v1/pricing/customer-prices/bulk` | Admin | Bulk upsert overrides (max 500) |
| DELETE | `/v1/pricing/customer-prices/:id` | Admin | Xóa 1 override |

### Modifier Price Overrides

| Method | Endpoint | Auth | Mô tả |
|--------|----------|------|-------|
| GET | `/v1/pricing/modifier-prices` | Admin | Danh sách override (filter by scope, ownerId, productId) |
| POST | `/v1/pricing/modifier-prices` | Admin | Upsert 1 override (scope + ownerId + productId) |
| POST | `/v1/pricing/modifier-prices/bulk` | Admin | Bulk upsert (max 500) |
| DELETE | `/v1/pricing/modifier-prices/:id` | Admin | Xóa 1 override (revert về default) |

### User-Group Assignment

| Method | Endpoint | Auth | Mô tả |
|--------|----------|------|-------|
| GET | `/v1/pricing/users/:userId/groups` | Admin, Manager | Lấy danh sách price groups của user |
| POST | `/v1/pricing/users/:userId/groups` | Admin, Manager | Gán price groups cho user (body: `{ groupIds: [] }`) |

### Price Resolution

| Method | Endpoint | Auth | Mô tả |
|--------|----------|------|-------|
| POST | `/v1/pricing/resolve` | Authenticated | Resolve giá base cho list variantIds (current user; Admin/Manager có thể truyền `userId`) |
| POST | `/v1/pricing/resolve-modifiers` | Authenticated | Resolve modifier override cho list productIds (current user; Admin/Manager có thể truyền `userId`) |

---

## 8. Modifier Price Override (per owner × product)

Override giá **modifier** (Print Side/Type delta, Customer/Factory Label phí) riêng theo **user** hoặc **price group**, theo từng **product**. Modifier là cấp product nên override lưu theo cặp `(scope, ownerId, productId)`.

### Collection `modifier_prices`

| Field | Kiểu | Ghi chú |
|-------|------|---------|
| `scope` | `'customer' \| 'group'` | `customer` → `ownerId` là userId; `group` → `ownerId` là priceGroupId |
| `ownerId` | string (ID) | userId hoặc priceGroupId |
| `productId` | string (ID, ref Product) | |
| `modifiers` | `{ printSide?[], printType?[], shippingMethod?[] }` | Mirror `Product.modifiers`; chỉ chứa `name` được override |

Unique index `{ scope, ownerId, productId }`. DTO ở `packages/shared/dtos/pricing.dto.ts` (`ModifierOverrideZod`, `UpsertModifierPriceZod`...), tái dùng `PriceModifierZod`/`ShippingModifierZod` từ `product.dto.ts` (delta/phí `min(0)`, không cho âm).

### Resolve & áp vào order

Xem §6 "Modifier Resolution": `resolveModifiers` overlay Customer > Group(min) > default rồi `applyModifierOverride` gán lên `product.modifiers` in-memory ngay trong `createOrder`.

### UI

- **Customer Overrides tab**: nút **"Modifier Prices"** (chọn user trước) + nút **"Modifiers"** ở mỗi dòng user → mở `ModifierPriceModal` (scope `customer`).
- **Price Group** (expandable row): nút **"Modifier Prices"** trong `PriceGroupItemTable` → `ModifierPriceModal` (scope `group`).
- `ModifierPriceModal`: chọn product → hiện `ModifierPriceEditor` (prefill = override hiện có ?? default của product), Lưu = upsert, "Reset về mặc định" = xoá record. Đầu modal có **danh sách sản phẩm đã override** (sửa/xoá nhanh); sau khi Lưu modal không đóng, refresh tại chỗ để verify.
- **Trang chi tiết product** (`pages/catalogs/products/ProductDetail.tsx`): gọi `resolve` (giá base) + `resolve-modifiers` (delta/phí ship) theo **user đang đăng nhập**; Admin/Manager có selector **"Xem giá theo customer"** để preview giá của 1 user cụ thể (truyền `userId` vào cả 2 endpoint). Giá hiển thị = base resolve + delta modifier đã overlay override; strikethrough = giá gốc (base + modifier mặc định).

---

## 9. Edge Cases

| Case | Xử lý |
|------|--------|
| Xóa Price Group đang có user | Báo lỗi: "Cannot delete: X users are assigned to this group" |
| Duplicate group code/name | Báo lỗi: "Price group code or name already exists" |
| Upsert customer price đã tồn tại | Update giá mới (upsert by userId + variantId) |
| Variant không tồn tại khi resolve | Throw NotFoundException |
| Đơn hàng đã tạo, giá thay đổi sau | Không ảnh hưởng — giá đã snapshot vào lineItem.basePrice |
| User đổi Price Group | Cache invalidated tự động |
| Product không có modifier khi override | Editor báo "chưa cấu hình modifier", không lưu được |
| Modifier override chỉ 1 phần name | Name không override fallback về `product.modifiers` mặc định |

---

## 10. Liên kết với module khác

| Module | Liên kết |
|--------|----------|
| **User** | `user.priceGroupIds` array ref → PriceGroup, virtual `priceGroups` (many-to-many) |
| **User UI** | UsersTable dropdown → "Pricing" → UserPricingDrawer |
| **Order** | `processLineItems()` gọi `pricingService.resolvePrice()` để lấy giá thực |
| **Product Variant** | Nguồn giá mặc định (fallback) |
| **Redis Cache** | Cache resolved prices với TTL 1 hour |
