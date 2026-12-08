# Catalog Studio

Từ 1 ảnh phôi trơn, dựng bộ sản phẩm đồng nhất cho HasaPrint: ảnh đại diện theo khung thương hiệu, ảnh nền trơn, và dữ liệu chuẩn (tên, mô tả, guide, Color × Size, giá). Bộ này được nhập vào web qua **Tools → Catalog Studio**, tab này mở form Create Product đã điền sẵn.

Có 2 cách dùng:

- **Giao diện Studio (khuyên dùng):** chạy `pnpm studio` rồi mở http://localhost:2010.
  - Kéo thả ảnh phôi, điền tên, category, màu, size, giá, thời gian và 3 thẻ.
  - Kéo thanh trượt cỡ/vị trí sản phẩm, chọn model tách nền. Bấm **Lưu & dựng ảnh** là xem ảnh ngay.
  - Ô **Nhờ Claude**: "Tự điền từ ảnh" (Claude xem ảnh, điền tên, category, thẻ, mô tả; không đoán giá/màu/size) hoặc gõ yêu cầu sửa, ví dụ "phóng to một chút, viết lại mô tả ngắn hơn". Claude Code trên máy (`claude -p`, mặc định model Sonnet, đổi bằng env `STUDIO_MODEL`) chỉ được sửa file spec, sau đó server tự dựng lại ảnh. Mỗi lần mất khoảng 20–90 giây và dùng hạn mức gói Claude của bạn.
  - Server ở `catalog-studio/app/` (Node thuần, không thêm thư viện), chỉ nghe `127.0.0.1`.
- **Trong Claude Code:** thả ảnh vào `inbox/` rồi gõ `/them-san-pham` (skill ở `.claude/skills/them-san-pham/`).
- **Ngay trong trang Edit Product trên web (SuperAdmin):** nút **Dựng ảnh chuẩn** cạnh mục Images. Chọn ảnh phôi, điền 3 thẻ, kéo bố cục, xem ảnh, nhờ Claude sửa nếu cần, rồi bấm **Đẩy lên R2 & thêm vào ảnh** và **Save**. Cách này chỉ làm ảnh, không tạo spec hay `product.json` (xem `documents/FunctionDescription/Tools.md`).

## Thư mục

| Thư mục | Nội dung | Commit? |
|---|---|---|
| `inbox/` | Ảnh phôi `<slug>.png/.jpg`, kèm ghi chú tuỳ chọn `<slug>.txt` (giá, màu, size, ngày sản xuất, nhà cung cấp...) | Không |
| `specs/` | `<slug>.json`: nguồn dữ liệu của từng sản phẩm, sửa ở đây rồi build lại | Có |
| `out/<slug>/` | `01-thumbnail.png`, `02-clean.png`, `product.json` (dùng để nhập), `cutout.png` (cache tách nền) | Không |

Build: `cd apps/api && node scripts/catalog-studio/build.js ../../catalog-studio/specs/<slug>.json`

Cần cài rembg ở venv `C:\Users\Admin\hasaprint-local\rembg-venv` (`python -m venv rembg-venv` rồi `rembg-venv\Scripts\python -m pip install "rembg[cpu,cli]"`). Lần chạy đầu sẽ tự tải model `isnet-general-use` (~180MB).

## Định dạng spec

```json
{
  "slug": "gildan-5000-tee",
  "title": "Gildan 5000 Unisex Heavy Cotton T-Shirt",
  "image": "../inbox/gildan-5000-tee.png",
  "madeIn": "US",
  "category": "T-Shirt",
  "productionTime": [1, 2],
  "shippingTime": [3, 7],
  "colors": ["Black", "White"],
  "sizes": ["S", "M", "L", "XL", "2XL"],
  "price": 6.5,
  "priceBySize": { "2XL": 7 },
  "badges": [
    { "icon": "TShirt", "line1": "100% COTTON", "line2": "GILDAN 5000" },
    { "icon": "Ruler", "line1": "38 × 58 CM", "line2": "PRINT AREA" },
    { "icon": "Clock", "line1": "1–2 DAYS", "line2": "PRODUCTION" }
  ],
  "description": "<p>...</p>",
  "sizeGuide": "<table>...</table>",
  "printGuide": "<ul>...</ul>",
  "importantNotes": "<ul>...</ul>",
  "notes": "Cần xác nhận: ..."
}
```

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| `slug` | ✓ | a-z, 0-9, `-`. Trùng tên file ảnh trong `inbox/` |
| `title` | ✓ | Theo quy tắc đặt tên bên dưới |
| `image` | ✓ | Đường dẫn ảnh phôi, tính từ `specs/` |
| `madeIn` | | Mặc định `US`; hiện trên nhãn "MADE IN …" |
| `category` | ✓ | Tên category **con** đúng như trên web (vd `T-Shirt`, `Tumbler`, `Washed Baseball Cap`). Tab Catalog Studio tự chọn theo tên |
| `productionTime`, `shippingTime` | ✓ / | `[min, max]` số ngày |
| `colors`, `sizes` | ✓ | Tên màu viết hoa chữ đầu (`Sport Grey`). Size dùng `S, M, L, XL, 2XL…`, một size thì dùng `One Size`, cốc/bình thì dùng dung tích (`20oz`) |
| `price` | ✓ | Giá bán mặc định cho mọi variant (USD) |
| `priceBySize` | | Ghi đè giá theo size |
| `badges` | ✓ | Đúng 3 thẻ trên ảnh đại diện; thẻ thứ 3 luôn là số ngày sản xuất |
| `description` | ✓ | HTML, theo mẫu mô tả bên dưới |
| `sizeGuide`, `printGuide`, `importantNotes` | | HTML |
| `notes` | | Những điểm cần người duyệt xác nhận; hiện màu cam trong tab Catalog Studio, không lưu vào sản phẩm |
| `layout` | | Chỉ dùng khi dựng ảnh: `scale` (0.5–1.3, mặc định 1), `offsetX`/`offsetY` (px trên ảnh 1200). Bề ngang sản phẩm tối đa 680px để không đè lên thẻ |
| `rembgModel` | | `isnet-general-use` (mặc định) \| `u2net` \| `birefnet-general` \| `silueta`. Đổi giá trị này thì ảnh được tách nền lại |

Phí ship, giá provider và Factory SKU không có trong spec, được nhập ở form Create Product. `layout` và `rembgModel` không được ghi ra `product.json`.

## Quy tắc đặt tên

`[Dung tích/định lượng] [Hãng + mã phôi] [Đối tượng] [Chất liệu/kiểu] [Loại sản phẩm] [(phân biệt)]`, Title Case, tiếng Anh, bỏ phần nào không có.

- Ví dụ: `Gildan 5000 Unisex Heavy Cotton T-Shirt`, `20oz Stainless Steel Skinny Tumbler`, `280GSM Sherpa Fleece Blanket`, `Washed Denim Baseball Cap`.
- Không đưa vào tên: "Made in …", số màu, kích thước vùng in, thông tin ship, chữ "Custom/Personalized", ngoặc chú thích kiểu `( Ship by tiktok)`. Những thông tin này thuộc badge, guide hoặc notes.

## Mẫu mô tả (`description`)

```html
<p>Một câu giới thiệu: phôi gì, hợp với kiểu thiết kế/dịp nào.</p>
<h3>Features</h3>
<ul><li>3–5 ý ngắn: form dáng, cảm giác, điểm nổi bật nhìn thấy được</li></ul>
<h3>Material</h3>
<ul><li>Chất liệu, định lượng, hãng/mã phôi</li></ul>
<h3>Print Method</h3>
<ul><li>DTG / DTF / Sublimation / Embroidery / UV… và vị trí in</li></ul>
<h3>Care</h3>
<ul><li>Hướng dẫn giặt/vệ sinh</li></ul>
```

Chỉ ghi điều nhìn thấy trên ảnh hoặc có trong ghi chú. Thông số đoán được (chất liệu, cách in, định lượng) phải được liệt kê trong `notes` để người duyệt xác nhận.

## Icon thẻ hay dùng

Tên file trong `apps/web/node_modules/@phosphor-icons/react/dist/defs/`:

| Ý nghĩa | Icon |
|---|---|
| Sản xuất | `Clock` |
| Áo | `TShirt` |
| Kích thước / vùng in | `Ruler` |
| Cách in | `Printer` |
| Vải / chất liệu | `Stack` |
| Giữ nhiệt | `Thermometer` |
| Kiểu dáng | `Sparkle` |
| Đóng gói | `Package` |
| Thân thiện môi trường | `Leaf` |
| Không thấm | `Drop` |
| Bền | `ShieldCheck` |
| Mềm | `Feather` |
