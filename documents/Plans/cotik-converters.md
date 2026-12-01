> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Tài liệu: Cotik → PrintEra & Cotik → Printverse

Hai công cụ chuyển đổi file đơn hàng xuất từ **Cotik** sang định dạng import của 2 nhà in
**PrintEra** và **Printverse**.

| | Cotik → PrintEra | Cotik → Printverse |
|---|---|---|
| File nguồn | `persionalfe/src/pages/cotikToPrintEra/index.jsx` | `persionalfe/src/pages/cotikToPrintverse/index.jsx` |
| Route | `/cotik-to-printera` | `/cotik-to-printverse` |
| Component | `CotikToPrintEra` | `CotikToPrintverse` |
| API lấy product | `GET /printera/products/{productId}` | `GET /printverse/products/{productId}` |
| Định danh variant | trả **`code`** (`Variant ID`) | trả **`sku`** (cột `SKU`) |
| Sheet output | tên sheet `PrintEra` | tên sheet `Printverse`, bám sheet «3. Paste» của `docs/import-order-mau-2.xlsx` |

> Cả hai đều là tool **client-side thuần** (React + antd + [SheetJS `xlsx`]): đọc file trên
> trình duyệt, gọi API lấy chi tiết product để dò variant, rồi cho tải file `.xlsx` — **không**
> lưu gì lên server.

---

## 1. Luồng xử lý chung (giống nhau ở cả 2 tool)

```
Upload .csv/.xls/.xlsx  (react-dropzone)
        │
        ▼
XLSX.read → sheet đầu tiên → sheet_to_json({ defval: '' })
        │
        ▼
forwardFillOrderFields()   ── fill xuống các dòng item phụ trống orderId
        │
        ▼
filter isExcludedSkus()    ── loại dòng skus = 1..9 hoặc #1..#9
        │
        ▼
với mỗi dòng:  parseSkus(skus) → { color, type, size }
               getPrintSide(row) → 'Front' | 'Back' | '2 Side' | 'Blank'
        │
        ▼
getProductIdForType(type) → gom danh sách productId cần fetch (Set, unique)
        │
        ▼
fetchProductDetail(pid) song song (Promise.all) → productCache
        │
        ▼
với mỗi dòng: dò variant (findVariantCode / findVariantSku) → mapRow(...)
        │
        ▼
setConvertedRows → xem trước bằng Table → handleDownload → downloadXlsx()
```

### 1.1. Định dạng file nguồn (từ Cotik)
Các cột (field) được dùng: `id`, `skus`, `design_front`, `design_back`, `address`, `name`,
`image`, `label`, `tracking_number`, và các field forward-fill: `price`, `est`, `phone`,
`buyer_note`, `shop_name`, `shop_note`, `email_member`, `create_time`.

### 1.2. `forwardFillOrderFields(rows)`
Đơn nhiều sản phẩm được Cotik xuất thành 1 dòng "chính" (có `id`) + các dòng item phụ **trống
`id`**. Hàm này lấy dòng chính gần nhất phía trên để fill xuống cho dòng phụ các field:
`id, label, tracking_number, price, est, name, address, phone, buyer_note, shop_name, shop_note,
email_member, create_time` (chỉ fill field nào đang trống).

### 1.3. `isExcludedSkus(value)`
Regex `^#?[1-9]$` — các dòng có `skus` chỉ là một chữ số `1..9` hoặc `#1..#9` là dòng rác/đánh
số → bị loại. Số dòng bị loại được báo lại trong message.

### 1.4. `parseSkus(skus)` → `{ color, type, size }`
`skus` dạng `"<màu>, <loại áo><size>"`, tách bằng dấu phẩy:
- **color** = phần tử `[0]`, đã bỏ chú thích trong ngoặc `( ... )` và gộp khoảng trắng. Giữ
  nguyên màu nhiều chữ (`"Navy Blue"`, `"Aqua Green"`).
- **size** = token cuối của phần tử `[1]`, regex `/[\s-]+([0-9]*x*[sl]|m)\s*$/i` → bắt
  `S/M/L/XL/2XL/XXL...` ngăn bởi khoảng trắng **hoặc** dấu gạch (`"Wash Tshirt-XL"`,
  `"Washed T-Shirt S"`). Không match → fallback: tách theo khoảng trắng, token cuối là size.
- **type** = phần còn lại phía trước size (vd `"Wash T-Shirt"`, `"Hoodie"`).

### 1.5. `getPrintSide(row)`
Suy từ sự hiện diện của design:

| design_front | design_back | Print Side |
|---|---|---|
| có | có | `2 Side` |
| có | trống | `Front` |
| trống | có | `Back` |
| trống | trống | `Blank` |

### 1.6. `normalizeSize(size)`
Chuẩn hoá size về chữ thường và quy `xxl→2xl`, `xxxl→3xl` (regex `^(x+)l$`), `xl` giữ nguyên.

### 1.7. `normalizeType` / `isWashedType` / `getProductIdForType`
- `normalizeType`: bỏ hết ký tự không phải `a-z`, về chữ thường (`"Wash T-Shirt"` → `"washtshirt"`).
- `isWashedType`: chỉ cần chứa `"wash"` → tính là áo washed.
- `getProductIdForType(type)`: map type → productId. **Phải check `washed` trước, và
  `sweatshirt` trước `shirt`** (vì `sweatshirt` chứa substring `shirt`).

| type | productId |
|---|---|
| Washed Hoodie | `TFME707ICFSQBW41` |
| Washed Tanktop | `B4QD7KLWAFZJ2YMI` |
| Washed Sweatshirt | `''` (chưa hỗ trợ) |
| Washed Shirt | `FLEKEY647Y69S6SH` |
| Hoodie | `KPA92RSV2O26E0WE` |
| Sweatshirt | `QTRFR8MLPV4ZQTIX` |
| Shirt (thường) | `V66MY1HG73WB7UD1` |
| không nhận diện | `''` → dòng bị tính vào `missing product` |

*(Cả hai tool dùng chung bộ productId này.)*

### 1.8. `mapRow(...)` — tách địa chỉ
`splitAddress(row.address)` cắt theo dấu phẩy. Xử lý 2 kiểu địa chỉ:
- **5 phần** → `line1 = [0]`, `city = [1]`, `region = [2]`, `zip = [4]`.
- **khác** (6 phần) → `line1 = [0]`, `city = [2]`, `region = [3]`, `zip = [5]`.

`stripLeadingApostrophe` bỏ dấu `'` đầu chuỗi (Cotik hay thêm `'` để ép text cho Order ID /
tracking number).

### 1.9. `downloadXlsx(rows, filename)`
Build AOA từ `OUTPUT_HEADERS`, tạo sheet. Với các cột trong `TEXT_FORCED_COLUMNS`
(`['Order ID', 'Tracking number', 'Zip']`) → ép kiểu ô về **text** (`t='s'`, `z='@'`) để Excel
không tự chuyển sang số / mất số 0 đầu.

---

## 2. Điểm KHÁC BIỆT cốt lõi: dò variant

Đây là chỗ 2 tool khác nhau nhất, vì **cấu trúc variant của PrintEra và Printverse khác nhau**.

### 2.1. PrintEra — `findVariantCode(...)` → trả `code`
Match theo **vị trí cố định** của mảng `variant.options`, và phân biệt số chiều theo loại áo:

- **Hoodie / Washed Hoodie / Washed Tanktop (4 chiều):**
  `opts = [color, size, printSide, shipping]`
- **T-Shirt thường / Washed T-Shirt (5 chiều — thêm "Type Print"):**
  `opts = [color, size, printSide, shipping, typePrint]`
  → chỉ **T-Shirt thường** (`isRegularShirtType`) mới có chiều `typePrint`, và caller **ép
  `typePrint = 'dtf'`** khi match.

Hằng số mặc định khi match: `DEFAULT_PRINT_SIDE = '2 side'`, `DEFAULT_SHIPPING = 'ship by label'`.
Điều kiện match: `color && size && printSide && shipping` (và `typePrint` nếu có) đều bằng nhau
(so sánh lowercase + `normalizeSize`).

`isRegularShirtType(type)`: là `shirt` **và không** phải hoodie/tanktop/sweatshirt/washed.

### 2.2. Printverse — `findVariantSku(...)` → trả `sku`
Match **động theo `productDetail.optionNames`** thay vì vị trí cứng — an toàn hơn khi thứ tự /
số chiều đổi:

- `classifyOptionName(name)` map tên dimension → khoá chuẩn: chứa `color`→`color`,
  `size`→`size`, `print`→`printSide`, `ship`→`shipping`, còn lại→`null` (bỏ qua).
- Số chiều thực tế của Printverse:
  - **T-Shirt / Wash T-Shirt** → `["Color","Size"]` → chỉ match **color + size**.
  - **Hoodie / Washed Hoodie / Sweatshirt / Wash Tanktop** →
    `["Color","Size","Print Side","Shipping Method"]` → match thêm **printSide + shipping**.
- **Không sản phẩm nào có chiều "Type Print" trong variant** — `Type Print` chỉ là cột output.

Hằng số mặc định: `DEFAULT_SHIPPING = 'Ship By Label'`, `DEFAULT_TYPE_PRINT = 'DTF'`.

> ⚠️ **Quan trọng:** Printverse lấy **`variant.sku`** (vd `PV-TS01-BLK-S`) đưa vào cột `SKU`,
> **KHÔNG** phải `variant.code`.

Cả hai matcher đều log chi tiết ra console (`console.group`, bảng near-miss cùng color+size khi
NO MATCH) để debug parse Color/Size.

---

## 3. Định dạng OUTPUT

### 3.1. PrintEra (`OUTPUT_HEADERS`, 28 cột)
`Order ID, skuId, Shipping Method, First name, Last name, Country, Region, Address line 1,
Address line 2, City, Zip, Product name, Provider Optional SKU, Provider, Variant ID, Color,
Size, Print area, Quantity, Front des, Back des, Left artwork url, Right artwork url,
Mockup url 1, Mockup url 2, Shipping label url, Tracking number, Seller Note`

Giá trị đáng chú ý:
- `Shipping Method` = `Standard` (cố định)
- `Country` = `us`
- `Variant ID` = `code` từ `findVariantCode`
- `Color` / `Size` = từ `parseSkus`
- **`Print area`**: chỉ `2 Side` (khi đủ 2 design) hoặc `1 Side` (Front/Back/Blank đều gộp thành
  `1 Side`)
- `Front des` / `Back des` = `design_front` / `design_back`
- `Mockup url 1` = `Mockup url 2` = `row.image`
- `Quantity` = `1`

### 3.2. Printverse (`OUTPUT_HEADERS`, 23 cột — theo sheet «3. Paste»)
`Order ID, First name, Last name, Country, Region, Address line 1, Address line 2, City, Zip,
SKU, Print Side, Type Print, Ship By, Quantity, Front artwork url, Back artwork url,
Left artwork url, Right artwork url, Mockup url 1, Mockup url 2, Shipping label url,
Tracking number, Seller Note`

Giá trị đáng chú ý:
- `Country` = `US`
- `SKU` = `sku` từ `findVariantSku`
- **`Print Side`** = giữ nguyên `Front / Back / 2 Side / Blank` (khác PrintEra: không gộp `1 Side`)
- `Type Print` = `DTF` (cố định)
- `Ship By` = `Ship By Label` (cố định)
- `Front artwork url` / `Back artwork url` = `design_front` / `design_back`
- `Mockup url 1` = `Mockup url 2` = `row.image`
- `Quantity` = `1`

---

## 4. Cảnh báo / edge case cần review thủ công

Sau khi convert, message tổng kết báo: số dòng đã loại (skus 1-9/#1-#9), số dòng **missing
product** (không nhận diện được loại áo), số dòng **missing variant** (không tìm thấy variant khớp).

Các điểm cần soi lại trước khi import:
1. **Ship By Seller:** cả 2 tool mặc định ship **by label**. Với nhóm áo 4 chiều
   (Hoodie/Sweatshirt/Tanktop/Washed Hoodie), `shipping` là 1 phần của variant → nếu đơn thực tế
   cần *Ship By Seller* thì variant (`code`/`sku`) có thể **không khớp**.
2. **Region / City / Zip:** tách địa chỉ theo dấu phẩy nên với địa chỉ định dạng lạ có thể lệch cột.
3. **Washed Sweatshirt** hiện trả productId rỗng → luôn missing product.
4. **parse Color/Size:** nếu variant NO MATCH, xem console (bảng near-miss cùng color+size) để
   kiểm tra lại `parseSkus`.

---

## 5. Ghi chú kỹ thuật
- Thư viện: `react`, `antd` (`Alert/Button/Popover/Spin/Table/message`), `react-dropzone`,
  `xlsx` (SheetJS). Gọi API qua `callApi` (`../../apis`).
- Nhận file: `.csv`, `.xls`, `.xlsx` (một file/lần).
- State: `isLoading`, `fileName`, `convertedRows`. Tên file tải xuống:
  `<tên gốc>-printera.xlsx` / `<tên gốc>-printverse.xlsx`.
- Backend proxy: `/printera/products/{id}` và `/printverse/products/{id}` (ẩn domain nhà in khỏi FE).
