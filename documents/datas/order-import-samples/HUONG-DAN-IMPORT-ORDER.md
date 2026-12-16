# Hướng dẫn Import / Paste đơn hàng (định dạng theo SKU, cột HasaPrint)

> Trang: **Orders → All Orders → Import order** (`/orders/import`).
> Bộ file mẫu nằm cùng thư mục này:
> - `1_import-orders-NORMAL-shipping.csv` — tự nhập địa chỉ, hệ thống tạo label
> - `2_import-orders-LABEL-shipping.csv` — bạn đã có shipping label + tracking (TikTok/Amazon…)
> - `3_import-orders-MULTI-item.csv` — 1 đơn nhiều sản phẩm (nhiều dòng cùng Order ID)
> - `4_paste-example (TAB, no header).txt` — mẫu để dán qua nút **Paste Orders** (chỉ SuperAdmin)
> - File template tải trên web: `hasaprint-order-template.csv` (25 cột theo thứ tự §5)

---

## 0. Vì sao import cũ bị SAI (đọc trước)

Hệ thống đã đổi mô hình variant: **variant chỉ còn Color × Size**. Các trục **Print Side / Type Print / Ship By** tách ra thành **cột riêng**. Cột **Print area cũ đã bỏ** — số mặt in **tự suy từ Print Side** (2 Side/3 Side ⇒ in 2 mặt, cần cả Front + Back artwork). Hệ quả:

1. **Phải dùng SKU public mới** dạng `<TYPECODE>-<COLOR>-<SIZE>` (vd `TEE01-BLACK-M`, `TUMBLER02-WHITE-20OZ`), **không** dùng `Variant ID` 8 ký tự kiểu cũ hay SKU factory (`DG004-...`). Sai SKU → lỗi **`Variant not found`**.
2. **Print Side / Type Print / Ship By phải khớp CHÍNH XÁC tên option của sản phẩm** (khớp hệt, phân biệt hoa/thường). Nếu gõ sai (vd `front` thay vì `Front`, hay để trống), hệ thống **không báo lỗi** nhưng **cộng delta = 0 → sai giá**. Đây là lỗi âm thầm hay gặp nhất của template cũ.
3. Cột `Variant Label`, `Variant Option 1..5` của template cũ **không còn dùng** để dựng đơn — bỏ đi.

> Muốn biết option đúng của 1 sản phẩm: mở sản phẩm trong **Product Manager** → xem **SKU public** của từng biến thể và danh sách **Print Side / Type Print / Ship By** (modifier).

---

## 1. Hai cách nạp đơn

| Cách | Thao tác | Header | Phân tách |
|---|---|---|---|
| **Upload File** | Chọn file `.csv` | **CÓ dòng header** (tên cột như bảng §3) | dấu phẩy `,` |
| **Paste Orders** | Dán text vào ô | **KHÔNG có header** | **Tab** (copy từ Excel/Sheets) hoặc `,` |

- Upload đọc theo **tên cột** ở dòng header → thứ tự cột tùy ý, thiếu cột không sao.
- Paste đọc theo **vị trí cột cố định** (xem §5) → phải giữ đúng thứ tự & đủ số cột (kể cả ô trống).
- Tối đa **400 dòng** mỗi lần.
- **Tên cột cũ vẫn được nhận** (vd `Order ID`, `SKU`, `Print Side`, `Ship By`, `Address line 1`, `Front artwork url`…): web tự quy về cùng field. So khớp tên cột **không phân biệt hoa thường/khoảng trắng/ký tự đặc biệt**.

---

## 2. Hai kiểu vận chuyển (quyết định cột bắt buộc)

Hệ thống tự nhận diện theo việc bạn có điền `Label URL` + `Tracking Code` hay không:

**A. NORMAL (không có label)** — hệ thống tự tạo label từ địa chỉ. **Bắt buộc:**
`Recipient First Name`, `Street 1`, `City`, `State`, `Postal Code`, `Country Code`.

**B. LABEL (đã có sẵn label)** — dán đơn kèm label. **Bắt buộc:**
`Label URL` **và** `Tracking Code` (phải đi cùng nhau). Địa chỉ khi đó không bắt buộc.

**Bắt buộc cho CẢ HAI kiểu:** `Order Number`, `Product SKU`, `Qty` (≥1), và **thiết kế** (ít nhất một trong `Design Front` / `Design Back`). Nếu **Print Side là loại 2 mặt** (`2 Side`/`3 Side`) thì **cần cả Front lẫn Back**.

---

## 3. Bảng cột (Upload CSV)

| Cột (header) | Bắt buộc | Giá trị hợp lệ / ghi chú |
|---|---|---|
| `Order Number` | ✅ | Mã đơn của bạn, **không chứa dấu `+`**. Nhiều dòng cùng `Order Number` = 1 đơn nhiều sản phẩm |
| `Store name` | — | Tên store (khớp store trong hệ thống); sai/không có → đơn vẫn tạo, chỉ không gắn store |
| `Platform` | — | `None` / `Tiktok` / `Amazon` / `Etsy` (mặc định None) |
| `Marketplace` | — | `Tiktok`/`Amazon`/`Etsy`/`Ebay`/`Temu`/`Shein`/`Walmart`/`Shopify`/`WooCommerce` |
| `Shipping Method` | — | `Standard` (mặc định) / `Expedited` / `1` / `3` / `6` |
| `Production Line` | — | `Standard` / `FlashShipLine3` / `FlashShipLine6` |
| `Recipient First Name` | ✅ (Normal) | |
| `Recipient Last Name` | — | |
| `Email`, `Phone` | — | |
| `Street 1` | ✅ (Normal) | |
| `Street 2` | — | |
| `City` | ✅ (Normal) | |
| `State` | ✅ (Normal) | Mã bang, vd `FL`, `CA` |
| `Postal Code` | ✅ (Normal) | |
| `Country Code` | ✅ (Normal) | vd `US` |
| `Product name` | — | Chỉ để tham chiếu; việc khớp dựa vào **SKU** |
| `Product SKU` | ✅ | **SKU public** (vd `TEE01-BLACK-M`). Là căn cứ khớp variant |
| `Color`, `Size` | — | Chỉ hiển thị; màu/size thật đã nằm trong SKU |
| `Print Sides` | ✅* | **Khớp hệt** tên option của sản phẩm (vd áo: `Blank`/`Front`/`Back`/`2 Side`; denim: `No Print`/`1 Side`/`2 Side`/`3 Side`). **Cũng quyết định số mặt in** (đã gộp `Print area`): `2 Side`/`3 Side` ⇒ cần cả Front + Back artwork |
| `Print Method` | ✅* | Khớp hệt (vd áo: `DTG`/`DTF`). Sản phẩm **không có** trục này (vd denim) → để trống |
| `Fulfillment` | ✅* | `Customer Label` (có label) hoặc `Factory Label` (không có label); để trống thì tự điền theo label. Tên cũ `Ship By Label`/`Ship By Seller` vẫn nhận |
| `Qty` | ✅ | Số nguyên ≥ 1 |
| `Design Front` | ✅** | URL hợp lệ |
| `Design Back` | ✅** | URL hợp lệ (bắt buộc khi Print Side là loại 2 mặt) |
| `Mockup 1` | — | Một số provider yêu cầu mockup — nên điền cho chắc |
| `Label URL` | ✅ (Label) | URL tải được của label (PDF/ảnh). Google Drive: để link share công khai |
| `Tracking Code` | ✅ (Label) | Không chứa dấu `+` |
| `Notes` | — | Ghi chú (vd `PKD1`) |

\* `Print Sides` / `Print Method` / `Fulfillment`: **không bắt buộc về mặt cú pháp**, nhưng nếu để trống/sai tên thì **giá phụ (delta) = 0** → **sai giá**. Luôn điền đúng theo option của sản phẩm.
\** Cần **ít nhất một** trong Front/Back (design không được rỗng).

---

## 4. Đơn nhiều sản phẩm (multi line-item)

- Mỗi sản phẩm = 1 dòng, **dùng chung `Order Number`**.
- **Mỗi dòng vẫn phải điền đủ địa chỉ** (Normal) hoặc label (Label) — hệ thống validate từng dòng; phần đơn (địa chỉ, ship) lấy theo dòng đầu, các dòng sau chỉ bổ sung line-item.
- Xem `3_import-orders-MULTI-item.csv` (đơn `HS-3001` có 2 áo denim khác màu).

---

## 5. Thứ tự cột của Paste Orders (KHÔNG header, phân tách Tab — chỉ SuperAdmin thấy ô dán)

```
Order Number | Product SKU | Qty | Print Sides | Print Method | Fulfillment |
Design Front | Design Back | Design Left | Design Right | Mockup 1 | Mockup 2 |
Recipient First Name | Recipient Last Name | Street 1 | Street 2 | City | State | Postal Code | Country Code |
Email | Phone | Label URL | Tracking Code | Notes
```

- 25 cột, **thứ tự cố định** = đúng thứ tự cột của file template (`ORDER_IMPORT_COLUMNS` trong `packages/shared/constants/order.ts`).
- Paste **không có** `Store name` / `Platform` / `Marketplace` / `Production Line` / `Shipping Method`; khi trống dùng mặc định (Platform=None, Shipping Method=Standard, Production Line=Standard). Cần set thì dùng **Upload CSV** và tự thêm cột.
- Copy từ Excel/Sheets: bôi các dòng **không gồm header** → dán vào ô. Cột trống vẫn phải giữ đủ Tab.
- Tool PE → HS / Cotik → HS / PV → HS copy/xuất đúng 25 cột theo thứ tự này.

---

## 6. Quy trình import an toàn

1. Bấm **Upload File** (chọn 1 file mẫu) hoặc **Paste Orders**.
2. Xem **bảng preview**: ô đỏ = lỗi validate (SKU/quantity/địa chỉ…). SKU khớp sẽ hiện tên provider.
3. Sửa hết ô đỏ → bấm **Import**. Kết quả hiện ngay trên màn hình (không tải file): đơn lỗi màu đỏ ở trên kèm lý do, đơn thành công màu xanh ở dưới kèm mã đơn.
4. Có lỗi → sửa đúng dòng đó rồi import lại (chỉ các đơn lỗi).

---

## 7. Lỗi hay gặp → cách xử lý

| Thông báo / hiện tượng | Nguyên nhân | Cách sửa |
|---|---|---|
| `Variant not found` / `Variant ID not found` | SKU sai, dùng SKU factory (`DG004-…`) hoặc Variant ID cũ | Dùng **SKU public** (vd `TEE01-BLACK-M`) đúng của sản phẩm |
| `SKU or Variant ID is required` | Thiếu cột SKU | Điền `Product SKU` |
| `Design cannot be empty` | Thiếu cả Front lẫn Back | Điền ít nhất 1 artwork; nếu Print Side là 2 mặt (`2 Side`/`3 Side`) cần cả 2 |
| `Back/Front artwork URL is required when print area is 2 side` | Print Side là 2 mặt nhưng thiếu 1 artwork | Điền cả Front + Back |
| `... is required for normal shipping` | Thiếu địa chỉ (Normal) | Điền First name/Address line 1/City/Region/Zip/Country |
| `Tracking number is required …` / `Shipping label URL is required …` | Chỉ có 1 trong 2 | Với Label phải có **cả** label url **và** tracking |
| `Shipping label url is invalid` | Link label không tải được/expired | Dùng link label còn sống, công khai |
| **Giá đơn bị sai** (không báo lỗi) | `Print Sides`/`Print Method`/`Fulfillment` sai tên hoặc để trống | Điền **khớp hệt** tên option của sản phẩm |
| `External ID cannot contain "+"` | `Order Number` có dấu `+` | Bỏ dấu `+` |

---

## 8b. File Google Sheets có tô màu — `import-order-mau.xlsx`

Mở/Import vào Google Sheets (File → Import → Upload). **File này vẫn dùng tên cột cũ** (`Order ID`, `SKU`, `Print Side`…) — vẫn import được vì web nhận cả tên cũ, nhưng gửi cho seller thì dùng template tải trên web. Giữ nguyên màu header:

- 🟥 **Đỏ = BẮT BUỘC** (thiếu → import lỗi).
- 🟧 **Cam = phải khớp đúng tên option của sản phẩm** (Print Side / Type Print / Ship By) — sai/thiếu thì **delta = 0 → sai giá** (không báo lỗi). *(Print Side cũng quyết định số mặt in — đã gộp `Print area`.)*
- ⬜ **Xám = tuỳ chọn** (có mặc định).

3 sheet: **Multi-item (Upload CSV)**, **Paste (no header)**, **Chú thích** (bảng đầy đủ Cột / Bắt buộc? / Mặc định). Di chuột vào từng header sẽ hiện ghi chú mặc định.

**Mặc định khi để trống (cột hay dùng):**

| Cột | Mặc định nếu trống |
|---|---|
| `Store name` | Không gắn store |
| `Platform` | `None` |
| `Marketplace` | (trống) |
| `Shipping Method` | `Standard` |
| `Production Line` | `Standard` |
| `Print Sides` / `Print Method` | delta = 0 (không cộng phụ phí in). Số mặt: `2 Side`/`3 Side` = 2 mặt, còn lại = 1 mặt |
| `Fulfillment` | không cộng phí ship của modifier |
| `Color` / `Size` / `Product name` | (trống — chỉ hiển thị/tham chiếu) |
| `Recipient Last Name`, `Email`, `Phone`, `Street 2`, `Mockup 1`, `Notes`, `Design Back` | (trống) |

> ⚠️ Các cột 🟥 không có mặc định — bỏ trống sẽ lỗi. `Qty` trống cũng lỗi (phải ≥ 1).

---

## 8. Lưu ý về file mẫu

- SKU và store trong file mẫu lấy từ **DB local hiện tại** (`TEE01-*`, `JACKET01-*` — có sau khi chạy `scripts/regen-public-sku.js --apply`, store `seller1 Default`) → import **local** chạy ngay.
- Nếu import lên **hệ thống khác/production**: thay `Product SKU` bằng SKU public thật ở Product Manager của hệ thống đó, và `Store name` bằng store có thật. Cấu trúc cột giữ nguyên.
- File `2_...LABEL...csv`: cột `Label URL` đang để chỗ trống `REPLACE_WITH_YOUR_LIVE_LABEL_ID` — thay bằng link label thật (tải được) thì đơn mới tạo thành công.
- Artwork trong mẫu trỏ tới 1 ảnh dev có thật; đổi sang artwork của bạn khi dùng thật.
