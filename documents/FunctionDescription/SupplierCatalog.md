# Supplier Catalog (kho sản phẩm nhà cung cấp → catalog chính)

Tab **Tools → Supplier Catalog** (`ToolType.SupplierCatalog`, chỉ SuperAdmin, nằm trong `SUPER_ADMIN_ONLY_TOOLS`). Kéo toàn bộ sản phẩm kho Mỹ của nhà cung cấp Nexus về **kho riêng** (3 collection, tách khỏi `products`), gộp listing thành nhóm, cho xem trước rồi **đẩy lên catalog chính** thành 1 product HasaPrint.

> **Không lộ nguồn.** Mọi thứ lên catalog đều là tiếng Anh, không có tên/mã/URL/tên file/tên xưởng/địa chỉ của nguồn. Xưởng chỉ hiện bằng mã HasaPrint `F<n> (<bang>)`. Tên gốc tiếng Trung (`sourceName`) và URL ảnh nguồn chỉ nằm trong kho riêng, chỉ SuperAdmin thấy ở tab này.

Host nguồn chỉ nằm trong env server: `NEXUS_WEB_URL` (API public) và `NEXUS_IMAGE_HOSTS` (host ảnh được tải về CDN) — thiếu `NEXUS_WEB_URL` thì sync báo lỗi.

Code: BE `apps/api/src/modules/supplier-catalog/` (`nexus.source.ts` = gọi API nguồn + tách tên + dịch; `supplier-catalog.service.ts` = sync/nhóm/dựng product/đẩy), DTO `packages/shared/dtos/supplier-catalog.dto.ts`, FE `apps/web/src/pages/tools/SupplierCatalogTool.tsx` + `services/supplierCatalog.ts`, i18n `locales/{en,vi}/supplierCatalog.json`.

## Dữ liệu

| Collection | Nội dung |
|---|---|
| `supplierFactories` | Xưởng: `sourceKey` (khoá nội bộ từ tên xưởng/người liên hệ kho), `code` `F1`, `F2`… (tự tăng, không đổi), `state` (CA/NY/TX…), `street`, `city`, `zip` — lấy từ địa chỉ kho của listing mỗi lần đọc chi tiết (thành phố chuẩn hoá qua `normalizeCity`; số nhà có chữ Trung thì bỏ); **không lưu điện thoại, tên xưởng**. Nhãn hiển thị = `F2 (CA)`; nơi gửi = `110-25 14 Avenue, College Point, NY 11356` (người dùng chọn hiện cả số nhà, 12/2026). |
| `supplierListings` | 1 listing nguồn: `sourceId`, `sourceName` (tên gốc, chỉ nội bộ), `groupKey`, `printSide`, `nameSize`, `title`/`description`/`sizeGuide` (đã dịch + làm sạch), `colors`/`sizes`/`saleable`, `items` (**factory SKU từng tổ hợp** `itemCode`), `priceCny`, `comboPrices` (giá từng màu×size), `rate24h`/`rate48h` (**tỷ lệ 0–1**), `productionDays`, `images`, `printSpecs` (px/DPI từng vùng in), `shipBySellerCny`, `issues`, `status` active/removed. |
| `supplierGroups` | Nhóm = 1 product tương lai: `title` (+ `titleEdited`), `status` draft/published/ignored, `manual` (đã gộp/tách tay → sync không xếp lại), `categoryId`/`providerId`/`productId`, `skuMap`, `pushedPrices`, `pushedListingIds`, `changes`, `lastPushedAt`. |

**`skuMap`** (lưu lúc đẩy): mỗi dòng `{ sku, printSide, listingId, sourceId, colorId, sizeId, itemCode, priceCny }` — từ SKU public seller đặt (vd `TEE04-BLACK-S-F15`) + mặt in tra ra đúng listing/xưởng/**factory SKU** để đi đơn. Nút **Nexus → Đẩy lên Nexus** ở trang Orders dùng bảng này để map item sang phôi Nexus (`sourceId` = basic product, `colorId`, `sizeId`) — xem `NexusIntegration.md`.

## Đồng bộ (`POST /supplier-catalog/sync`, chạy nền)

1. Lấy danh sách kho Mỹ 1 lần (`per_page=2000`; chia trang bên nguồn bị trùng/sót). Upsert listing + xưởng, listing không còn → `removed`.
2. Đọc chi tiết (4 luồng song song) cho listing mới / đổi (`listHash`) / chi tiết cũ hơn 7 ngày: dịch, làm sạch mô tả (bỏ ảnh, link, dòng "suggested/recommended pixel", câu "Design Description: Single-sided printing", mọi chữ Trung), bảng size, print spec, tuyến ship (Ship By Seller chỉ khi có tuyến không dùng label khách).
3. Nhóm nháp tự động có listing đổi `groupKey` → tách ra xếp lại; nhóm nháp rỗng bị xoá. Xếp listing chưa có nhóm theo `groupKey`. Làm mới tên nhóm (chưa sửa tay) từ listing in 1 mặt.
4. Nhóm đã đẩy: lấy lại giá từng tổ hợp, ghi `changes` (giá tăng/giảm, ngừng bán, listing nguồn bị gỡ, listing mới trong nhóm).

Tiến độ lưu Redis `supplier_sync:status` (FE hỏi 3s/lần); `running` lấy theo cờ trong bộ nhớ nên API khởi động lại giữa chừng không bị kẹt — chạy lại là tiếp tục (listing chưa đọc vẫn "cũ").

**Tách tên listing** (`parseListingName`): ngoặc cuối = xưởng; hậu tố mặt in (không hậu tố = mặt trước → `1 side`; 背面 mặt sau → `1 side` hạng sau; 双面 → `2 side`; `+双面袖子` → `+ sleeves`; quần short trái/phải/hai ống); size ở bất kỳ đâu (`60x80in`, `53*53inch/135*135cm`, `4x6ft`, `40oz`, tỷ lệ khung `3:4`) bị bỏ khỏi khoá nhóm và dùng làm nhãn size khi listing chỉ có "One Size"; hậu tố màu bị bỏ. **Chất liệu / kiểu dáng / định lượng (180g vs 200g) giữ trong khoá** → thành nhóm riêng. Hàng "无印刷图案" (phôi trơn) có khoá `|blank` riêng.

**Tên tiếng Anh** (`cleanTitle`): bỏ mặt in, DTF, kích thước, tỷ lệ, oz, và mọi cụm lộ nguồn — `(American/US/Polish straight hair)` (= gửi thẳng), `(Made in the USA - … Factory No. 1)`, "factory no. N". Nhóm trùng tên với nhóm khác → cảnh báo trong bảng để đổi tên.

## Dựng product (preview = đúng thứ sẽ đẩy)

- **Trục variant** `Color × Size × Factory` (`FACTORY_OPTION_NAME`) — **luôn có hậu tố xưởng** trong SKU public: `{TYPECODE}-{COLOR}-{SIZE}-{F<n>}`. Xưởng xếp: **CA trước** (xưởng đầu = mặc định trên trang khách), rồi theo tỷ lệ giao 24h, rồi theo mã. Seller bắt buộc chọn xưởng (là 1 trục variant).
- **Mặt in** → modifier `printSide` (`1 side` = 0, `2 side`/`+ sleeves` = chênh lệch **lớn nhất** giữa các xưởng). Variant lấy giá của mặt in nền ở từng xưởng. Mặt trước/mặt sau cùng là `1 side` → giữ listing mặt trước; trùng thật (cùng hạng) → giữ giá rẻ hơn + 1 cảnh báo/xưởng.
- **Giá**: `price = round2(CNY ÷ 6.7 + 2.5)`, `providerPrice = round2(CNY ÷ 6.7)` (`SUPPLIER_CNY_PER_USD`, `SUPPLIER_MARKUP_USD`). Giá cam trong preview = ước tính (chưa có giá từng tổ hợp) — nút **Làm mới giá**; lúc đẩy luôn lấy giá từng tổ hợp.
- **Ship**: `Customer Label` = 0 luôn có; `Factory Label` chỉ khi nguồn có tuyến tự ship (phí = rẻ nhất).
- `factoryInfo` của product: `[{ name: 'F15 (CA)', rate24h: 0.86, productionDays: '1-2', shipFrom: '<số nhà>, Ontario, CA 91761' }]` — trang chi tiết khách hiện khối **Factory performance**, mỗi xưởng kèm "ships from …" (xem `Catalogs.md` §5).
- Print Guide = bảng px/DPI theo vùng in của listing có nhiều vùng nhất; Size Guide từ bảng thông số nguồn; tối đa 10 ảnh.
- **File mẫu thiết kế**: nguồn không có file mẫu nào (`pod_templates` rỗng ở cả 559 listing, kiểm 12/2026). Khi đẩy, HasaPrint tự dựng mỗi vùng in 1 PNG nền trong suốt đúng kích thước lớn nhất + DPI, có lớp canh hình (`hs-template-<mặt>-<w>x<h>-guide.png`: viền khổ in xanh, vùng an toàn 5% nét đứt xanh lá, đường tâm, nhãn mặt/kích thước/DPI; upload kiểu `Mockup`, bỏ qua vùng <200 hoặc >10000 px). Không còn tạo canvas trống. Lưu `supplierGroups.designTemplates[].guideUrl` để lần đẩy sau dùng lại, và nối mục **Design templates** (1 link mỗi mặt + hướng dẫn) vào cuối Print Guide.

## Đẩy lên catalog (`POST /supplier-catalog/groups/:id/push { categoryId, providerId }`)

- **Tạo mới**: tải ảnh nguồn → vuông nền trắng, **mã hoá lại từ điểm ảnh** (mất toàn bộ metadata), tên `hs-<nanoid>.jpg`, upload như ảnh sản phẩm thường; `code` ngẫu nhiên; `productType` đoán theo category + tên (`guessProductType`, không khớp → `Other`); country `United States`; **`isHidden: true`** — SuperAdmin xem lại rồi tự bật hiện.
- **Cập nhật** (nhóm đã có `productId`): giữ tên, code, mô tả, ảnh, category, ẩn/hiện do HasaPrint sửa; làm mới biến thể (khớp theo options, giữ `_id`), giá, mặt in, ship, thời gian, `factoryInfo`, Size Guide, Print Guide (dữ liệu kỹ thuật của nguồn).
- Sau khi đẩy: lưu `skuMap` (SKU thật theo `typeCode`), `pushedPrices`, `pushedListingIds`, xoá `changes`.

## Gợi ý category (`category-suggest.ts`)

- Category nguồn quá thô (đa số là "Household items") và hay sai, nên gợi ý dựa vào **tên nhóm**: bảng luật regex theo thứ tự (đồ nhà cửa → đồ uống → phụ kiện → quần áo), luật đầu khớp cho tên category HasaPrint + category cha. Không luật nào khớp → category lá có đủ mọi từ trong tên nhóm / category nguồn.
- Tên đã có trong `categories` → gợi ý category đó; chưa có → gợi ý **tạo mới** dưới category cha (vd `Wall Art`, `Hats & Caps`, `Table Linen`, `Bags & Wallets`, `Curtain`, `Sticker`…). Thêm loại hàng mới: thêm luật vào `RULES`.
- Mỗi nhóm trả `suggestedCategory { categoryId?, name, path, parentId?, isNew }` (tính lúc đọc, không lưu). `categoryId` của nhóm chỉ đổi khi áp dụng hoặc chọn tay.
- `POST groups/apply-categories { groupIds?, overwrite? }`: gán category gợi ý, tạo category còn thiếu (code 8 ký tự ngẫu nhiên, mỗi tên tạo 1 lần, có rồi thì dùng lại). Không truyền `groupIds` = mọi nhóm nháp chưa đẩy; không `overwrite` = bỏ qua nhóm đã có category.

## API (`@Controller('supplier-catalog')`, mọi route `@Auth([RoleType.SuperAdmin])`)

| Route | Việc |
|---|---|
| `GET/POST sync` | Trạng thái / bắt đầu đồng bộ |
| `GET factories` | Danh sách xưởng + số listing |
| `GET groups?status&hasChanges&search&page&limit` | Bảng nhóm (giá min–max đã markup, số listing/xưởng, cảnh báo) |
| `GET groups/:id` | Chi tiết + listing + preview |
| `PATCH groups/:id` | Sửa `title` (từ chối chữ Trung) / `categoryId` / `providerId` / `status` draft↔ignored |
| `POST groups/push-many { groupIds, providerId }` / `GET push-status` | Đẩy nhiều nhóm (chạy nền, lần lượt; trạng thái `supplier_push:status` trong Redis, cờ `running` trong bộ nhớ). Nhóm chưa có category → áp category gợi ý (tạo nếu thiếu); lỗi từng nhóm ghi vào `results`, không dừng cả đợt |
| `POST groups/apply-categories { groupIds?, overwrite? }` | Áp category gợi ý (tạo category còn thiếu) |
| `POST groups/merge { groupIds }` | Gộp ≥2 nhóm (giữ nhóm đã đẩy làm đích), đánh dấu `manual` |
| `POST groups/:id/split { listingIds }` | Tách listing ra nhóm mới (`manual`) |
| `POST groups/:id/refresh-prices` | Lấy giá từng tổ hợp |
| `POST groups/:id/push` | Đẩy lên catalog |

## Giao diện tab

Thanh đồng bộ (tiến độ / lần cuối / lỗi + nút **Sync now**) · lọc tên, trạng thái, "Có thay đổi từ nguồn" · chọn ≥1 nhóm → **Đẩy N nhóm lên catalog** (provider mặc định Mprint, có hộp xác nhận; tiến độ `Đang đẩy x/y` ở thanh trên; xong báo kết quả, nhóm lỗi liệt kê trong khối cam, bấm tên để mở) · nút **Áp category gợi ý** (không chọn = mọi nhóm nháp chưa có category; có chọn = các nhóm đã chọn) · bảng nhóm có cột Category (category đã chọn, hoặc chữ xám "Suggested: …" + nhãn `new` nếu sẽ tạo mới; chọn ≥2 → **Gộp**) · bấm tên mở drawer: thay đổi từ nguồn, khối đẩy (tên, category — tự điền gợi ý có sẵn, gợi ý khác thì có nút **Dùng** / **Tạo & dùng**, provider — nhóm chưa chọn thì mặc định **Mprint** (`DEFAULT_PROVIDER_NAME`, khớp tên không phân biệt hoa thường), Đẩy/Cập nhật, Lưu, Làm mới giá, Bỏ qua), cảnh báo, xưởng (tỷ lệ 24h, ngày sản xuất, mặt in), modifier, bảng biến thể (SKU, giá bán + giá xưởng, tỷ lệ 24h), listing nguồn (tick → **Tách**), ảnh, mô tả, size guide, print guide.

## Chưa làm

- Sync định kỳ (cron) — hiện bấm tay.
