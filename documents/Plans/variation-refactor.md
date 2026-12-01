> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Kế hoạch: Cải tiến Variation của Product

> Trạng thái: **DONE (P0–P7).** Đã triển khai xong theo từng phase.
> ⚠️ Import đơn (P5): đã verify tĩnh (tsc + detector) & backward-compatible, nhưng **cần runtime-test luồng tạo đơn thật** trước khi tin dùng production.
> Hiện trạng ghi ở: `FunctionDescription/Catalogs.md` §6.0, `FunctionDescription/AllOrders.md` §12, `FunctionDescription/Pricing.md`.
> Liên quan: `FunctionDescription/Catalogs.md`, `FunctionDescription/AllOrders.md`, `FunctionDescription/Pricing.md`, `Architecture/Design_System.md`.

---

## 1. Bối cảnh & vấn đề

Hiện tại một **variant = tích Descartes của TẤT CẢ trục option**: `Color × Size × Print Side × Shipping Method × Type Print`. Với Color(≈11) × Size(8) × PrintSide(4) × Shipping(2) ≈ **700 variant/1 product** → loạn dữ liệu, khó quản lý giá và tồn kho.

Nguồn "nổ" nằm ở **đúng 1 chỗ**: `apps/web/src/pages/catalogs/productForm/SalesInformation.tsx` (`generateCombinations` + `handleDataTable`, ~dòng 48–121). Mọi nơi khác chỉ đọc kết quả `options: string[]` khớp vị trí với `product.optionNames`.

Factory SKU (file `documents/datas/Tổng hợp Fulfill - Sheet1.csv`) có dạng `{MãNhàMáy}-{Màu}-{Size}` — ví dụ `DG001-Black-S`, `DG004-Rose Red-2XL`. Đây là SKU gốc cần **che**, không lộ ra ngoài.

## 2. Mục tiêu

1. Variant chỉ còn **Color × Size** (~88 thay vì ~700).
2. Tách **Print Side / Shipping Method / Type Print** thành bộ chuẩn chung, bật/tắt + set giá theo từng product; không nhân tổ hợp.
3. Giá theo cơ chế **modifier cộng thêm**.
4. **SKU public mới** dễ đọc, khác hẳn factory SKU; **lưu lại factory SKU** (ẩn) để gửi nhà máy fulfill.
5. Form **import đơn hàng mới** (khác hẳn form cũ) khớp theo SKU mới + cột riêng cho 3 trục tách ra.

## 3. Quyết định đã chốt

| Vấn đề | Quyết định |
|---|---|
| Trục variant | Chỉ Color × Size |
| Print Side / Type Print / Shipping Method | Bộ chuẩn chung, bật/tắt + set delta per product |
| Pricing | Modifier cộng thêm: `finalPrice = basePrice + printSideDelta + printTypeDelta`; `shippingFee = shippingMethod.fee` |
| Type Print | Kỹ thuật in (DTG / DTF / Embroidery) — trục riêng |
| SKU public | `PV-{TYPECODE}-{COLORCODE}-{SIZE}`; TYPECODE = viết tắt loại + số tự tăng (WS01, TS01, HD01); COLORCODE = mã màu viết tắt |
| Factory SKU | Lưu vào `variant.providerSku` (ẩn), chỉ gửi provider khi fulfill |
| Data cũ | Import lại từ đầu — KHÔNG migration |
| Import đơn hàng | Form mới; match variant theo SKU public; Print Side/Shipping/Type Print là cột riêng |
| Màu trong SKU | Mã viết tắt (bảng tra) |

## 4. Mô hình dữ liệu mới

### 4.1 Enum chuẩn (packages/shared)

```
PrintSide         = no print | 1 side | 2 side | 3 side   (đổi từ Blank/Front/Back/2 Side — 08/2026)
PrintType         = DTG | DTF | Embroidery
ProductShippingMethod = Ship By Label | Ship By Seller
ProductType       = Washed | TShirt | Hoodie | Sweatshirt | LongSleeve | TankTop | ... (kèm map viết tắt)
```

Map viết tắt loại áo: `Washed→WS, TShirt→TS, Hoodie→HD, Sweatshirt→SW, LongSleeve→LS, TankTop→TT`.

### 4.2 Bảng mã màu (COLORCODE) — dùng cho SKU

| Màu | Mã | Màu | Mã |
|---|---|---|---|
| Black | BLK | Light Blue | LBL |
| White | WHT | Light Pink | LPK |
| Grey | GRY | Maroon | MRN |
| Navy Blue | NVY | Sand | SND |
| Apricot | APR | Natural | NAT |
| Blue | BLU | Chocolate | CHO |
| Green | GRN | Gold | GLD |
| Rose Red | RSD | Purple | PPL |
| Orange | ORG | Brown | BRN |
| Khaki | KHK | Pink | PNK |
| Coffee | COF | Aqua Green | AQG |

Màu không có trong bảng → fallback: 3 ký tự đầu viết hoa (bỏ khoảng trắng). Bảng để trong `packages/shared` (`constants/color-code.ts`), có helper `toColorCode(name)`.

### 4.3 Product — thêm field

- `productType: ProductType`
- `typeCode: string` — vd `WS01`; sinh 1 lần lúc tạo = `abbr(productType)` + số tự tăng (max seq hiện có của abbr đó + 1), zero-pad 2 chữ số.
- `modifiers`:
  ```
  {
    printSide:      { name: PrintSide;             priceDelta: number }[];
    printType:      { name: PrintType;             priceDelta: number }[];
    shippingMethod: { name: ProductShippingMethod; shippingFee: number; extraItemFee?: number }[];
  }
  ```
  Chỉ chứa những option được **bật** cho product đó. (Modifier để ở cấp product; nếu sau này cần khác nhau theo provider thì mở rộng sang `providers[]` — ngoài phạm vi lần này.)
- `optionNames` cố định `['Color', 'Size']`.

### 4.4 Variant — điều chỉnh ý nghĩa field (schema gần như giữ nguyên)

- `options = [color, size]`, `optionNames = ['Color','Size']`.
- `price` = **giá base (blank, chưa cộng modifier)** cho color×size.
- `sku` = **SKU public mới** `PV-{TYPECODE}-{COLORCODE}-{SIZE}` (vd `PV-WS01-BLK-S`).
- `providerSku` = **factory SKU** `DG001-Black-S` (ẩn, gửi provider).
- `hash` = sha1 của `[color,size]` sorted|lowercased (chỉ 2 trục).

### 4.5 Order line item — thêm field

- `printSide: PrintSide`, `printType: PrintType`, `shippingMethod: ProductShippingMethod`.
- Snapshot delta: `printSideDelta`, `printTypeDelta`, `shippingFee` (đã có), `extraItemFee` (đã có).
- Vẫn tham chiếu variant qua `variantId` (color×size) + snapshot `variantSku`(public), `providerSku`(factory, để fulfill).

### 4.6 Công thức giá

```
basePrice   = resolvePrice(userId, variantId).price      // đã có: override → price-group(min) → default
finalPrice  = basePrice
            + modifiers.printSide.find(printSideChosen).priceDelta
            + modifiers.printType.find(printTypeChosen).priceDelta
shippingFee = modifiers.shippingMethod.find(shippingChosen).shippingFee
extraItemFee= modifiers.shippingMethod.find(shippingChosen).extraItemFee ?? variant.extraItemFee
```

Modifier delta là **flat cấp product** (không theo user). Chỉ base price mới personalized theo user. `resolvePrice` **không đổi**.

## 5. Format import đơn hàng mới

Cột file (form mới, khác hẳn form cũ):

| Cột | Ý nghĩa | Match |
|---|---|---|
| Order ID | Mã đơn seller | — |
| SKU | SKU public mới (PV-WS01-BLK-S) | → tìm variant theo `sku` |
| Print Side | no print/1 side/2 side/3 side | → apply modifier + snapshot |
| Type Print | DTG/DTF/Embroidery | → apply modifier + snapshot |
| Shipping Method | Ship By Label / Ship By Seller | → phí ship + shippingType |
| Quantity | Số lượng | — |
| (địa chỉ, artwork, mockup, tracking, note…) | như hiện tại | — |

Match variant **theo `sku` public** (khác main-import cũ match theo `code`, stock-import cũ match theo `sku`). Provider suy ra từ `variant.providerId`. 3 trục tách ra đọc từ cột riêng, **không** tham gia tìm variant.

## 6. Ảnh hưởng fulfillment (backend)

- `order.service.ts` (~dòng 2626): thay `getOptionValue(variant.options, optionNames, 'SHIPPING TYPE')` bằng đọc `lineItem.shippingMethod`.
- `us-fulfill.service.ts` (~118), `hub-fulfill.service.ts` (~139): đang dùng `options[0]` làm sku → chuyển sang gửi `providerSku` (factory).
- `printcare / merchize / printify / printees` service: đang spread option axis theo tên → lấy `printSide`/`printType` từ line item field thay vì từ `variant.options`.
- `bee-fun.service.ts`: đọc Color/Size theo tên → **vẫn chạy** (Color/Size còn nguyên).
- Provider luôn nhận **factory SKU** (`providerSku`) để fulfill; user chỉ thấy SKU public.

## 7. Các phase triển khai

Mỗi phase: kết thúc bằng `npx tsc --noEmit` = 0 lỗi + detector `[]` + cập nhật doc tương ứng, rồi báo cáo chờ duyệt.

### P0 — Shared model (`packages/shared`)
- Thêm enum `PrintSide`, `PrintType`, `ProductShippingMethod`, `ProductType` (+ map viết tắt).
- `constants/color-code.ts` + helper `toColorCode`.
- Util `buildPublicSku(typeCode, colorCode, size)`.
- Sửa `product.dto.ts`: thêm `productType`, `typeCode`, `modifiers`; ràng buộc `optionNames`.
- Sửa `product-variant.dto.ts`: giữ `sku`/`providerSku` (đổi ý nghĩa, thêm comment).
- Sửa order DTO + `order.ts` import headers: thêm `printSide`/`printType`/`shippingMethod`; bộ header import mới.

### P1 — Backend product/variant (`apps/api/src/modules/product`)
- `product.entity.ts`: field `productType`, `typeCode`, `modifiers`.
- `product.service.ts` `createProviderVariants`/`updateProviderVariants`: sinh variant chỉ color×size; gen `sku` public; `providerSku` = factory SKU nhập vào; `hash` = color|size; typeCode auto-seq theo productType.
- `checkDuplicatedVariants`, `getVariantSummary`, aggregation option-summary (~285–303, 413–442): cập nhật cho 2 trục.
- `resolvePrice` giữ nguyên; (tuỳ chọn) endpoint tính finalPrice kèm modifier — hoặc để client tính.

### P2 — Backend order + fulfillment
- `order-item.entity.ts` + service: field mới `printSide/printType/shippingMethod` + snapshot delta.
- `processLineItems`: finalPrice = base + delta; ship theo `shippingMethod`; bỏ đọc `'SHIPPING TYPE'` từ options.
- Order import service (main): đổi mapping cột, match theo `sku` public, apply modifier từ 3 cột.
- Provider services (mục 6).

### P3 — FE product form (`apps/web/src/pages/catalogs/productForm`)
- `variationItem.tsx`: chỉ cho 2 trục Color/Size (bỏ add trục tự do, bỏ cap 5).
- `SalesInformation.tsx`: cartesian chỉ 2 trục; thêm khối cấu hình `modifiers` (bật option + nhập delta); nhập `productType`; hiện `typeCode` + SKU public (readonly, auto) + ô nhập factory SKU (`providerSku`).
- `index.tsx`: transfer payload theo model mới.

### P4 — FE catalog display
- `ProductDetail.tsx` + `productVariants/SelectVariantsItem.tsx` + `utils/product.ts`: picker Color/Size (2 trục) + selector riêng cho Print Side/Type Print/Shipping (đọc từ `product.modifiers`), mỗi option hiện `+$delta`; giá tính lại client theo mục 4.6; thay `option.includes('SELLER')` bằng shipping method đã chọn; hiện SKU public (ẩn factory).

### P5 — FE order import (form MỚI)
- Trang/component import đơn mới, bố cục khác hẳn form cũ; cột theo mục 5; match theo SKU public; preview + validate (SKU không tồn tại, option không bật…).

### P6 — FE pricing pages
- `SelectVariantModal.tsx`, `PriceGroupItemTable.tsx`, `CustomerPriceTable.tsx`, `UserPricingDrawer.tsx`: hiển thị ít variant hơn + SKU public (ẩn factory). Phần lớn tự động, chỉ chỉnh nhãn/cột.

### P7 — Docs
- Cập nhật `Catalogs.md` (model variation mới, SKU scheme, modifiers), `AllOrders.md` (form import mới, line item field), `Pricing.md` (giá base + modifier), `Design_System.md` (nếu đổi UI selector). Đánh dấu plan này DONE.

## 8. Rủi ro & lưu ý

- **`hash` đổi công thức** (2 trục) → mọi lookup theo hash phải đồng bộ; vì import lại từ đầu nên không vướng dữ liệu cũ.
- **Đọc `'SHIPPING TYPE'` từ options** (`order.service.ts:2626`) là điểm dễ vỡ nhất — phải repoint sang field mới, nếu không path giá ship-by-seller bị bỏ âm thầm.
- **Provider cần factory SKU** để fulfill → tuyệt đối không thay `providerSku` bằng SKU public ở luồng gửi provider.
- **Không lộ `providerSku`** ra FE/partner API (kiểm tra `partner-api.service.ts`, các endpoint developers, order export headers).
- Modifier delta để cấp product (không per-provider) — chấp nhận giới hạn này lần đầu.

## 9. Xác minh mỗi phase
`npx tsc --noEmit` = 0 lỗi; `node ~/.claude/skills/impeccable/scripts/detect.mjs --json <files>` = `[]`; cập nhật doc; báo cáo chờ duyệt trước khi sang phase kế.
