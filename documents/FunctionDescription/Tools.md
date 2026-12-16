# Tools (tab tiện ích)

Tab **Tools** (`/tools`) chứa các tool tiện ích, gồm các tab con: mỗi tool 1 tab + tab **Settings** (chỉ SuperAdmin).

## Phân quyền hiển thị

- Mặc định **không ai thấy** tab Tools; **SuperAdmin luôn thấy tất cả** tool + tab Settings.
- Tool trong `SUPER_ADMIN_ONLY_TOOLS` (`packages/shared/enums/tool-type.ts`, hiện là `nexus-clone`, `supplier-catalog`) **chỉ SuperAdmin** dùng: `getMyTools` không trả cho user khác dù có trong `tool_visibility`, tab Settings không hiện ô cấp quyền cho tool đó.
- Cấu hình theo **từng tool → danh sách userId** được thấy, chỉnh trong tab Settings (SuperAdmin). User có ít nhất 1 tool sẽ thấy mục "Tools" trên menu (Workspace group).
- Lưu ở `system_configs` key `tool_visibility` (`{ [toolKey]: userId[] }`), cache Redis `system_config:tool_visibility` — `SystemConfigService.set` tự cập nhật cache nên đổi cấu hình có hiệu lực ngay.
- FE: `useToolStore.fetchMyTools()` (gọi `GET /tools/my`) chạy khi MainLayout mount; menu (`menuConfig.tsx`) đọc store này.

## API (module `tool`, `apps/api/src/modules/tool/`)

Module không có collection riêng — visibility đọc/ghi qua `SystemConfigService`, data đơn qua `OrderRepository`.

- `GET /tools/my` — mọi user đã đăng nhập; trả `{ tools: ToolType[] }` user được thấy.
- `GET /tools/visibility`, `PATCH /tools/visibility` — SuperAdmin; đọc/ghi config `{ visibility }` (sanitize: chỉ nhận tool key hợp lệ, dedupe userId).
- `GET /tools/orbit-account`, `PATCH /tools/orbit-account` — SuperAdmin; xem/switch **tài khoản orbit active** cho việc đẩy design (`{ accounts, active }`; accounts từ env API: `main` = ORBIT_USERNAME/PASSWORD + ORBIT_ACCOUNTS; active lưu system-config `orbit_active_account`). UI: mục "Tài khoản hệ thống mới (Orbit)" trong tab Settings. Chi tiết behavior: `OrderReview.md` mục Multi-account orbit.
- `GET /system-configs/paid-notify-products`, `PATCH /system-configs/paid-notify-products` (module `system-config`, không phải `tool`) — SuperAdmin; chọn sản phẩm nào thì đơn Paid chứa sản phẩm đó mới gửi Telegram. UI: mục "Thông báo Telegram khi đơn Paid" trong tab Settings (`ToolSettings.tsx`, đặt ở đây để chung màn cấu hình SuperAdmin dù backend không thuộc module tool). Chi tiết behavior: `Notifications.md` §5.
- `POST /tools/price-check` — user phải được cấp tool `price-check` (hoặc SuperAdmin).
- `POST /tools/pe-to-hs`, `POST /tools/cotik-to-hs`, `POST /tools/pv-to-hs` — user phải được cấp tool tương ứng (hoặc SuperAdmin).
- `POST /tools/hapix-product`, `POST /tools/hapix-import-images` — tool `hapix-clone`.
- `POST /tools/nexus-product`, `POST /tools/nexus-import-images` — tool `nexus-clone`, chỉ SuperAdmin (`@Auth([RoleType.SuperAdmin])`).

Tool key định nghĩa ở `packages/shared/enums/tool-type.ts` (`ToolType`); DTO ở `packages/shared/dtos/tool.dto.ts`. Thêm tool mới: thêm key vào `ToolType` + đăng ký label/component trong `TOOL_META` (`apps/web/src/pages/tools/index.tsx`) + label trong `ToolSettings.tsx`.

## Tool: Price Check (tính giá đơn hàng loạt)

- Input: paste danh sách **Order ID = `externalId` của seller**, mỗi id 1 dòng.
- Phạm vi: tra đơn của **chính user đang dùng** (`externalId` unique theo `userId`). Admin/SuperAdmin có ô chọn seller để tra hộ (BE chặn: chỉ `isAdminRole` mới được truyền `userId` khác).
- Output: bảng giữ **nguyên thứ tự dòng như lúc paste** (kể cả dòng trống giữa chừng — giữ chỗ để paste ngược lại Excel thẳng hàng); giá = `order.total` (tổng giá trị đơn, đơn nhiều item trả 1 số duy nhất). Dòng không tìm thấy: highlight đỏ "Not found", giá trị copy/excel để trống.
- Nút **Copy cột giá** (mỗi dòng 1 giá, paste thẳng vào cột Excel) và **Download Excel** (2 cột: Order ID, Price). Tổng found/not found + sum hiển thị trên bảng.
- Giới hạn 2000 order id mỗi lần.

> **Cột output của 3 tool PE → HS / Cotik → HS / PV → HS:** bảng sửa vẫn theo 23 cột tên cũ (`HS_HEADERS` trong từng tool), nhưng nút **Copy** và **Download Excel** đổi sang đúng 25 cột hiện tại của Import Order (`ORDER_IMPORT_COLUMNS`, tên mới, đúng thứ tự ô dán) qua `toImportRow` / `importColumnLabel` (`apps/web/src/utils/orders.tsx`). Tên cột trong mô tả từng tool bên dưới là tên nội bộ cũ (`Order ID` = `Order Number`, `SKU` = `Product SKU`, `Print Side` = `Print Sides`, `Type Print` = `Print Method`, `Ship By` = `Fulfillment`…).

## Tool: PE → HS (convert form fulfill PrintEra → form Import Order HasaPrint)

Tham khảo nền: `Plans/cotik-converters.md` (định dạng 2 form và cách dò variant).

- Input: paste form fulfill **PrintEra 28 cột** (tab-separated, có/không dòng header đều được — dòng bắt đầu `Order ID` bị bỏ qua).
- Decode: BE (`POST /tools/pe-to-hs`) nhận danh sách **Variant ID** (code PE, vd `KWUGQV5T`), fetch product detail PrintEra qua `https://api.printera.space/api/v1/products/detail/{productId}` (cần User-Agent browser vì Cloudflare; cache Redis `pe_product:<id>` TTL 1h). Variants nằm ở `.data.providers[].variants[]`, options khớp thứ tự `.data.optionNames` → lấy **color + size** (index dò theo tên dimension chứa `color`/`size`).
- Map product: system-config `pe_to_hs_product_map` = `[{peProductId, hsProductId}]`, chỉnh trong Tools > Settings (SuperAdmin) — **dùng chung cho cả tool Cotik → HS**. Resolve id qua `resolvePvProductId`: config entry → `DEFAULT_PE_TO_HS_MAP` hard-code (PE Sweatshirt `QTRFR8MLPV4ZQTIX` → `NCCD2PQSOIV9LTE8` Unisex Crew Neck Sweatshirt; PE Washed Hoodie `TFME707ICFSQBW41` → `KOK2RKVPXKIBC43W` 400g Washed Distressed Hooded Sweatshirt — product HS cùng id "Made In US" cũ đã hidden) → dùng cùng productId 2 hệ.
- Tra SKU HS: tìm variant HS cùng productId theo **color + size** (so lowercase, normalize `xxl→2xl`), trả `variant.sku`. Tra trực tiếp không thấy → thử **alias màu** `HS_COLOR_ALIAS` (scoped theo product HS, dùng chung 2 tool): Sweatshirt mới `Apricot→San`; Washed Hoodie mới `Pink→Pink Red`, `Green→Army Green` (PE `Grey` không có màu tương ứng → báo lỗi).
- Output: form Import Order HS (bên trong dựng theo 23 cột tên cũ): địa chỉ/tên/tracking/label/mockup/artwork copy 1-1; `SKU` = kết quả tra; `Print Side` suy từ Front/Back des (cả 2 → `2 side`, 1 trong 2 → `1 side`, không có → `no print`); `Type Print` = `DTF`, `Ship By` = `Customer Label` cố định; `Quantity` giữ nguyên (trống → 1). Giữ nguyên thứ tự dòng.
- Bảng kết quả hiển thị **đủ 23 cột output** (tiêu đề hiện theo tên cột mới), mỗi ô là input **sửa trực tiếp được**; kèm 3 cột read-only đầu bảng (#, Lỗi, Product PE). Copy/Download dùng giá trị đã sửa. Điền tay ô SKU của dòng lỗi → bỏ đánh dấu lỗi dòng đó.
- Nút **Copy form HS** (TSV không header — dán thẳng vào ô paste Import Order) và **Download Excel** (kèm header, sheet `Hasaprint`). Dòng lỗi (Variant ID không decode được / thiếu map / không khớp color+size) highlight đỏ kèm lý do, cột SKU để trống.

## Tool: Cotik → HS (convert file đơn Cotik → form Import Order HasaPrint)

Tham khảo nền: `Plans/cotik-converters.md` (định dạng file Cotik và luật parse). FE `pages/tools/CotikToHsTool.tsx`.

- Input: **upload file** `.csv/.xls/.xlsx` xuất từ Cotik (react-dropzone, sheet đầu tiên). Xử lý client-side:
  - `forwardFillOrderFields`: đơn nhiều sản phẩm = 1 dòng chính (có `id`) + dòng item phụ trống `id` → fill xuống `id, label, tracking_number, price, est, name, address, phone, buyer_note, shop_name, shop_note, email_member, create_time` từ dòng chính gần nhất.
  - Loại dòng đánh số: `skus` = `1..9` hoặc `#1..#9`.
  - `parseSkus`: `skus` dạng `"<màu>, <loại áo><size>"` → color (bỏ chú thích trong ngoặc, giữ màu nhiều chữ), size (token cuối, regex bắt `S/M/L/XL/2XL/XXL...` ngăn bởi space hoặc `-`), type = phần còn lại. Riêng `skus` chứa `chip` (Skin Card, không có màu: `Small Chip`/`Large Chip`) → type `Card`, color `All Color`, size `Small Chip`/`Big Chip` (Large → Big theo tên variant HS).
  - Print Side suy từ design: đếm số mặt có artwork trong `design_front/back/left/right` → 0 `no print`, 1 `1 side`, 2 `2 side`, ≥3 `3 side` (HS tối đa 3 side; KHÁC tool gốc cũ dùng Front/Back/Blank).
- Decode: `POST /tools/cotik-to-hs` nhận `items: [{type, color, size}]` (FE dedupe trước khi gửi, max 2000). BE nhận diện loại từ `type` (normalize bỏ ký tự không phải chữ; **card check trước, rồi washed, sweatshirt trước shirt**): Card/Washed Hoodie/Wash Tanktop/Wash T-shirt/Hoodie/Sweatshirt/T-shirt → productId mặc định `COTIK_PRODUCT_ID` (Washed Sweatshirt chưa hỗ trợ → `Unknown product type`); áp map `pe_to_hs_product_map` lên id kết quả rồi tra SKU HS theo **color + size** (chuẩn hoá lowercase, `xxl→2xl`) — dùng chung helper `loadPvSkuIndex` với tool PE → HS.
- Output: form Import Order HS (bên trong dựng theo 23 cột tên cũ); `First name` = `name` Cotik (Last name trống), `Country` = `US`, địa chỉ tách theo dấu phẩy (5 phần: line1/city/region/zip = [0]/[1]/[2]/[4]; khác: [0]/[2]/[3]/[5]), Order ID/tracking bỏ dấu `'` đầu, artwork 4 mặt `Front/Back/Left/Right` = `design_front/back/left/right`, `Type Print` = `DTF`, `Ship By` = `Customer Label`, `Quantity` = 1, Mockup 1 = Mockup 2 = cột `image`, `Shipping label url` = cột `label`.
- Bảng kết quả hiển thị **đủ 23 cột output** (tiêu đề hiện theo tên cột mới), mỗi ô là input **sửa trực tiếp được**; kèm các cột read-only đầu bảng (#, Lỗi, Type Cotik, Color, Size, Product HS). Copy/Download dùng giá trị đã sửa và gồm **tất cả các dòng, kể cả dòng lỗi**. Điền tay ô SKU của dòng lỗi → bỏ đánh dấu lỗi dòng đó.
- Nút **Copy form HS** (TSV không header) và **Download Excel** (sheet `Hasaprint`, ép text cột Order ID / Tracking number / Zip để Excel không mất số 0 đầu). Dòng lỗi highlight đỏ kèm lý do. Summary báo số dòng bị loại + số dòng không tra được SKU.

## Tool: PV → HS (convert đơn export từ 1 instance PrintVerse khác → form Import Order HasaPrint)

FE `pages/tools/PvToHsTool.tsx`. Dùng khi nhập đơn export từ một instance PrintVerse (hệ nguồn mà HasaPrint fork ra) vào HasaPrint — file export nguồn chỉ chứa **Product Code** (= `providerSku`/Factory SKU đã lưu trên `ProductVariant`), không có `sku` public.

- Input: **paste text** (textarea, không upload file) — TSV có dòng header copy thẳng từ bảng nguồn, cột theo đúng tên gốc: `OrderNumber, Consignee, Country, Province/State, City, District, Address 1, Address 2, Zip Code, Product Code, Number, Tracking number, label url, mockup, design front, design back` (các cột khác như Seller Remark/Shop/Factory/Mobile/Company Name/Delivery Express/Redering One/Two/Print Pictures/Process Type/Printing Position bị **bỏ qua hoàn toàn**). Parse theo tên header (không phụ thuộc thứ tự cột); mỗi dòng input tự chứa đủ thông tin (không cần forward-fill như Cotik).
- Decode: `POST /tools/pv-to-hs` nhận `items: [{providerSku}]` (FE dedupe cột Product Code trước khi gửi, max 2000). BE query `ProductVariantRepository.findAll({ providerSku: { $in } })` — **`providerSku` KHÔNG có unique index ở DB** nên: 0 match → lỗi "Factory SKU not found"; **>1 match** (trùng providerSku giữa các variant khác nhau) → lỗi "matches N variants — fix manually", không tự chọn đại; đúng 1 match → trả `sku` public + title product.
- Output: form Import Order HS (bên trong dựng theo 23 cột tên cũ); `First name` = `Consignee` (Last name trống), `Country` = cột `Country` (fallback `US`), `Region/City/Zip` = `Province/State`/`City`/`Zip Code`, `Address line 1` = `Address 1`, `Address line 2` = ghép `District` + `Address 2`; Order ID = `OrderNumber`, Tracking number = cột `Tracking number` (cả 2 bỏ dấu `'` đầu); `Quantity` = cột `Number` (trống → 1); **`Print Side` luôn `2 side`, `Type Print` luôn `DTF`, `Ship By` luôn `Customer Label`** (hard-code theo yêu cầu, không suy từ data); artwork `Front/Back` = `design front`/`design back` (Left/Right luôn trống — nguồn không có); Mockup 1 = Mockup 2 = cột `mockup`; Shipping label url = cột `label url`.
- Bảng kết quả hiển thị **đủ 23 cột output** (tiêu đề hiện theo tên cột mới), mỗi ô sửa trực tiếp được; kèm 2 cột read-only đầu bảng (#, Lỗi, Product Code, Product HS). Copy/Download dùng giá trị đã sửa, gồm tất cả các dòng kể cả dòng lỗi. Điền tay ô SKU của dòng lỗi (not-found hoặc duplicate) → bỏ đánh dấu lỗi dòng đó.
- Nút **Copy form HS** (TSV không header) và **Download Excel** (sheet `Hasaprint`, ép text cột Order ID / Tracking number / Zip).

## Tool: Hapix Clone (clone sản phẩm hapixprint.com → form Create Product HasaPrint)

FE `pages/tools/HapixCloneTool.tsx`. Luồng: **prefill form Create Product** (không tạo thẳng) — user review rồi tự bấm Create.

- Input: link sản phẩm hapix (`…/profile/product/<route-name>`) hoặc route name trần.
- Fetch: `POST /tools/hapix-product` — BE gọi `https://www.hapixprint.com/api/goods/readByRouteName?route_name=…` với header **`server: true`** (thiếu header này API trả HTML của SPA thay vì JSON; không cần cookie) + User-Agent browser; cache Redis `hapix_product:<routeName>` TTL 1h. Trả về: title, spu, description/precautions/print_guide/important_notes (HTML), material, production_time, danh sách ảnh (URL tuyệt đối), skus `[{color, size, price, variantCode}]` (bỏ sku `is_enabled = 0`).
- Preview trên tool: title, meta, grid ảnh **click chọn/bỏ** (mặc định chọn hết, cần ≥ 2), bảng SKU. Chọn tay **Category HS + Provider HS** (2 dropdown) trước khi clone.
- Clone: `POST /tools/hapix-import-images` — BE tải từng ảnh (chỉ nhận URL hapixprint.com), **chuẩn hoá pass validation ProductImage**: flatten nền trắng + pad vuông `fit: contain` + clamp cạnh vào [1000, 3000]px + JPEG q92 + density 72, rồi upload qua `UploadService.uploadImage` như ảnh thường (lỗi trả per-ảnh). Xong navigate `PRODUCT_CREATE` với `location.state.prefill`.
- Prefill form Create Product: imagesData (ảnh đã lên CDN), title, description = description + precautions (nối HTML), `printGuide`/`importantNotes` giữ nguyên hapix (form có editor riêng để review/sửa), categoryId, production time parse từ "1-2 days", variantsSetting Color×Size + dataTable đủ tổ hợp: **giá giữ nguyên giá SKU hapix**, `variant_code` hapix → Factory SKU (`providerSku`). Shipping time/fee user tự điền.
- Hỗ trợ prefill ở form: `productForm/index.tsx` đọc `location.state.prefill` (chỉ create mode) và reset form; `Providers.tsx` auto-select provider đầu tiên khi providers có sẵn (trước đây chỉ auto-select ở edit mode). 5 field HTML tuỳ chọn `sizeGuide`/`printGuide`/`importantNotes`/`saleMaterials`/`warehouseInfo` có editor ở form, được load khi edit + gửi khi submit (`|| undefined`) nên edit không làm mất giá trị cũ.

## Tool: Nexus Clone (clone sản phẩm nguồn Nexus → form Create Product HasaPrint, chỉ SuperAdmin)

FE `pages/tools/NexusCloneTool.tsx`. Luồng giống Hapix Clone: **prefill form Create Product**, user xem lại rồi tự bấm Create.

- Input: link `<NEXUS_WEB_URL>/productDesignDetail/<id>` hoặc id trần.
- Fetch: `POST /tools/nexus-product` — BE gọi API public của SPA nexus (không cần đăng nhập/header đặc biệt), cache Redis `nexus_product:<id>` TTL 1h:
  - `GET <NEXUS_WEB_URL>/req/frontend/basicProduct/<id>` — data chính.
  - `GET …/getPurchasePrice/<id>?color_id&size_id` — giá từng tổ hợp Color × Size (tối đa 6 request song song; lỗi → dùng `purchase_price`).
  - `GET …/logistics/<id>?color_id&size_id&country=US` — các tuyến ship tới US (lấy theo tổ hợp đang bán đầu tiên).
- Quy đổi giá: **CNY ÷ 6.7** (hằng `NEXUS_CNY_PER_USD`), làm tròn 2 số → điền cả `price` và `providerPrice` của variant.
- Map dữ liệu (BE dựng sẵn HTML, dịch các cụm tiếng Trung hay gặp qua bảng `NEXUS_TERMS`; từ không có trong bảng giữ nguyên):
  - Tên `en_name`; mô tả `en_desc` (+ dòng Material / Printing từ `product_material_text` / `product_technology_text`); ảnh chi tiết `detail_imgs` nối cuối mô tả.
  - Ảnh `product_show_images` theo màu → bản gốc (bỏ `?x-oss-process`); sản phẩm > 1 màu thì ảnh gắn màu (`imageColors`).
  - Color/Size lấy `en_name` (chuẩn hoá khoảng trắng, viết hoa chữ đầu); `can_sale_sku` chỉ để hiện trạng thái Đang bán/Ngừng bán.
  - **Size** → `sizeGuide`: kích thước từng size (`attr_values`) + kích thước/cân nặng gói (`size_specifications`), viết dạng đoạn văn (editor Quill của form không giữ `<table>`).
  - **Material for sale** (上架材料, `stock_sku_listing_materials`) → field mới `saleMaterials`. API public thường trả rỗng (nexus chỉ cho xem khi đăng nhập).
  - **Shipping warehouse information** (发货仓库信息, `ship_address` + `produce_country`) → field mới `warehouseInfo`.
  - Thời gian sản xuất từ `deliver_goods_text` ("1-2天").
- Shipping Method (prefill `modifiers.shippingMethod`, sửa được trên tool trước khi clone): **Customer Label = 0**; **Factory Label** = tuyến rẻ nhất tới US không dùng label của seller. Bỏ: tuyến nội địa TQ (`category` 3), hàng lô FBA (`type` 101, 空派/红单), tự lấy hàng (自提), tuyến tên có 面单 (label seller upload) hoặc 在线 (label đặt trên sàn). Hàng sản xuất ở TQ chỉ nhận tuyến chuyển phát xuyên biên giới (`category` 1). Không còn tuyến nào (thường gặp với hàng ở kho Mỹ, nơi chỉ có tuyến label) → ô Factory Label trống; để trống thì không bật Factory Label. Product `shippingFee` = phí Factory Label (hoặc Customer Label nếu trống); thời gian ship lấy từ tuyến đó.
- Màn tool: lưới ảnh click chọn/bỏ (≥ 2), bảng SKU (¥ / $ / trạng thái), ô phí 2 Shipping Method, 5 khối nội dung (Mô tả, Ảnh chi tiết, Size, Material for sale, Shipping warehouse) có **checkbox bỏ chọn** + xem trước; khối không có dữ liệu bị khoá.
- Category: **gợi ý theo từ khoá** (so tên sản phẩm + category nexus với tên category HS và category cha; top 5, có nút **Chọn**), tự chọn gợi ý đầu. Ô **Category mới** điền sẵn tên (category lá của nexus nếu có tên tiếng Anh, không thì tên sản phẩm bỏ phần trong ngoặc) + category cha gợi ý (khớp các cấp cha bên nexus, chỉ cha có depth < `CATEGORY_MAX_DEPTH`); bấm **Tạo** gọi `POST /categories` (code 8 ký tự tự sinh), xong nút đổi thành **Chọn** để áp vào sản phẩm. Vẫn có Select chọn tay mọi category.
- Clone: `POST /tools/nexus-import-images` — chỉ nhận URL thuộc `NEXUS_IMAGE_HOSTS`; tải về và chuẩn hoá giống Hapix (helper chung `importRemoteImage`: nền trắng, vuông, cạnh 1000–3000px, JPEG q92, 72 DPI) rồi upload ProductImage. Xong navigate `PRODUCT_CREATE` với `state.prefill`. Factory SKU để trống (nexus không có mã từng biến thể).

## Tool: Supplier Catalog (kho sản phẩm nhà cung cấp → catalog chính, chỉ SuperAdmin)

FE `pages/tools/SupplierCatalogTool.tsx`, API module `supplier-catalog`. Đồng bộ toàn bộ sản phẩm kho Mỹ của nguồn Nexus vào kho riêng, gộp nhóm, xem trước, đẩy lên catalog thành product ẩn. Chi tiết: `SupplierCatalog.md`. Từ điển dịch nexus (`NEXUS_TERMS`, `translateNexus`) nằm ở `supplier-catalog/nexus.source.ts`, Nexus Clone import từ đó.

## Tool: Catalog Studio (nhập bộ sản phẩm dựng từ ảnh phôi → form Create Product)

FE `pages/tools/CatalogStudioTool.tsx`, không có API riêng. Bộ sản phẩm được dựng ở local bằng giao diện Studio (`pnpm studio`, http://localhost:2010) hoặc skill `/them-san-pham`, đều dùng script `apps/api/scripts/catalog-studio/build.js` (xem `Scripts.md`). Quy tắc đặt tên, mẫu mô tả và định dạng `product.json` ở `catalog-studio/README.md`.

- Nút **Chọn thư mục** (input `webkitdirectory`): chọn `catalog-studio/out` (nhiều sản phẩm, hiện thành các chip để chọn) hoặc `out/<slug>`. Mỗi thư mục con có `product.json` là một sản phẩm. File được validate bằng zod; thiếu field hoặc thiếu ảnh khai báo trong `images` thì báo lỗi đỏ và khoá nút nhập.
- Xem trước: các ảnh, tên, category, production/shipping time, giá (kèm `priceBySize`), màu × size và số variant, `notes` cần xác nhận (khung cam, không lưu vào sản phẩm), mô tả HTML.
- Category tự chọn theo tên trùng `product.category` (không phân biệt hoa thường), sửa tay được. Provider chọn tay.
- **Upload ảnh → mở form Create Product**: upload từng ảnh trong `images` qua `POST /upload/image` (type `ProductImage`; ảnh build ra là PNG vuông 1200px, 72 DPI nên qua validation), rồi navigate `PRODUCT_CREATE` với `state.prefill` gồm imagesData, title, description, size/print guide, important notes, categoryId, production/shipping time, Color × Size và giá theo size. Phí ship, giá provider và Factory SKU người dùng tự điền ở form, rồi bấm Create.
- Đồng bộ lên production: mở tool này trên web production và chọn đúng thư mục `out` đó (ảnh upload lên CDN production, sản phẩm tạo qua form như thường).
- Hàm dựng prefill dùng chung với Hapix/Nexus Clone: `pages/tools/productPrefill.ts` (`buildProductPrefill`, `parseDayRange`).

### Dựng ảnh chuẩn trong Edit Product (API `tools/studio/*`, chỉ SuperAdmin)

Cho sản phẩm đã có (hoặc đang tạo), dựng ảnh ngay ở form sản phẩm thay vì đi qua thư mục `out` (giao diện xem `Catalogs.md`, mục Images → "Dựng ảnh chuẩn"). BE `modules/tool/catalog-studio.service.ts` (provider của `ToolModule`), dùng chung bộ dựng `apps/api/scripts/catalog-studio/build.js`. DTO trong `shared/dtos/tool.dto.ts` (`StudioSettingsZod`: `madeIn`, `badges` đúng 3 thẻ, `layout` scale 0.5–1.3 / offset ±300, `rembgModel`, `removeBackground` mặc định `true`).

| Endpoint | Việc |
|---|---|
| `GET /tools/studio/meta` | Danh sách icon, model rembg, và `rembg`/`claude` có chạy được trên máy API không (thử `REMBG_BIN --help`, `claude --version`, cache 5 phút) |
| `POST /tools/studio/render` `{source, settings}` | `source` = link ảnh trên CDN (chỉ `https://` + host của `CDN_URL` hoặc `cdn.hasaprint.com`, chặn link khác) hoặc data URL. `removeBackground: true`: tách nền bằng rembg (PNG đã trong suốt thì dùng luôn), cache ở `os.tmpdir()/hasaprint-studio/` theo sha1 ảnh + model (dọn file > 3 ngày), trả 2 data URL JPEG 1200×1200: `thumbnail` (khung thương hiệu), `clean` (nền trơn); chưa cài rembg thì 400 kèm hướng dẫn. `removeBackground: false`: không gọi rembg, ghép nguyên ảnh gốc vào khung (`renderBranded(…, { original: true })` — không trim viền, không bóng đổ), trả `thumbnail` và `clean: null` |
| `POST /tools/studio/ai` `{source, settings, prompt, title?, description?}` | Chạy `claude -p` (model `STUDIO_MODEL`, mặc định sonnet; bin `CLAUDE_BIN`) trong thư mục tạm chứa `source.png`, chỉ cho tool Read, timeout 4 phút. Claude trả JSON `{settings, message}`, được validate bằng zod; thẻ 3 và `removeBackground` luôn giữ như form gửi. Không có Claude CLI thì 400 |
| `POST /tools/studio/push` `{images: dataURL[]}` (1–4) | Chuẩn hoá JPEG 1200×1200, 72 DPI rồi `UploadService.uploadImage(ProductImage)` lên R2, trả `ResImage[]`. Không tự gắn vào sản phẩm: FE thêm vào form, người dùng bấm Save |

Chạy trên production cần: `apps/web/node_modules` (icon Phosphor) và logo `apps/web/src/assets/images/hasaprint-logo.svg` có trên VPS, rembg cài và trỏ `REMBG_BIN` (không có thì chỉ dựng được từ PNG đã tách nền, hoặc tắt Tách nền). Chữ trên thẻ dùng font Segoe UI, Linux sẽ thay bằng Arial/sans nên nét chữ hơi khác bản local. "Nhờ Claude" thường chỉ có ở local.
