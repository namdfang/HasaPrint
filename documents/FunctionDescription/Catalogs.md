# Catalogs (Products) — Function Description

> **Folder:** `apps/web/src/pages/catalogs/`
> **Route chính:** `/catalog`, `/products/*`

---

## 1. Overview

Module **Catalogs** quản lý toàn bộ sản phẩm trong hệ thống HasaPrint: danh sách sản phẩm, tạo/sửa/xóa sản phẩm, quản lý variants, gán provider, match sản phẩm với đơn hàng, và nhân bản đơn hàng.

**Bắt buộc đăng nhập**: `/catalog` + `/product/:id/:title` giờ yêu cầu login như mọi trang khác trong hệ thống — FE `PrivateRoute` (`App.tsx`) không còn whitelist 2 path này (chỉ `/about-us` còn public); khách chưa login bị `Navigate` sang `/login`. BE siết tương ứng: `GET /products`, `GET /products/detail/:id`, `GET /categories`, `GET /categories/all`, `POST /pricing/resolve|resolve-modifiers|resolve-ranges` đổi từ `public: true`/không guard sang `@Auth()` (yêu cầu JWT hợp lệ, không giới hạn role cụ thể).

**Guest Catalog / Guest Pricing (khách chưa đăng nhập xem được catalog)**: web `PrivateRoute` cho khách vào `/catalog` và `/product/:id/:title` (cùng `/about-us`). API mở public (`@Auth([], [], { public: true })`, `@AuthUser()` trả `undefined` cho khách): `GET /products`, `GET /products/category-counts`, `GET /products/detail/:productId`, `GET /categories/all`. Khách **luôn** bị ép bỏ hàng hidden (không tin `isHidden` từ query, mở thẳng detail hàng hidden → lỗi), xem các trường như seller (không có trường chỉ dành cho admin). Phạm vi sản phẩm theo system-config `guest_visible_product_ids` (rỗng = toàn bộ catalog) — card "Guest Catalog" ở Settings. Giá cho khách theo `guest_price_group_id` (card "Guest Pricing"), xem `Pricing.md` mục Guest Resolution. Các API khác (orders, artworks…) vẫn bắt JWT.

---

## 2. Cấu trúc Pages

```
pages/catalogs/
├── index.tsx                    → Trang danh sách sản phẩm (Catalog)
├── products/
│   ├── index.tsx                → Product Manager (admin table view)
│   ├── ProductDetail.tsx        → Chi tiết sản phẩm (customer-facing)
│   ├── ProductMatch.tsx         → Match sản phẩm với đơn hàng
│   └── ProductDuplicate.tsx     → Nhân bản đơn hàng
└── productForm/
    ├── index.tsx                → Form tạo/sửa sản phẩm (orchestrator)
    ├── BasicInformation.tsx     → Tab: Thông tin cơ bản
    ├── ProductDetail.tsx        → Tab: Mô tả & thông số
    ├── SalesInformation.tsx     → Tab: Bảng variants & giá
    ├── Providers.tsx            → Tab: Quản lý providers
    ├── variationItem.tsx        → Component variant option
    ├── BatchEdit.tsx            → Sửa hàng loạt variants
    ├── SelectProviderModal.tsx  → Modal chọn provider
    ├── EditStockQuantity.tsx    → Modal sửa số lượng tồn kho
    └── ViewLogs.tsx             → Modal xem lịch sử thay đổi variant
```

---

## 3. Trang danh sách sản phẩm (Catalog)

**File:** `pages/catalogs/index.tsx`
**Route:** `/catalog`

### Luồng hoạt động

```
User truy cập /catalog
  → handleGetAllCategories() → buildCategoryTree() (utils/category.ts): cây tối đa 3 cấp, anh em xếp theo createdAt tăng dần (thứ tự tạo)
  → fetchGetAllProduct() lấy sản phẩm theo filter (debounce search 500ms)
  → Render: hàng nút quản trị → Hero tìm kiếm → Tiêu đề "Browse the catalog" → [Cột lọc | Thanh kết quả + Product grid]
```

### Layout (R14 — mượn bố cục catalog POD, giữ tông xanh Apple)

- **Hàng nút quản trị** (chỉ hiện khi có quyền): Export all / Export filtered (Admin, SuperAdmin, Logistics, Accountant), New product (Admin/SuperAdmin) — căn phải trên cùng.
- **Hero tìm kiếm**: khối bo 28px nền `gradient-brand-soft` (dark: `surface-raised`) có 2 vệt sáng xanh mờ ở góc; dòng nhỏ in hoa "HasaPrint catalog", tiêu đề 32/48/56px, câu mô tả kèm tổng số sản phẩm; ô Search lớn (cao 56px, pill, debounce 500ms — không có nút bấm); hàng chip **Popular** = 4 danh mục cha đầu tiên (bấm = chọn category).
- **Tiêu đề khu danh sách**: dòng nhỏ "All products" + "Browse the catalog" 28/40px, câu phụ bên phải.
- **Cột lọc trái (≥ lg, 240px, dính khi cuộn)**: thẻ "Filter catalog" → mục CATEGORIES: `All products` (kèm badge tổng khi đang chọn), ngay dưới là **🔥 Bestseller** (icon `Flame` đặc màu cam `#FF6B00` + badge số; chỉ hiện khi có ≥ 1 sản phẩm bestseller trong phạm vi user hoặc đang chọn), các danh mục gốc (nút mũi tên riêng để xổ/thu nhánh mà không lọc; gốc thuộc nhánh đang chọn luôn xổ). **Mọi dòng (All products, gốc, cấp 2, cấp 3) có badge số sản phẩm**, hiện sẵn kể cả khi chưa chọn; số của cha = sản phẩm gán trực tiếp + mọi con/cháu; dòng 0 sản phẩm hiện số nhạt. Con cấp 2 **có con** hiển thị như tiêu đề nhóm in đậm (bấm được) với danh sách cấp 3 thụt thêm bên dưới (vd Home Decor & Living → Soft Home Decor → Blanket…); con không có con là dòng thường → nút **Reset all filters** (xoá category/sort/isHidden/search; mờ khi không có filter). Không có lọc Brand (API list không trả `brand`, dữ liệu cũng chưa có).
- **< lg**: thay cột lọc bằng hàng chip danh mục gốc cuộn ngang (chip active nền tối `#1D1D1F`) (chip kèm số sản phẩm; chip **🔥 Bestseller** đứng sau All products, cùng điều kiện hiện như desktop) + hàng link cấp 2 chữ xanh (`All <gốc>` + các con, kèm số) + nếu cấp 2 đang chọn có con thì thêm hàng link cấp 3 (`All <cấp 2>` + các con), ngăn bằng vạch mảnh.
- **Thanh kết quả**: "{N} products found" + (Admin/ProductManager) Select Hidden + Select **Sort by**: Recently updated (mặc định, không ghi URL) / Newest (`createdAt desc`) / Price: low to high / high to low (`minPrice` — giá base, thứ tự có thể lệch nhẹ so với giá đã resolve theo user hiển thị trên card) / Name A–Z (`title asc`). Gửi `sort`+`order` sẵn có của `PageQueryZod`, không đổi API.
- **Product grid**: `ProductGalleryCard` 1→2→3→4 cột (`sm:2 xl:3 2xl:4`), entrance stagger; rỗng → empty-state + link Reset all filters. Phân trang `Pagination` (showSizeChanger).
- **`ProductGalleryCard`**: xem §9.
- **Giá FROM/UP TO theo user**: sau khi tải list, FE gọi `POST /pricing/resolve-ranges` với productIds của trang → overlay `minPrice`/`maxPrice` resolve theo user (customer override > price group > default, xem `Pricing.md` §6) lên card. Product không có override giữ min/max mặc định; lỗi resolve → im lặng dùng mặc định.

State đọc/ghi qua URL searchParams (`category`, `search`, `isHidden`, `page`, `limit`, `sort`, `order`); helper `updateParam` reset `page=1` khi đổi filter. Không dùng `BreadCrumb`, `SectionTitle`, antd `Menu`, `ProductItem`, `ProductFilterForm`, filter Provider ở trang này.

### Bộ lọc

| Filter | Mô tả |
|--------|-------|
| Search | Tìm theo tên sản phẩm (ô pill trong control bar, debounce 500ms) |
| Hidden status | All / Hidden / Visible (chỉ Admin & ProductManager) |
| Category | Cột lọc trái (desktop) / chip (mobile), tối đa 3 cấp; chip Popular ở hero. BE (`ProductService.getProducts`): lọc `categoryId ∈ [category đã chọn, ...mọi con/cháu]` (`CategoryRepository.findDescendantIds`) — sản phẩm gán ở bất kỳ cấp nào trong nhánh đều hiện |
| Bestseller | Mục riêng ngang hàng All products (không kết hợp với category): URL `category=bestseller` (giá trị đặc biệt, chọn category khác là tự bỏ) → FE gửi `isBestseller=true` thay cho `categoryId`. BE `buildProductListFilter` thêm `isBestseller: true`; key cache danh sách có `isBestseller` |
| Số đếm theo category | `GET /products/category-counts?search&isHidden&providerId` → `{ data: [{categoryId, count}], bestsellerCount }`; `data` = số sản phẩm gán **trực tiếp** vào từng category, dùng chung bộ lọc với `GET /products` (`ProductService.buildProductListFilter`: phạm vi seller `visibleProductIds` / admin con `managedProductIds` / guest, search, hidden, provider — trừ category). FE cộng dồn theo cây. Gọi lại khi đổi search/hidden hoặc xoá sản phẩm; không cache |
| Sort by | Recently updated / Newest / Price ↑↓ / Name A–Z (query `sort`, `order`) |

### Giới hạn catalog theo seller (`visibleProductIds`)

Seller có thể bị giới hạn chỉ thấy một danh sách sản phẩm cụ thể:

- Field `visibleProductIds: string[]` trên user (Admin/SuperAdmin gán ở form sửa user — ô "Catalog — Sản phẩm được thấy", chỉ hiện khi role đang chọn là **Seller**). Trống → thấy toàn bộ catalog như cũ.
- BE lọc trong `product.service.getProducts` (`_id ∈ visibleProductIds`, helper `getVisibleProductScope(user)` trong `utils/admin-scope.ts` — chỉ áp với role Seller) + cache key riêng `products:visible:{userId}:...` để không dùng chung cache toàn cục.
- **Chặn cả đặt đơn**: `order.service.createOrder` từ chối đơn chứa product ngoài danh sách (áp cho manual, import/paste, partner API) — lỗi `Products not available for this account: <tên>`. Partner API báo sớm ở bước validate với mã `PRODUCT_NOT_AVAILABLE` (không tạo đơn nào trong batch).
- Không chặn trang product detail (endpoint chỉ yêu cầu login, không lọc theo `visibleProductIds`). Đổi danh sách xóa cache `user:{id}` → hiệu lực ngay.

### Giới hạn catalog theo Admin con / Product Manager (`managedProductIds`)

SuperAdmin có thể giới hạn một Admin hoặc Product Manager chỉ thấy/sửa một nhóm sản phẩm cụ thể (gán ở form sửa user, xem `FunctionDescription/Users.md` §Phạm vi quản trị):

- BE lọc trong `product.service.getProducts` (`_id ∈ managedProductIds`, helper `getAdminScope(user)?.productIds` trong `utils/admin-scope.ts`) + cache key riêng `products:managed:{userId}:...`.
- **Chặn cả truy cập trực tiếp theo ID** (khác với giới hạn Seller ở trên): `getProductDetail`/`updateProduct`/`hiddenProduct`/`deleteProduct` đều check `isProductInScope` và trả 403 nếu sản phẩm ngoài phạm vi — mở trực tiếp URL product detail hoặc gọi API sửa/xoá/ẩn sản phẩm ngoài vùng đều bị chặn, không chỉ ẩn khỏi list.
- Admin dùng chung field này với `managedUserIds` (ngữ nghĩa AND, xem Auth_System §3.2b); Product Manager CHỈ dùng `managedProductIds`, không có khái niệm giới hạn theo seller.
- Đơn hàng chứa sản phẩm trong phạm vi cũng tự hiện trong trang Orders cho Admin/Product Manager đó (xem `FunctionDescription/AllOrders.md`).

### Chức năng

- **Xem sản phẩm**: Click ảnh/tên card → navigate đến `/product/:id/:slug`
- **Tạo sản phẩm**: Nút "New product" ở header (chỉ Admin) → `/products/create`
- **Sửa sản phẩm**: Hover card (Admin) → nút Edit → `/products/edit/:id`
- **Đánh dấu Bestseller**: Hover card (Admin) → nút 🔥 (nền cam khi đang bật) → `POST /products/bestseller/:id { isBestseller }` + reload list và số đếm. Cũng bật/tắt được bằng công tắc Bestseller ở form sửa sản phẩm (§6.1). Chọn tay, không tự tính theo số đơn
- **Xóa sản phẩm**: Hover card (Admin) → nút Delete → API delete + reload. `deleteProduct`: không thấy → 404; soft delete product + **mọi** variant (`softDeleteMany`); xoá toàn bộ cache `product*` — cache danh sách chỉ tự làm mới khi `updatedAt` mới nhất đổi, nên thiếu bước này sản phẩm vừa xoá vẫn hiện.
- **Export sản phẩm**: Nút ở header (chỉ Admin/Logistics/Accountant)
  - Export all: toàn bộ sản phẩm
  - Export filtered: theo filter hiện tại

### API

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| GET | `/v1/categories/all` | Lấy tất cả danh mục |
| GET | `/v1/products` | Lấy sản phẩm có phân trang & filter |
| DELETE | `/v1/products/:id` | Xóa sản phẩm |
| POST | `/v1/products/bestseller/:id` | Bật/tắt cờ `isBestseller` (body `SetProductBestsellerDto { isBestseller: boolean }`; Admin/ProductManager/Logistics + `EditProduct`, check `isProductInScope`; không thấy → 404; xoá cache `product*`) |
| GET | `/v1/products/export` | Export sản phẩm ra Excel |

---

## 4. Product Manager (Admin)

**File:** `pages/catalogs/products/index.tsx`
**Route:** `/catalog/products`

### Mô tả

Trang quản lý sản phẩm dạng bảng dành cho admin, cho phép thao tác nhanh trên nhiều sản phẩm.

### Bảng (Columns)

| Cột | Nội dung |
|-----|----------|
| Product | Ảnh thumbnail |
| Name | Tên sản phẩm |
| Category | Tên danh mục |
| Code | Mã sản phẩm |
| Status | In Stock / Out of Stock (có filter) |
| Actions | Edit, View, Hidden, Delete |

### Actions

- **Edit**: Navigate → `/products/edit/:id`
- **View**: Navigate → `/product/:id/:slug`
- **Hidden/Unhidden**: Toggle visibility sản phẩm (API call)
- **Delete**: Xóa sản phẩm (confirm dialog)
- **Copy sang môi trường khác** (icon clipboard): copy sản phẩm vào clipboard để Paste ở trang Create Product của môi trường khác — xem §6.7.

---

## 5. Chi tiết sản phẩm (Product Detail)

**File:** `pages/catalogs/products/ProductDetail.tsx`
**Route:** `/product/:id/:title`

### Luồng hoạt động

```
User truy cập /product/:id/:title
  → fetchProduct(id) lấy chi tiết sản phẩm
  → Render: ProductMedia (carousel ảnh) + Thông tin sản phẩm
```

### Layout (R14)

- **Breadcrumb** (không nền): `‹ Catalog` xanh đậm (`navigate(-1)`, giữ filter trang trước) / tên category (link `/catalog?category=<id>`) / tên sản phẩm; bên phải (Admin/Manager) selector **"Xem giá theo customer"** + `{N} variants`.
- **2 cột** (`lg:grid-cols-[47%_1fr]`, gap 48px):
  - **Trái**: **gallery** `ProductMedia` (không bọc card; ảnh chính + dải thumbnail dọc bên trái, mobile hàng ngang; ảnh chính & zoom dùng ảnh gốc `image.url`, fallback `previewUrl`/`thumbUrl`), **dính khi cuộn** (`lg:sticky top-20`).
  - **Phải** (không card, nằm trên nền trang), từ trên xuống:
    1. Dòng nhỏ in hoa xanh `{category} · {code}` + tên 32/48px.
    2. Thẻ **Selected price**: giá tổng `${grandTotal}` 34px (+ giá gạch nếu giá custom khác giá gốc) + pill `Range $min – $max` bên phải.
    3. Selector: `SelectVariantsItem` — **Available colors** dạng lưới ô (2/3 cột, cuộn khi > ~6 hàng): ô màu vuông bo 6px (ảnh áo đã gán qua `colorImageMap` nếu có, không thì `colorToHex`) + tên màu; header phải `{N} colors · {màu đang chọn}`. Trục khác (Size) = lưới ô 3/4 cột. `SelectModifierItem` (Print Side / Type Print / Shipping Method) = lưới ô 1/2 cột, tên trái + phí phải (`+$x`; print 0đ = `Included`, ship 0đ = `Free`), header phải `{N} options`. Ô chọn: viền xanh 2px (border + inset shadow, không nhảy layout) nền `primary-500/6`.
    4. Hộp **Selected SKU** (thẻ trắng viền mảnh): icon Layers, nhãn SELECTED SKU, SKU mono (variant.sku ?? variant.code ?? product.code) + CopyButton, dòng tóm tắt option (Color / Size / Print Side / Type Print), dấu ✓ xanh.
    4a. Trục **Factory** (`SelectVariantsItem` prop `disabledValues`): xưởng không có variant với các lựa chọn khác đang chọn (Color/Size) → ô mờ, viền nét đứt, không bấm được (tooltip `product.factoryUnavailable`); xưởng đang chọn không còn variant → tự chuyển sang xưởng đầu tiên còn (thứ tự giá trị = thứ tự ưu tiên, CA trước).
    4b. Khối **Factory performance** (chỉ khi product có `factoryInfo`): mỗi xưởng 1 dòng `{F<n> (bang)}` + chữ xám `Ships from {số nhà, thành phố, bang ZIP}` (khi có `shipFrom`) — `{x}% shipped within 24h · {a-b} days production` (`rate24h` null → "New factory"); xưởng đang chọn ở trục Factory in đậm.
    5. Thẻ **Pricing breakdown** "For the selected variant": các dòng Base price / Print side · x / Type print · x / Shipping · x (chỉ hiện dòng có modifier được chọn) + dòng **Total per item** đậm.
    6. Hàng 3 cam kết căn giữa, icon xanh: `Production` 24-48h / `Shipping time` 3-7 Days / `Ships from` = thành phố, bang của xưởng đang chọn (2 phần cuối của `factoryInfo[].shipFrom`, bỏ ZIP), còn lại `US`; 2 ô đầu cố định cho mọi sản phẩm.
  - **Thứ tự & default modifier**: option Print Side/Type Print/Shipping **sort tăng dần theo phí** (miễn phí đứng đầu, phí cao về sau); khi mở trang **auto chọn option rẻ nhất** của mỗi modifier (giá khởi tạo = thấp nhất).
  - **Bottom** (`ProductDescription` tabs): các tab content **tách biệt** `Detailed Description` / `Size Guide` / `Print Guide` / `Important Notes` (mỗi tab = 1 field HTML, chỉ hiện khi có) + tab **Variants** = bảng **Product Variants** (redesign như mẫu): header title + subtitle + badge `{N} variants`; cột `product_variant_id` (pill mono + copy), `Variant SKU`, `Size`, `Color` (swatch + tên), **1 cột giá cho mỗi Print Side** (base + delta; không có printSide → cột `Price`), `Stock` (pill emerald). Nhận `optionNames` + `modifiers` từ ProductDetail.
- **Bên dưới**: Tabs Description / Variants (`ProductDescription`).
- Giá tổng = `base(resolve theo user) + printSideDelta + printTypeDelta + shippingFee` (xem §6.0) — khách thấy total sẵn, không phải tự cộng. Toàn bộ dùng design token → dark mode tự động.

### Variant Selection Flow

```
User chọn provider
  → Filter variants theo providerId
  → Hiển thị dynamic Select cho mỗi option (Color, Size, etc.)
  → User chọn options → tìm variant tương ứng
  → Hiển thị: price, variant code, shipping fee, stock quantity
```

---

## 6. Form tạo/sửa sản phẩm (Product Form)

**File:** `pages/catalogs/productForm/index.tsx`
**Route:** `/products/create` hoặc `/products/edit/:id`

### Luồng tạo sản phẩm

```
1. User vào /products/create
2. fetchProviders() → lấy danh sách providers
3. User điền 3 phần:
   a. BasicInformation: ảnh, tên, danh mục, SKU, code
   b. ProductDetail: mô tả, thời gian sản xuất/shipping, phí
   c. Providers: chọn providers → định nghĩa variants cho mỗi provider
4. Submit → transform data → createProduct() API
5. Redirect về /catalog
```

### Luồng sửa sản phẩm

```
1. User vào /products/edit/:id
2. fetchProduct(id) → load data hiện tại
3. Transform API data → form state (populate fields)
4. User chỉnh sửa
5. Submit → so sánh với originalData → chỉ gửi variants có thay đổi (isUpdated: true)
6. editProduct(id, data) API
7. Redirect về /catalog
```

### Copy / Paste sản phẩm giữa 2 môi trường (§6.7)

Dùng để tạo sản phẩm ở local rồi đưa lên VPS từng cái một (khác `sync-catalog.js` thay cả catalog). File chính: `utils/productClipboard.ts`.

- **Copy** (nút "Copy sản phẩm" ở trang Edit, hoặc icon clipboard ở Product Manager): lấy `productDetail` + `POST /upload/image-records/export` (bản ghi ảnh đầy đủ: key, bucket, preview/thumb, kèm `cdnUrl` tuyệt đối) → ghi clipboard JSON `{ type: 'hasaprint/product', version: 1, product, images }`. Bỏ các trường định danh của bản gốc (`_id`, `code`, `typeCode`, SKU public, id variant, seller...). Clipboard API lỗi → fallback `execCommand('copy')`.
- **Paste** (nút "Paste sản phẩm" ở trang Create): đọc clipboard (trình duyệt chặn → mở modal dán tay Ctrl+V) → `POST /upload/image-records/import` → điền form như chế độ edit (variantsSetting + dataTable từ variants, không `_id` nên submit tạo mới; SKU public backend tự sinh). Category dò theo `_id` rồi theo tên; provider dò theo `_id` rồi theo tên (không khớp thì bỏ, không còn provider nào thì báo lỗi). User xem lại rồi bấm Create.
- **Ảnh** (`UploadService.importImageRecords`, tối đa 50 ảnh): đích đã có ảnh cùng `key` → dùng lại; cùng bucket (`AWS_S3_IMAGES_BUCKET_NAME`) và file còn trên CDN (HEAD) → tạo bản ghi mới trỏ file sẵn có, không upload; còn lại → tải ảnh gốc từ `cdnUrl` (chỉ nhận host của `CDN_URL`) rồi upload như ảnh thường. Màu gắn ảnh được giữ.
- Quyền: 2 endpoint ảnh `@Auth([Admin, ProductManager])` (SuperAdmin luôn qua). Giá riêng theo khách/nhóm không đi theo.

### 6.0 Mô hình Variation (Color × Size + modifiers + SKU)

> Variant CHỈ gồm **Color × Size**. Print Side / Type Print / Shipping Method tách khỏi variant thành modifier cấp product (không nhân tổ hợp → tránh nổ variant).

**Variant** = tổ hợp **Color × Size** duy nhất (`optionNames` mặc định `['Color','Size']` khi tạo tay). Ngoại lệ: sản phẩm nhiều xưởng (đẩy từ Supplier Catalog) có trục thứ 3 **`Factory`** (`FACTORY_OPTION_NAME`, giá trị `F15 (CA)`) — form sửa dựng trục theo `optionNames` đã lưu nên giữ nguyên 3 trục. Mỗi variant:
- `price` — giá base (blank, chưa cộng modifier).
- `sku` — **SKU public** tự sinh: `{TYPECODE}-{COLOR}-{SIZE}`, không có tiền tố (vd `TEE01-SGREY-2XL`, `TUMBLER02-WHITE-20OZ`, `TAPESTRY01-ALL-40X30IN`); có trục Factory thì thêm hậu tố mã xưởng `-{F<n>}` (`toFactoryCode`, vd `TEE04-BLACK-S-F15`). Backend sinh từ `product.typeCode` + `buildPublicSku` (`packages/shared/constants/color-code.ts`):
  - Màu (`toColorCode`): 1 từ giữ nguyên (`BLACK`, `MAROON`); nhiều từ ghép ≤ 8 ký tự thì ghép (`ROSERED`, `DARKBLUE`); dài hơn thì chữ đầu các từ trước + từ cuối (`Sport Grey` → `SGREY`, `Light Blue` → `LBLUE`). Ngoại lệ ghi trong `COLOR_CODE` (`Military Green` → `MILGREEN`, `Mint Green` → `MINT`, `All Color` → `ALL`...). Thêm màu dễ trùng thì thêm vào bảng này.
  - Size (`toSizeCode`): viết hoa, bỏ ký tự lạ; `XXL` → `2XL`, `40*30 IN` → `40X30IN`, `20 oz` → `20OZ`.
- `legacySku` — SKU cũ (trước khi chạy `scripts/regen-public-sku.js`), không hiện cho khách; import đơn vẫn khớp theo SKU này trong thời gian chuyển tiếp.
- `providerSku` — **factory SKU** (vd `DG001-Black-S`), ẩn hoàn toàn với user, chỉ gửi provider khi fulfill.
- `code` — nanoid 8 ký tự unique nội bộ (không đổi).

**Product** thêm field (`packages/shared/dtos/product.dto.ts`, entity tương ứng):
- `productType` (T-Shirt, Hoodie, Sweatshirt, Long Sleeve, Tank Top, Denim Jacket, Jersey, Underwear, Cap, Tumbler, Glass, Mug, Blanket, Tapestry, Flag, License Plate, Accessory, Washed, Pants, Dress, Sign, Wall Art, Pillow, Rug, Towel, Table Cloth, Bag, Puzzle, Ornament, Phone Case, Socks, Shoes, Other — từ chỉ loại `PANTS`, `DRESS`, `SIGN`, `ART`, `PILLOW`, `RUG`, `TOWEL`, `TABLE`, `BAG`, `PUZZLE`, `ORN`, `CASE`, `SOCKS`, `SHOES`, `ITEM`) → sinh `typeCode` = từ chỉ loại + số tự tăng (`TEE01`, `HOODIE02`, `LONGTEE01`, `TUMBLER01`, `ACC01`...), 1 lần lúc tạo, giữ ổn định khi update. Form không chọn Product type → backend đoán theo tên category rồi title (`guessProductType`). Enum, từ chỉ loại và rule đoán ở `packages/shared/enums/variation.ts` (`ProductType` / `PRODUCT_TYPE_ABBR` / `guessProductType`) — thêm loại mới phải update cả 3 rồi rebuild shared.
- `factoryInfo?`: `[{ name: 'F15 (CA)', rate24h: 0–1 | null, productionDays?: '1-2', shipFrom?: '<số nhà>, Ontario, CA 91761' }]` — chỉ sản phẩm từ Supplier Catalog (`SupplierCatalog.md`); `getProductDetail` project field này. Form sửa không có ô cho field này và gửi `undefined` nên không xoá.
- `modifiers`: `{ printSide[], printType[], shippingMethod[] }` — bộ chuẩn bật/tắt + giá per product:
  - `printSide` **theo số mặt in**: `no print` / `1 side` / `2 side` / `3 side` (enum `PrintSide`, `enums/variation.ts` — không phân biệt trước/sau; Front/Back cũ = 1 mặt) & `printType` (DTG/DTF/Embroidery): mỗi option có `priceDelta`.
  - `shippingMethod` (`Customer Label` = đơn có label của khách / `Factory Label` = đơn không có label, xưởng mua label; enum `ProductShippingMethod`, tên cũ Ship By Label/Seller đã đổi bằng `apps/api/scripts/migrate-shipping-type-names.js`): mỗi option có `shippingFee` (+ `extraItemFee?`).

> **Print Side đổi từ Blank/Front/Back/2 Side → hệ số mặt (`no print`/`1 side`/`2 side`/`3 side`) (08/2026).** Form `VariationOptions` render danh sách = enum chuẩn **+ tự merge giá trị legacy đang lưu** (đánh dấu `(legacy)` màu copper) để không giá trị nào bị ẩn/mồ côi khi tên không khớp enum — admin tick lại đúng số mặt. Data cũ chuyển bằng `apps/api/scripts/migrate-printside.mjs` (`Blank→no print`, `2 Side→2 side`, `Front/Back→1 side` **chỉ** cho product shirt & washed shirt; dry-run mặc định, `--apply` mới ghi; Front/Back ở product khác được báo cáo để sửa tay).

**Công thức giá** (client `products/ProductDetail.tsx` + backend `order.service.processLineItems`): `finalPrice = basePrice + printSideDelta + printTypeDelta`; ship = `shippingMethod.shippingFee` (đơn Factory Label: ship món đầu + extraItemFee mỗi món sau — xem `Pricing.md` «Giá đơn theo loại ship»). Modifier delta mặc định là **flat cấp product**, nhưng **có thể override theo từng user/price-group** (Pricing §8: `modifier_prices` + `resolveModifiers`). Client detail page gọi `/pricing/resolve-modifiers`; order tính giá qua `order.service` overlay override lên `product.modifiers`. `basePrice` cũng resolve theo user qua Pricing.

**UI:** `productForm/VariationOptions.tsx` (chọn product type + bật modifier + set delta). Trang chi tiết khách render picker Color/Size + selector riêng cho 3 trục (`products/productVariants/SelectModifierItem.tsx`), tính lại giá realtime, hiển thị **SKU public** (không lộ factory SKU).

> Backend `getProductDetail` (`product.service.ts`) **phải project** `modifiers` + `productType` + `typeCode` trong `$project` (dùng chung cho trang chi tiết khách & form edit) — nếu thiếu, selector Print Side/Type Print/Shipping không hiện.

### 6.1 BasicInformation

**File:** `productForm/BasicInformation.tsx`

| Field | Type | Mô tả |
|-------|------|-------|
| Images | Drag & Drop Upload | Danh sách ảnh đọc qua **`useWatch({ control, name: 'imagesData' })`** (KHÔNG dùng `form.watch` — component `memo`, `form.watch` chỉ re-render cha nên ảnh từ reset/upload không cập nhật ⇒ trước đây không hiện ảnh nào). Upload qua `DragAndDropFile` (dropzone dùng `inputRef` riêng — không query global `input[type=file]`, chọn nhiều file). Ảnh render qua lưới sortable tự viết (`SortableImageTile` + dnd-kit `rectSortingStrategy`), `<img src={thumbUrl\|previewUrl\|url}>`; kéo thả sắp xếp (ảnh đầu = ảnh chính), hover có nút preview/remove. `imgKey` = `_id \|\| uid \|\| thumbUrl \|\| url` làm id sortable ổn định |
| Dựng ảnh chuẩn | Nút cạnh nhãn Images (**chỉ SuperAdmin**) → modal `StudioImageModal.tsx` | Dựng ảnh theo khung HasaPrint từ ảnh phôi, không cần rời form. Nguồn: một ảnh đang có của sản phẩm (gửi link CDN gốc, ảnh vừa upload thì dùng `previewUrl`) hoặc **Từ máy** (data URL, ≤ 10MB). Điền 3 thẻ (icon + 2 dòng IN HOA; thẻ 3 khoá, tự lấy `productionTimeStart–End` → "X–Y DAYS / PRODUCTION", chưa có Production time thì không dựng được), Made in, thanh trượt Cỡ/Dịch ngang/Dịch dọc, công tắc **Tách nền** (mặc định bật; tắt thì ghép nguyên ảnh gốc vào khung, không bóng đổ, không có ảnh nền trơn, ô Model mờ đi), model tách nền → **Dựng ảnh** gọi `POST /tools/studio/render`, xem 2 ảnh (khung thương hiệu + nền trơn; tắt tách nền chỉ có ảnh khung); dưới mỗi ảnh có link **Tải 1200×1200** tải thẳng file JPG 1200×1200 về máy (tên `<slug-tên-sản-phẩm>-thumbnail|clean-1200x1200.jpg`, không cần đẩy R2). Đã dựng thì kéo thanh trượt/đổi model/bật tắt tách nền tự dựng lại (debounce 500ms; cutout cache phía server nên ~0,5s). Ô **Nhờ Claude** (gõ yêu cầu hoặc "Gợi ý thẻ từ ảnh") gọi `POST /tools/studio/ai`, nhận thông số mới rồi dựng lại; chỉ bật khi `GET /tools/studio/meta` báo máy chạy API có Claude Code CLI (thường là local). Tick ảnh muốn thêm → **Đẩy lên R2 & thêm vào ảnh** (`POST /tools/studio/push` → ResImage) → thêm vào `imagesData` (tuỳ chọn đưa ảnh khung lên đầu làm ảnh chính). Người dùng vẫn phải bấm **Save** để lưu sản phẩm. API ở `Tools.md` mục "Dựng ảnh chuẩn" |
| Image color | Select (mỗi ảnh) | Dropdown **gán màu cho từng ảnh** (dưới mỗi tile). Option = giá trị trục **Color** của variant (`providersWatch[0].variantsSetting` → setting `Color`) + `All colors` (rỗng = ảnh dùng chung mọi màu). Đổi màu → `handleSetColor` cập nhật `imagesData[i].color`. Khi submit gửi kèm `imageColors: [{imageId, color}]`; backend `applyImageColors` (nhóm theo màu → updateMany/màu) lưu vào `image.color` (field `color?: string` trên `ImageEntity` — **bắt buộc phải có**, nếu thiếu Mongoose strict mode âm thầm bỏ qua update → màu không lưu). Trang chi tiết `ProductMedia` lọc mockup theo màu đang chọn (ảnh không màu = hiện ở mọi màu). **Lưu ý:** product tạo/sửa TRƯỚC khi field `image.color` được thêm chưa có màu đã lưu → cần mở product **edit rồi Save lại** để `applyImageColors` ghi màu |
| Title | Input | Tên sản phẩm |
| Category | Select | Chọn danh mục ở **bất kỳ cấp nào**; nhãn option là đường dẫn đầy đủ `Gốc › Cấp 2 › Cấp 3` (`buildCategoryOptions`, thứ tự theo cây). Cùng kiểu nhãn ở bộ lọc Product Manager và tool Hapix Clone |
| SKU | Input | Mã SKU |
| Code | Input | Mã sản phẩm |
| Bestseller | Switch | Field `isBestseller` (entity `ProductEntity.isBestseller`, mặc định `false`). Gửi kèm khi tạo/sửa (`CreateProductZod.isBestseller`); `updateProduct` chỉ ghi khi request có field này. Hiện nhãn 🔥 trên thẻ và đưa sản phẩm vào mục lọc Bestseller ở `/catalog` |

### 6.2 ProductDetail (Description)

**File:** `productForm/ProductDetail.tsx`

| Field | Type | Mô tả |
|-------|------|-------|
| Description | ReactQuill (WYSIWYG) | Mô tả sản phẩm, hỗ trợ upload ảnh |
| Production time | Input (start - end) | Thời gian sản xuất (ngày) |
| Shipping time | Input (start - end) | Thời gian vận chuyển (ngày) |
| Shipping fee | InputNumber | Phí vận chuyển |
| Weight | InputNumber | Cân nặng |
| Extra item fee | InputNumber | Phí thêm sản phẩm |
| Label fee | InputNumber | Phí label |
| Handling fee | InputNumber | Phí xử lý |
| Note | TextArea | Ghi chú |

### 6.3 Providers

**File:** `productForm/Providers.tsx`

**Chức năng:**
- Chọn providers cho sản phẩm qua `SelectProviderModal`
- Mỗi provider có bảng variants riêng (`SalesInformation`)
- Gán seller (beta, chỉ cho Stock providers)

**Luồng:**
```
1. Click "Add Provider" → SelectProviderModal mở
2. Chọn 1 hoặc nhiều providers → confirm
3. Mỗi provider hiển thị dạng card/tab
4. Định nghĩa variants cho provider:
   a. 2 trục Color/Size khoá sẵn (không thêm/đổi tên trục) — nhập giá trị màu + size qua VariationItem
   b. Hệ thống tự tạo bảng variants (tổ hợp Color × Size)
5. Điền giá, **Factory SKU** (lưu vào `providerSku`), phí cho mỗi variant trong SalesInformation. SKU public tự sinh khi lưu.
```
Product type + modifiers (Print Side/Type Print/Shipping Method + delta) khai báo ở `VariationOptions` (xem 6.0), không thuộc bảng variant.

### 6.4 SalesInformation (Bảng Variants)

**File:** `productForm/SalesInformation.tsx`

Bảng dynamic hiển thị tất cả tổ hợp variant:

| Cột | Mô tả |
|-----|-------|
| Color, Size | 2 cột trục cố định (không còn dynamic đa trục) |
| Price | Giá base bán (InputNumber, editable) |
| Provider Price | Giá nhà cung cấp |
| Weight | Cân nặng (chỉ Stock providers, beta) |
| Shipping Fee | Phí vận chuyển |
| Extra Item Fee | Phí thêm SP |
| Public SKU | **SKU public (vd `TEE01-BLACK-S`) — chỉ đọc** (`record.sku`), khách nhìn thấy; backend tự sinh khi lưu (chưa lưu → "auto on save") |
| Factory SKU | Nhập factory SKU (`DG001-Black-S`) → lưu vào `providerSku` (ẩn với khách); text Input |
| Actions | Edit stock, View logs |

> **Data cho cột SKU khi edit**: `getProductDetail` variant `select` chỉ trả `providerSku` cho **Admin** (nằm trong `moreSelects`, gate `isAdmin`) — tránh lộ factory SKU ở trang chi tiết public. `sku` (public) trả cho mọi role. Cả 2 được `combineVariants` map lại vào từng row (trước đây thiếu → cột hiện trống).

**Tính năng đặc biệt:**
- **Batch Edit**: Chọn nhiều variants → sửa giá/phí hàng loạt
- **Edit Stock Quantity**: Modal sửa số lượng tồn kho (với ghi chú)
- **View Logs**: Xem lịch sử thay đổi variant (user, field, before/after, timestamp)

### 6.5 VariationItem

**File:** `productForm/variationItem.tsx`

Component quản lý 1 nhóm variant:
- Input tên variant (e.g., "Color")
- Thêm/xóa options (e.g., "Red", "Blue", "Green")
- Validate: không trùng tên variant, không trùng option
- Collapse/expand khi đã hoàn thành

### 6.6 BatchEdit

**File:** `productForm/BatchEdit.tsx`

Modal sửa hàng loạt:
- Chọn tổ hợp variant cần sửa (e.g., tất cả Color=Red)
- Điền giá/phí mới → áp dụng cho tất cả variants khớp
- Dynamic fields tùy theo provider type

---

## 7. Product Match (Match sản phẩm với đơn hàng)

**File:** `pages/catalogs/products/ProductMatch.tsx`
**Route:** `/orders/match-product`

### Mô tả

Khi đơn hàng import vào hệ thống (từ CSV hoặc marketplace), cần match từng line item với sản phẩm trong catalog để xác định variant, artwork, mockup.

### Luồng hoạt động

```
1. Load order detail (getDetailOrder)
2. Hiển thị bảng line items với thông tin từ đơn gốc
3. Với mỗi line item:
   a. Chọn sản phẩm hệ thống → SelectProductModal
   b. Chọn variant (provider, options) → ProductSystem
   c. Chọn artwork (front/back) → SelectArtworkModal
   d. Nhập/chọn mockup URL → SelectMockupModal hoặc input URL
4. Validate:
   - Tất cả line items phải có variantId
   - ONOS provider: cần 1 mockup
   - FLASHSHIP provider: cần 1-2 mockups
   - Print area: validate artwork theo 1-side / 2-side
5. Submit → ProductMatch API
6. Redirect về order detail
```

### Bảng Line Items

| Cột | Nội dung |
|-----|----------|
| # | STT |
| External data | Ảnh, tên, variant từ đơn gốc |
| System product | Sản phẩm đã match (ProductSystem component) |
| Front artwork | Ảnh mặt trước |
| Back artwork | Ảnh mặt sau |
| Mockup | Ảnh mockup |
| Price | Giá variant |
| Status | Trạng thái match (success/pending) |

---

## 8. Product Duplicate (Nhân bản đơn hàng)

**File:** `pages/catalogs/products/ProductDuplicate.tsx`
**Route:** `/orders/duplicate-product`

Tương tự ProductMatch nhưng:
- Cho phép sửa **External ID** cho đơn nhân bản
- Submit → `duplicateOrders()` API thay vì ProductMatch
- Tạo đơn hàng mới với sản phẩm đã match

---

## 9. Components hỗ trợ

### ProductGalleryCard (`components/products/ProductGalleryCard.tsx`)
- Thẻ sản phẩm của lưới `/catalog` (1 → 2 (sm) → 3 (xl) → 4 (2xl) cột), bo 18px viền mảnh, entrance stagger theo `index`.
- **Ảnh** khung **vuông** (`aspect-square`, `object-cover` phủ kín — ảnh sản phẩm chuẩn 1:1; dùng `previewUrl` 500px, fallback `url` rồi `thumbUrl` — thumb 200px bị mờ ở khung ~360px) nền `surface-subtle`. **Hover thẻ**: có ảnh thứ 2 thì ảnh 1 mờ dần và ảnh 2 hiện lên (crossfade opacity + scale 700ms `ease-apple`), không có thì chỉ zoom nhẹ ảnh 1; ảnh 2 lỗi tải thì ẩn đi. **Bấm ảnh hoặc tên → mở trang chi tiết ở tab mới** (`target="_blank"`, trang chi tiết lấy id từ URL). Trên ảnh: badge **🔥 Bestseller** (pill cam `#FF6B00` chữ trắng, mọi người đều thấy khi `isBestseller`) + Inactive/Hidden góc trái trên; nút tròn ↗ góc phải trên (hover thành xanh); góc trái dưới pill thời gian sản xuất `⏱ Nd` + pill **cờ Mỹ (SVG `UsFlag`, emoji cờ không hiện trên Windows) + `US`** (nơi fulfill); góc phải dưới nút Bestseller 🔥/Edit/Delete (Admin, hiện khi hover, props `onToggleBestseller`/`onEdit`/`onDelete`).
- **Thân**: tên category in hoa xanh → tên 15px (2 dòng, hover `Tooltip` full) → chỉ `From $min` (không hiện giá tối đa) → chân thẻ: trái **`{N} colors · {M} sizes`** (ẩn số màu nếu ≤ 1, ẩn số size nếu 0), phải `{N} variations`. **Không** hiển thị phương thức ship (Label/Seller), phí ship, Add item, type print (DTF/DTG), mã sản phẩm, giá gạch, nhãn NEW.
- **Payload**: `product.service.getProducts` trả thêm `variantCount` (tổng qua provider) và `colorCount`/`sizeCount` = giá trị lớn nhất qua các provider của `providers[].variantSummary[i]`, với `i` = vị trí option khớp `/colou?r/i` / `/size/i` trong `optionNames` (0 nếu không có option đó). `images` = **2 ảnh đầu** theo đúng thứ tự `imageIds` (`$lookup` `$slice` 2 + sort theo `$indexOfArray`). List trả kèm `isBestseller`. Key cache danh sách có `shape:4` — tăng số này khi đổi field trả về để cache cũ tự hết hiệu lực.

### ProductItem (`components/products/ProductItem.tsx`)
- Card sản phẩm cũ — vẫn dùng ở ProductManager, modal chọn sản phẩm, order label... (KHÔNG còn dùng ở `/catalog`).
- Hiển thị: ảnh, tên, giá min, summary (color/size/areas), số providers; hover nút Edit/Copy/Delete; badge "Inactive".

### ProductFilterForm (`components/products/ProductFilterForm.tsx`)
- Form lọc sản phẩm: search, hidden status, provider (Hidden filter chỉ Admin & ProductManager).
- **Không còn dùng ở `/catalog`** (control bar mới đã inline); giữ lại cho các trang khác nếu cần.

### ProductManagerFilterForm (`components/products/ProductManagerFilterForm.tsx`)
- Filter nâng cao cho admin: search, provider, category, hidden, date range
- Date presets: Today, Yesterday, 7/14/30 days

### ProductMedia (`components/products/ProductMedia.tsx`)
- **Bố cục**: desktop lưới `72px | ảnh` — dải thumbnail **dọc bên trái** (cuộn trong chiều cao ảnh chính), mobile thành hàng ngang vuốt được dưới ảnh. **Luôn hiện TẤT CẢ ảnh** (không lọc theo màu). Thumbnail active viền xanh, còn lại mờ 55%; dải tự cuộn để ảnh đang chọn luôn trong khung (`keepInView`, không cuộn cả trang). Khung ảnh chính vuông, nền trắng bo 24px, bóng xanh nhạt. Lớp nổi trên ảnh: nhãn màu của ảnh (`image.color`) góc trái trên, nút xem toàn màn hình góc phải, viên điều khiển `‹ 02 / 14 ›` giữa đáy + thanh tiến trình mảnh; lớp nổi ẩn khi đang phóng to. Chuyển ảnh: bấm thumbnail, phím ←/→ khi khung ảnh được focus, vuốt trái/phải trên mobile (≥ 40px). Bấm ảnh (hoặc Enter) mở **xem lớn** (`Dialog` nền tối: ảnh lớn, viên điều khiển, dải thumbnail, phím ←/→). Badge production/shipping vẫn hỗ trợ qua props nhưng ProductDetail không truyền → ẩn. Ảnh chính dùng **ảnh gốc `image.url`** (fallback `previewUrl`/`thumbUrl`), thumbnail dùng `thumbUrl`.
- **Chống lag khi đổi màu/đổi ảnh**: `useEffect` **preload sẵn ảnh gốc của tất cả ảnh** (`new Image().src = url`) ngay khi có `media` → đổi ảnh lấy từ cache. Ảnh chính có **layer placeholder nhẹ** (`thumbUrl`/`previewUrl`, blur nhẹ) hiện ngay bên dưới trong lúc ảnh gốc decode để không bị trống; `<img>` gốc dùng `key={mainSrc}` + `decoding="async"`.
- **Hover-zoom tại chỗ**: di chuột trên ảnh chính → ảnh (cùng lớp placeholder) phóng to `ZOOM=2.5` ngay trong khung (`overflow-hidden`), tâm phóng (`transform-origin`) bám theo vị trí con trỏ; rời chuột thì thu về. Không có lens hay panel zoom bên cạnh. Con trỏ `zoom-in`.
- **Đồng bộ màu 2 chiều** (`selectedColor` + `onSelectColor`): (1) bấm ảnh có gắn `image.color` → gọi `onSelectColor` để chọn màu đó ở selector bên phải (`ProductDetail.handleSelectColorFromImage` set `selectedOptions[colorIndex]`, khớp case-insensitive với option Color); (2) đổi màu ở selector → nhảy tới **ảnh đầu tiên** của màu đó (nếu ảnh hiện tại chưa đúng màu → tránh loop). Field `color` có ở `ResImageZod` + `ImageEntity` + projection ảnh của `getProductDetail`; gắn màu qua `applyImageColors`.

### ProductDescription (`components/products/ProductDescription.tsx`)
- Tabs **tách biệt**: `Detailed Description` (=`product.description`) / `Size Guide` (=`sizeGuide`) / `Print Guide` (=`printGuide`) / `Important Notes` (=`importantNotes`) / `Material for Sale` (=`saleMaterials`) / `Shipping Warehouse` (=`warehouseInfo`) / `Variants` (bảng). Mỗi tab content chỉ hiện khi field non-empty; tab `Variants` luôn có.
- Content HTML render qua `HtmlBlock` (DOMPurify sanitize + style bảng `border-surface-border`, ảnh click mở tab mới; link `http…` tô xanh gạch chân, tự gắn `target=_blank` vì DOMPurify bỏ `target`). Props content nhận từ ProductDetail.
- **Model**: product có 5 field HTML tuỳ chọn `sizeGuide` / `printGuide` / `importantNotes` / `saleMaterials` (Material for sale: bộ ảnh/file hỗ trợ đăng bán) / `warehouseInfo` (kho/xưởng gửi hàng) — entity + `ProductZod`/Create/Update DTO + `getProductDetail` projection + create/update service; form Create/Edit có editor riêng cho từng field. Tool **Hapix Clone** và **Nexus Clone** (xem `Tools.md`) tự fetch + prefill các field này.
- **Form create/edit** (`productForm/index.tsx` + `ProductDetail.tsx` section "Basic Detail"): 3 field trên có **editor rich-text riêng** (`RichTextField` — ReactQuill, mỗi editor ref + image handler riêng, upload ảnh type `ProductDescImage`) đặt dưới Description, label "(optional)"; edit load từ `getProductDetail`, submit gửi `|| undefined`. Create mode nhận **prefill qua `location.state.prefill`** (tool Hapix Clone) → `form.reset({...defaultValues, ...prefill})`; `Providers.tsx` auto-select provider đầu tiên khi providers có sẵn từ reset.

### ProductVariant (`components/products/ProductVariant.tsx`)
- Bảng **Product Variants** (custom table, không dùng compat Table): header title + subtitle + badge (`{filtered}/{total}` khi có lọc, else `{N}`) `variants`; cột **`Variant SKU`** (=sku, **pill mono viền gold + copy** — đã ẩn cột `product_variant_id`, dời style pill sang cột SKU), `Size` & `Color` (parse từ `options` theo `optionNames`; Color kèm swatch `colorToHex`), **1 cột giá / mỗi Print Side** (`resolvedPrice(base) + printSide.delta`; fallback cột `Price` nếu không có printSide), `Stock` (pill emerald; **stock = 0 → hiển thị 9999**). Props: `variants`, `resolvedPrices`, `optionNames`, `modifiers`.
- **Bộ lọc** (chip **multi-select**, hiện khi axis có ≥2 giá trị): hàng **Size** (chip pill, sort theo `SIZE_ORDER`) + hàng **Color** (chip có swatch). Lọc = **AND giữa 2 axis, OR trong cùng axis** (chọn nhiều value cùng axis = union); trống = không lọc. Nút **Clear filters** khi đang lọc; rỗng kết quả → dòng "Không có variant khớp bộ lọc".

### ProductSystem (`components/products/ProductSystem.tsx`)
- Component chọn variant trong flow match sản phẩm
- Chọn provider → chọn options → auto fill giá

### SelectProductModal (`components/products/selectProductModal/`)
- Modal chọn sản phẩm từ catalog
- Category filter, search, pagination, grid card view

### SelectArtworkModal (`components/products/selectArtworkModal/`)
- Modal chọn artwork/design
- Upload drag & drop, search, áp dụng front/back

---

## 10. API Endpoints

### Catalog Service

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| GET | `/v1/categories/all` | Lấy tất cả danh mục |
| GET | `/v1/categories` | Lấy danh mục có phân trang |
| POST | `/v1/categories` | Tạo danh mục |
| PATCH | `/v1/categories/:id` | Sửa danh mục |
| DELETE | `/v1/categories/:id` | Xóa danh mục |
| GET | `/v1/products` | Lấy sản phẩm có filter & pagination |
| POST | `/v1/products` | Tạo sản phẩm |
| PATCH | `/v1/products/:id` | Sửa sản phẩm |
| GET | `/v1/products/detail/:id` | Chi tiết sản phẩm |
| DELETE | `/v1/products/:id` | Xóa sản phẩm |
| POST | `/v1/products/hidden/:id` | Toggle ẩn/hiện sản phẩm |

### Product Service

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| POST | `/v1/product-variants/bulk` | Validate variants theo code |
| GET | `/v1/products/statistic` | Thống kê sản phẩm |
| GET | `/v1/product-variants` | Lấy tất cả variants |
| GET | `/v1/product-variants/:id` | Chi tiết variant |
| PATCH | `/v1/product-variants/:id` | Sửa variant |
| POST | `/v1/products/find-variants-by-hash` | Tìm variants theo hash |
| GET | `/v1/product-variants/logs/:id` | Lịch sử thay đổi variant |

---

## 11. Data Models chính

### Product

```
Product {
  _id, code, title, slug, sku
  categoryId → Category
  description (HTML)
  images[] → ResImage
  providers[] → { providerId, Provider, variants[] }
  productionTime { start, end }
  shippingTime { start, end }
  shippingFee, weight, extraItemFee, labelFee, handlingFee
  note, isHidden, status
  createdAt, updatedAt
}
```

### ProductVariant

```
ProductVariant {
  _id, productId, providerId, code, sku
  price, providerPrice
  stockQuantity, weight
  shippingFee, extraItemFee
  options[] (e.g., ["Red", "Large"])
  status (Active/Inactive)
  logs[] → { userId, field, before, after, timestamp }
}
```

### Category

```
Category {
  _id, name, code, description
  imageId → ResImage
  parentId → Category (hierarchical, tối đa 3 cấp)
}
```

**Quy tắc cây category** (`category.service.ts`, hằng `CATEGORY_MAX_DEPTH = 3` ở `shared/constants/common-length.ts`):
- `name` và `code` (đúng 8 ký tự) duy nhất toàn hệ thống — vì vậy tên trùng giữa hai nhánh phải đặt khác (vd `Pants` ở 2D Apparel, `AOP Pants` ở AOP Apparel).
- Tạo: cha phải ở cấp < 3. Sửa: cha không được là chính nó hoặc con/cháu của nó, và `cấp của cha + chiều cao cây con` ≤ 3. Vi phạm → 400 `Categories can be nested at most 3 levels deep`.
- Xoá: bị chặn nếu còn sản phẩm gán trực tiếp hoặc còn category con.
- Trang admin Categories: ô **Parent** liệt kê mọi category ở cấp 1–2 (nhãn đường dẫn), loại chính nó và con/cháu khi sửa.
- Export sản phẩm: cột `subCategory` = category gán trực tiếp, cột `category` = category gốc của nhánh (rỗng nếu sản phẩm gán thẳng vào gốc).

**Dữ liệu hiện tại (DB local `hasaprint`, 30/11/2026):** 5 gốc — 2D Apparel (T-Shirt, Hoodie, Sweatshirt, Long Sleeves, Youth/Toddler/Infant Apparel, Tank Top, Zip Hoodie, Women, Pants), AOP Apparel (Hawaiian Shirt, AOP Hoodie, Sport Jersey, Croptop Jersey, AOP Pants, Sweater), Accessories (Tote Bag, Backpack, Washed Baseball Cap, Mouse Pad), Drinkware (Tumbler, Mug, Glass), Home Decor & Living (Soft Home Decor › Blanket/Pillow/Tapestry/Shower Curtain/Beach Towel/Table Runner; Rugs & Mats › Rug/Floor Mat; Wall & Outdoor Decor › Flag/Metal Sign/License Plate/Suncatcher/Calendar; Seasonal & Holiday Decor › Ornament/Christmas Tree Skirt). Chưa áp lên server thật.

---

## 12. Phân quyền

| Tính năng | Roles |
|-----------|-------|
| Xem Catalog | Tất cả (theo permissionMap) |
| Tạo sản phẩm | Tất cả có quyền |
| Sửa/xóa sản phẩm | Theo permissionMap |
| Export sản phẩm | Admin, Logistics, Accountant |
| Ẩn/hiện sản phẩm | Admin, ProductManager |
| Xem hidden filter | Admin, ProductManager |
| Product Manager page | Theo permissionMap (PRODUCT_MANAGER) |
| Gán seller cho provider | Beta (Stock providers only) |

---

## 13. Đặc điểm kỹ thuật

- **Variant generation**: Tự động tạo tổ hợp từ tất cả options (Cartesian product)
- **Drag & drop images**: Sử dụng `@dnd-kit` để sắp xếp thứ tự ảnh
- **Rich text editor**: ReactQuill với upload ảnh inline
- **Dynamic columns**: Bảng SalesInformation tự sinh cột theo variant options
- **Batch operations**: Sửa giá/phí cho nhiều variants cùng lúc
- **State sync**: Filter state sync với URL params (bookmarkable)
- **Lazy validation**: Validate provider-specific rules (ONOS, FLASHSHIP) khi submit
