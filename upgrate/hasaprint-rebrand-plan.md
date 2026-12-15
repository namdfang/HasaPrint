# Kế hoạch đổi tên PrintVerse → HasaPrint

> **Bối cảnh:** Codebase này fork từ dự án cũ **PrintVerse** (hệ thống quản lý đơn POD/Dropship). Từ 16/11/2026 nó là nền của một sản phẩm MỚI, độc lập, tên **HasaPrint** — domain `hasaprint.com`. Giao diện seller sẽ được làm lại hoàn toàn (việc riêng, xem Phase 10).
>
> **File này là nguồn sự thật cho việc đổi tên.** Số liệu quét ngày 16/11/2026: 487 chỗ chứa `printverse` (không phân biệt hoa thường) trong 124 file, chưa tính viết tắt `PV`.

---

## Cách dùng file này (dành cho AI)

Người dùng sẽ gõ: *"Đọc `upgrate/hasaprint-rebrand-plan.md` và làm Phase N"*. Khi đó:

1. Đọc mục **Quy ước chung** và **Quyết định** bên dưới trước, rồi mới đọc Phase N.
2. Chỉ làm **đúng một phase** (7A, 7B, 7C tính là ba phase riêng). Không làm lấn sang phase khác, kể cả khi thấy chỗ cần sửa — ghi lại vào "Ghi chú" của phase đó.
3. Phase có ghi **"Cần quyết định Dx"** mà Dx chưa chốt → dừng, hỏi người dùng, không tự đoán.
4. Làm xong: chạy mục **Kiểm tra** của phase, tick ô trong **Bảng tiến độ**, ghi ngày + ghi chú ngắn, rồi commit (một commit cho một phase). **Không push** nếu Phase 0 chưa xong.
5. Quy tắc doc trong `CLAUDE.md`: tài liệu của đợt đổi tên được cập nhật gộp ở Phase 8. Ở Phase 2–7, báo cáo cuối ghi: `Doc: dời sang Phase 8 theo upgrate/hasaprint-rebrand-plan.md`.

## Bảng tiến độ

| Phase | Nội dung | Phụ thuộc | Xong | Ngày / ghi chú |
|---|---|---|---|---|
| 0 | Chuẩn bị: repo, thư mục, cài dependency (người dùng làm) | — | [~] | 30/11/2026: đã cấu hình git identity (local repo), pnpm 8.6.10 + `node_modules` có sẵn, **commit đầu `95313ca`** (D2 = không giữ lịch sử PrintVerse — repo init mới). Chưa push. Còn: đổi tên thư mục `C:\Code\PrintVerse` → `C:\Code\HasaPrint` (người dùng làm, cần đóng editor/terminal). — 16/11/2026: repo đã `git init` lại, remote = `github.com/namdfang/HasaPrint.git`, chưa có commit nào. Còn thiếu: cấu hình `git user.name`/`user.email`, cài pnpm + `pnpm install`, mốc build, đổi tên thư mục |
| 1 | Ghi chú định danh cho AI (`CLAUDE.md`, `README.md`) | — | [x] | 16/11/2026. Chưa commit (git chưa có identity) |
| 2 | Cấu hình gốc và tooling | 1 | [x] | 16/11/2026. Chưa đổi tên package `fulfill` / `folinas-fe` (mục tuỳ chọn). Chưa chạy `pnpm install` (máy chưa có pnpm). Chưa commit |
| 3 | Hạ tầng: docker, env mẫu, script vận hành | 1 | [x] | 16/11/2026. Chưa chạy `docker compose config`. Chưa commit |
| 4 | Backend: chuỗi hiển thị và định danh không dính dữ liệu | 1 | [x] | 16/11/2026. **Chưa build kiểm tra** (chưa có `node_modules`). Chưa commit |
| 5 | Frontend: text thương hiệu và định danh kỹ thuật | 1 | [x] | 16/11/2026. **Chưa build, chưa thử Select trong Modal** (chưa có `node_modules`). Trang About chỉ đổi tên, nội dung vẫn mô tả PrintVerse → Phase 10 viết lại. `X-HasaPrint-Signature` mới chỉ có trong trang tài liệu, backend chưa gửi header này. Chưa commit |
| 6 | Logo, favicon, tài nguyên hình ảnh | 5, cần file từ người dùng | [~] | 16/11/2026: chưa có file từ người dùng → làm **logo tạm** bằng SVG (`hasaprint-logo[-dark].svg`, `hasaprint-mark[-dark].svg`, `hasaprint-icon.svg`), đã thay mọi import + favicon; logo PrintVerse cũ chuyển ra `%USERPROFILE%\hasaprint-local\old-printverse-logos`. Còn lại: logo chính thức (ghi đè đúng tên file), logo provider `HASAPRINT` trên `i.ibb.co` trong `provider-code.ts` |
| 7A | Hằng số dùng chung và định danh backend (provider code, mã đơn, SKU, email, Lark) | 4, 5 | [x] | 16/11/2026. `EMAIL_PRINTVERSE` không còn nơi dùng → đã xoá. Đổi cả SKU/Order ID mẫu ở `importOrder/index.tsx`, `VariationOptions.tsx`, fallback `'PV'` ở `billing/wallet`. Không đụng `fix-order-*.js` (script một lần cho đơn cũ PrintVerse). Biến env thật phải đổi tên `LARK_PRINTVERSE_BOT_ID` → `LARK_HASAPRINT_BOT_ID`. **Chưa build.** Chưa commit |
| 7B | Tool chuyển đổi: PV → HS | 7A | [x] | 16/11/2026. Đổi cả route, `ToolType`, DTO, field `hsSku`/`hsProductId`/`hsProductTitle`, key `pe_to_hs_product_map`, tên file `PeToHsTool`/`CotikToHsTool`/`PvToHsTool`. **Chưa build, chưa chạy thử tab Tools.** Chưa commit |
| 7C | Script dọn DB đã clone (tuỳ chọn xoá đơn, xoá user) và chuẩn hoá dữ liệu | 7A, 7B | [x] | **30/11/2026: đã chạy `APPLY=true`** trên DB local `hasaprint` (người dùng duyệt), `KEEP_EMAILS` = `namdfang@gmail.com` + 2 tài khoản test `seller.test@`/`admin.test@hasaprint.local`. Đã xoá 2.785 orders (gồm 40 đơn nhân bản của seller test), 3.073 lineItems, 968 transactions, 19 users, 35.340 images, 43 stores, 624 customer_prices; 742 SKU đã là `HS-` từ trước. Còn lại: 3 users, 0 đơn, 35 products, 419 ảnh. Chưa xoá cache Redis `user:*`. — 16/11/2026: đã viết `apps/api/scripts/hasaprint-clean-cloned-db.js` (qua `node --check`), đã restore dump PrintVerse 16/11/2026 vào DB local `hasaprint` (64.508 document) và **chạy thử (dry-run) thành công**: sẽ xoá 2.745 orders, 968 transactions, 19 users, 35.340 images; giữ 35 products, 171 ảnh; đổi 742 SKU `PV-`→`HS-`. **Chưa chạy `APPLY=true`** — chờ người dùng duyệt số liệu. Build sau đổi tên: `pnpm build:api` qua, `vite build` qua (script build/dev đã sửa cho chạy được trên Windows); `tsc --noEmit` còn ~97 lỗi API / ~85 lỗi web, phần lớn có sẵn, chưa soát lỗi ở `provider-code.ts:54`. Khác đặc tả: `uniqueImages` không xoá (chỉ báo cáo); product có `sellerId` trỏ user bị xoá chỉ báo cáo |
| 7D | Copy file ảnh sang bucket riêng (`cdn.hasaprint.com`) và sửa URL trong DB | 7C, bucket mới | [ ] | |
| 8 | Tài liệu `documents/` | 2–7 | [x] | 16/11/2026 (làm trước Phase 6, 7D). Còn nợ: `Design_System.md` dòng 10–13 vẫn mô tả logo "PV"/"PRINTVERSE" → sửa cùng Phase 6; tài liệu cho script copy ảnh → Phase 7D. Giữ nguyên `quanlyprintverse@gmail.com` trong `Billing.md` (tài khoản Pingpong thật — cần người dùng xác nhận). `import-order-mau.xlsx` chưa sửa (file nhị phân). IP/host thật của PrintVerse trong 3 tài liệu vận hành chưa rà từng dòng |
| 9 | Rà soát cuối, build, chốt danh sách giữ lại | 1–8 | [~] | 30/11/2026. Quét `printverse`/`PV`: đổi nốt `PV_HEADERS`→`HS_HEADERS` (3 tool PE/Cotik/PV → HS, là cột form Import HasaPrint) và `PV_COLOR_ALIAS`→`HS_COLOR_ALIAS` (`tool.service.ts`); phần còn lại đưa vào Danh sách giữ lại trong `CLAUDE.md` (đã chốt). `pnpm build:api` + `vite build` qua, `tsc` web 85 lỗi (bằng baseline). Chạy thử local: API lên, Swagger "HasaPrint Private API", login seller test OK, `/orders` total 0, web `:2001` title HasaPrint, `/about-us` `/tools` `/login` 200, mail module `from: no-reply@hasaprint.com`. **Chưa xong:** `pnpm lint` hỏng sẵn (`eslint-config-custom` không link trong `node_modules`; ESLint api/web crash) — cần sửa tooling; chưa gửi thử mail; Phase 6/7D còn chờ logo + bucket. Login thiếu `recaptchaToken` trả 500 thay vì 400 (ZodError lọt filter) — lỗi có sẵn |
| 10 | Làm lại giao diện seller | 9 | — | Ngoài phạm vi file này → kế hoạch riêng `upgrate/hasaprint-redesign-plan.md` (17/11/2026, phong cách apple.com tông xanh, chỉ trang seller, phase R0–R13) |

---

## Quyết định

| Mã | Câu hỏi | Trạng thái | Giá trị |
|---|---|---|---|
| D0 | Domain | **Đã chốt** | `hasaprint.com` |
| D1 | Dữ liệu của HasaPrint | **Đã chốt** | Clone **toàn bộ** DB nguồn, rồi chạy script có tuỳ chọn xoá đơn hàng và xoá user (giữ `namdfang@gmail.com`). HasaPrint không kế thừa đơn nào, nên mọi định danh đều đổi được; dữ liệu còn lại được chuẩn hoá bởi cùng script đó (Phase 7C) |
| D2 | Repo GitHub mới và có giữ lịch sử commit không? | **Đã chốt** | Repo mới `github.com/namdfang/HasaPrint`, không giữ lịch sử PrintVerse (commit đầu 30/11/2026) |
| D3 | Viết tắt thương hiệu thay cho `PV` | **Đã chốt** | `HS` (mã đơn `HS_…`, SKU `HS-…`) |
| D4 | Tool chuyển đổi PrintEra / Cotik / Hapix | **Đã chốt** | HasaPrint vẫn dùng — giữ chức năng, chỉ đổi tên phía đích |
| D5 | Subdomain | **Đã chốt (tạm)** | Bảng bên dưới |
| D6 | Đơn Dropship và Stock | **Đã chốt** | HasaPrint **không dùng**. Không đổi tên, không sửa, không refactor hai tính năng này — xem "Không đụng tới" |

Giá trị D5 (dùng trong file mẫu và tài liệu; hạ tầng thật chưa dựng):

| Vai trò | Giá trị cũ | Giá trị mới |
|---|---|---|
| Web | `printverse.press`, `printverse.space` | `hasaprint.com` |
| API | `api.printverse.space` | `api.hasaprint.com` |
| CDN ảnh | `cdn.printverse.press`, `cdn.printverse.space` | `cdn.hasaprint.com` |
| Email hệ thống | `no-reply@printverse.press`, `support@printverse.press` | `no-reply@hasaprint.com`, `support@hasaprint.com` |

---

## Quy ước chung

### Bảng thay thế

| Cũ | Mới | Dùng ở |
|---|---|---|
| `PrintVerse` | `HasaPrint` | Text hiển thị, tài liệu, comment |
| `printverse` | `hasaprint` | Tên kỹ thuật: container, key, class CSS, đường dẫn |
| `PRINTVERSE` | `HASAPRINT` | Hằng số, tên biến env |
| `Printverse` | `Hasaprint` | Tên sheet Excel và các chỗ viết kiểu này |
| `PV` / `pv` / `Pv` (viết tắt thương hiệu) | `HS` / `hs` / `Hs` | Chỉ đổi ở Phase 7 |

### Không được đổi mù (URL và định danh đang trỏ tới tài nguyên thật)

Thay chuỗi ở những chỗ này sẽ làm hỏng ảnh hoặc tích hợp vì tài nguyên mới chưa tồn tại. Giữ nguyên cho tới khi người dùng báo đã có hạ tầng mới, và liệt kê chúng trong danh sách giữ lại ở Phase 9:

- `https://printversecdn.iamzic.com/printverse-dev/...` — ảnh mẫu thật (`apps/web/src/constants/order.ts:26,64`, `apps/web/src/pages/orders/importOrder/index.tsx:382`).
- `https://cdn.printverse.press/image/...` — ảnh icon thật (`apps/web/src/pages/orders/CreateOrder/LabelOrder/PlatformInfo.tsx:119`).
- `https://i.ibb.co/rZktqKF/printverse.png` — logo provider (`packages/shared/enums/provider-code.ts:55`).
- `LABEL_SERVICE_API_URL=https://testsv.printverse.press/api/v1` — dịch vụ ngoài đang chạy (`apps/api/.env.development.example:94`).
- `gimagecdn.iamzic.com` — proxy Google Drive, là hạ tầng chứ không phải thương hiệu.
- `AWS_S3_IMAGES_BUCKET_NAME=printverse-dev` — tên bucket thật của môi trường dev.

### Không đụng tới

- **Dropship và Stock (D6):** `apps/api/src/modules/{dropship-order,dropship-order-item,stock-order,stock-order-item}/`, hằng số `packages/shared/constants/{dropship-order,stock-order}.ts` và DTO/enum riêng của chúng, các trang và component Dropship/Stock bên web (kể cả `pages/dropShipCommission`). HasaPrint không dùng hai loại đơn này. Chữ "printverse" hay `PS_` còn trong đó được giữ nguyên và ghi vào Danh sách giữ lại. Chỉ được sửa khi một thay đổi ở `packages/shared` làm chúng không build được — khi đó sửa tối thiểu để build qua.
- `pnpm-lock.yaml`, `node_modules`, thư mục build.
- `documents/datas/**` (dữ liệu mẫu, file HTML tham khảo) — chỉ xem xét ở Phase 8.
- `.impeccable/**` (báo cáo cũ).
- Tên nhà cung cấp và hệ thống bên ngoài: PrintEra, Cotik, Hapix, Printify, Printees, Printcare… Đây không phải "PrintVerse".
- `PS_` trong `merchize.service.ts` và `printees.service.ts` là mã định danh tài khoản bên nhà cung cấp.

### Lệnh kiểm tra dùng chung

```bash
# Đếm chỗ còn sót trong phạm vi một phase (thay <path>)
rg -i "printverse" <path> --glob '!pnpm-lock.yaml'

# Build (cần Phase 0 đã cài dependency)
pnpm build:api
pnpm build:web
```

Kết quả mong đợi của `rg` sau mỗi phase: chỉ còn các dòng thuộc mục "Không được đổi mù" hoặc thuộc phase sau.

---

## Phase 0 — Chuẩn bị (người dùng làm, AI chỉ hỗ trợ khi được nhờ)

**Vì sao làm trước:** `origin` hiện là `https://github.com/namdfang/PrintVerse.git`. Push khi chưa đổi remote sẽ đẩy code HasaPrint lên repo của dự án cũ.

- [ ] Chốt D2. Tạo repo GitHub mới cho HasaPrint.
- [ ] Đổi remote: `git remote set-url origin <url-repo-mới>`. Nếu không giữ lịch sử: xoá `.git`, `git init`, commit đầu.
- [ ] Đổi tên thư mục `C:\Code\PrintVerse` → `C:\Code\HasaPrint` (đóng editor và terminal trước khi đổi).
- [ ] `pnpm install` (cần pnpm 8.6.10, Node ≥ 18) để các phase sau build được.
- [ ] Chạy `pnpm build:api` và `pnpm build:web` một lần **trước khi sửa gì**, ghi lại kết quả vào Bảng tiến độ. Đây là mốc so sánh: lỗi có sẵn từ trước không phải do đổi tên.
- [ ] Chuẩn bị một bản dump DB nguồn để Phase 7C chạy thử script (xem `documents/Plans/white-label-clone-vps.md` mục 5).

---

## Phase 1 — Ghi chú định danh cho AI

**Mục tiêu:** Bất kỳ AI nào mở repo cũng biết ngay đây là HasaPrint.

**File:** `CLAUDE.md`, `README.md`.

1. `CLAUDE.md`: đổi tiêu đề thành `# HasaPrint — Coding Rules`. Ngay dưới tiêu đề thêm khối "Định danh dự án" gồm:
   - Tên sản phẩm: **HasaPrint**, domain `hasaprint.com`.
   - Nguồn gốc: fork từ PrintVerse ngày 16/11/2026, là sản phẩm độc lập, không còn là PrintVerse.
   - Quy tắc: code, text giao diện và tài liệu mới luôn dùng "HasaPrint". Chữ "PrintVerse"/"PV" còn sót là di sản, trừ các mục trong danh sách giữ lại.
   - Phạm vi tính năng: HasaPrint **không dùng đơn Dropship và Stock**. Code của hai tính năng này còn trong repo nhưng là di sản — không sửa, không refactor, không mở rộng trừ khi người dùng yêu cầu rõ.
   - Trỏ tới `upgrate/hasaprint-rebrand-plan.md` để biết tiến độ đổi tên.
   - Một mục "Danh sách giữ lại" để trống, Phase 9 sẽ điền.
2. `CLAUDE.md`: thêm dòng vào bảng mapping: `upgrate/hasaprint-rebrand-plan.md` ↔ "Kế hoạch và tiến độ đổi tên PrintVerse → HasaPrint".
3. `README.md`: đổi tiêu đề thành `# HasaPrint — Order Management System`, thêm một dòng ghi chú nguồn gốc như trên. Phần còn lại của README để Phase 8.

**Kiểm tra:** mở `CLAUDE.md`, 15 dòng đầu phải nói rõ tên HasaPrint và nguồn gốc.

**Commit:** `add HasaPrint project identity note for AI agents`

---

## Phase 2 — Cấu hình gốc và tooling

**File và việc cần làm:**

| File | Việc |
|---|---|
| `package.json` (gốc) | `"name": "printverse"` → `"hasaprint"` |
| `cspell.json:114` | Thêm `hasaprint`; giữ `printverse` vì tên cũ vẫn xuất hiện trong ghi chú nguồn gốc |
| `deploy.sh:2,7,97` | Comment, `WEB_DEST="/var/www/hasaprint-web"`, tên PM2 mặc định `hasaprint-api` |
| `hd.md` | Ghi chú lệnh cá nhân: đổi đường dẫn và tên DB sang `hasaprint`. Dòng `scp` và `mongorestore --nsFrom='printverse._'` là lệnh lấy dữ liệu từ hệ cũ — **giữ `nsFrom`**, chỉ đổi `nsTo` |
| `apps/api/.gitignore:117` | Comment `# PrintVerse` → `# HasaPrint` |
| `apps/api/package.json`, `apps/web/package.json` | Tên hiện là `fulfill` và `folinas-fe` (di sản còn cũ hơn). **Tuỳ chọn:** đổi thành `hasaprint-api`, `hasaprint-web`. Trước khi đổi phải `rg "fulfill\b|folinas-fe"` trong `turbo.json`, `ecosystem.config.cjs`, `deploy.sh`, `Dockerfile` để chắc không có chỗ nào tham chiếu theo tên |

**Không đổi:** tên package `core`, `shared`, `ui`, `tsconfig`, `eslint-config-custom` — script gốc gọi theo các tên này.

**Kiểm tra:** `rg -i printverse package.json deploy.sh hd.md cspell.json apps/api/.gitignore` chỉ còn dòng cspell và dòng `nsFrom`. `pnpm install` không lỗi.

**Commit:** `rename root config and tooling to hasaprint`

---

## Phase 3 — Hạ tầng: docker, env mẫu, script vận hành

**File và việc cần làm:**

| File | Việc |
|---|---|
| `apps/api/docker/docker-compose.yml` | Network `printverse` → `hasaprint` (dòng 16, 30, 41, 44), container `printverse-mongodb` → `hasaprint-mongodb` |
| `apps/api/docker/docker-compose-elk.yml` | Network `printverse` → `hasaprint` (dòng 29, 38, 53, 56) |
| `apps/api/docker/filebeat.yml:7` | `id: hasaprint-log` |
| `apps/api/.env.production.example` | Comment đầu file; `APP_NAME=hasaprint-api`; `WEB_URL`, `DOMAIN_NAME`, `ALLOWED_ORIGINS` → `hasaprint.com`; tên DB trong `DB_URI` → `hasaprint`; `RABBITMQ_MAIN_EXCHANGE=hasaprint` |
| `apps/api/.env.development.example` | Comment `~/hasaprint-data/print-ready` (dòng 216). **Giữ** dòng 29 (bucket) và 94 (label service) theo mục "Không được đổi mù" |
| `apps/web/.env.production.example` | Comment đầu file; `VITE_API_URL=https://api.hasaprint.com/api` |
| `apps/api/scripts/backup_mongo.sh` | `CONTAINER_NAME`, `DB_NAME`, `GDRIVE_DIR="backupDbHasaPrint"`, `R2_BUCKET_PATH="hasaprint-db-backup/mongo"`, comment dòng 17 |
| `apps/api/scripts/*.js` (6 file: `clean-stale-modifier-prices`, `cleanup-print-ready-files`, `create-super-admin`, `delete-orders-by-external-id`, `round-money-fields`, `reset-review-push-state`) | Đổi tên DB, tên container và đường dẫn trong comment hướng dẫn chạy; trong `cleanup-print-ready-files.js:34` đổi cả đường dẫn mặc định |

**Chưa đổi ở phase này:** `LARK_PRINTVERSE_BOT_ID` trong 2 file env mẫu (đi cùng code ở Phase 7).

**Lưu ý:** các file `.env.development` / `.env.production` thật không nằm trong repo. Nếu máy người dùng có, nhắc họ tự cập nhật — AI không tự sửa file chứa secret.

**Kiểm tra:** `rg -i printverse apps/api/docker apps/api/scripts apps/api/.env.development.example apps/api/.env.production.example apps/web/.env.production.example` chỉ còn: bucket dev, label service, `LARK_PRINTVERSE_BOT_ID`. `docker compose -f apps/api/docker/docker-compose.yml config` không lỗi (nếu máy có Docker).

**Commit:** `rename docker, env templates and ops scripts to hasaprint`

---

## Phase 4 — Backend: chuỗi hiển thị và định danh không dính dữ liệu

**Phạm vi:** `apps/api/src/**`. Chỉ đổi những thứ **không** được lưu trong DB và không khớp với dữ liệu sẵn có.

| File:dòng | Việc |
|---|---|
| `setup-swagger.ts:7` | `'HasaPrint Private API'` |
| `modules/mail/mail.module.ts:36` | `from: 'no-reply@hasaprint.com'` |
| `seed/seed.module.ts:346` | `from: 'no-reply@hasaprint.com'` |
| `modules/transaction/transaction.service.ts:1011,1159,1344` | Subject `'HasaPrint Order Payment'` |
| `shared/services/bee-fun.service.ts:214` | `Vendor: 'HasaPrint'`; dòng 62–63 là comment mẫu, đổi theo |
| `shared/services/onospod.service.ts:266` | `identifier: 'HasaPrint API'` |
| `modules/upload/upload.service.ts:1015,1019,1021` | `hasaprint-resize`, `hasaprint-data`, comment |
| `modules/orbit/orbit.service.ts:343`, `modules/tool/tool.controller.ts:130,148,166`, `modules/tool/tool.module.ts` | Chỉ đổi chữ "PrintVerse" trong comment và `summary` Swagger. Giữ nguyên chữ `PV` và tên route (Phase 7) |

**Rủi ro cần báo người dùng:** `Vendor` (BeeFun) và `identifier` (OnosPOD) được gửi sang nhà cung cấp. Nếu HasaPrint dùng chung tài khoản nhà cung cấp với PrintVerse, đổi giá trị này có thể ảnh hưởng đối soát bên họ.

**Chưa đổi ở phase này (để Phase 7):** `ProviderCode.PRINTVERSE`, `admin@printverse.press`, `thomffngoai@printverse.press`, `printverseBotId`.

**Kiểm tra:** `rg -i printverse apps/api/src` chỉ còn các mục Phase 7 vừa liệt kê. `pnpm build:api` cho kết quả không tệ hơn mốc Phase 0.

**Commit:** `rename backend display strings to HasaPrint`

---

## Phase 5 — Frontend: text thương hiệu và định danh kỹ thuật

**Phạm vi:** `apps/web/**`. Chỉ đổi tên, **không** đổi thiết kế (thiết kế là Phase 10).

### 5.1 Text hiển thị ("PrintVerse" → "HasaPrint")

- `index.html:7` — title: `HasaPrint — Premium Print & Fulfillment` (câu mô tả giữ tạm, Phase 10 quyết định lại).
- `alt="PrintVerse"` ở logo: `components/shell/TopNav.tsx:174,179,361,362`, `pages/login/index.tsx:87,88`, `pages/login/ForgotPassword.tsx:39,40`, `pages/register/index.tsx:86,87`.
- `pages/login/index.tsx:156` (dòng bản quyền), `layouts/mainLayout/MainLayout.tsx:77` (tiêu đề thông báo).
- `components/contact/ContactFloatingButton.tsx:46`, `components/shell/CommandPalette.tsx:211`, `components/products/ProductGuidelines.tsx:31`.
- `components/Orders/ordersTable/TopUpModal.tsx:190,371,471`.
- `pages/about/index.tsx:90,143,222,314,371` và email `support@hasaprint.com` ở dòng 382, 386. Nội dung trang About mô tả công ty PrintVerse — chỉ đổi tên, đánh dấu trong Ghi chú để Phase 10 viết lại nội dung.
- `pages/account/api-keys/index.tsx:234`, `pages/catalogs/index.tsx:185`.
- `pages/catalogs/products/ProductMatch.tsx:462,466`, `ProductDuplicate.tsx:477,510`.
- `pages/tools/*.tsx`: chỉ đổi chữ "PrintVerse"/"Printverse" trong mô tả, comment, tên sheet Excel (`'Hasaprint'`) và tên file xuất (`-hasaprint-`). **Giữ** chữ `PV` và tên component (Phase 7). Riêng `PvToPvTool.tsx:43,256` và `ToolSettings.tsx:19` nói về "instance PrintVerse khác" là nguồn dữ liệu của hệ cũ — **giữ chữ PrintVerse** ở các dòng này.

### 5.2 Trang tài liệu Partner API (`pages/developers/**`, `components/developers/DocsSidebar.tsx`)

- "PrintVerse Partner API", "PRINTVERSE API", "[PrintVerse API]"… → HasaPrint.
- `https://api.printverse.space` → `https://api.hasaprint.com` (toàn bộ ví dụ curl và biến `BASE`).
- `printverse.space` (link và text) → `hasaprint.com`; `DocsSidebar.tsx:82` → `https://hasaprint.com/app/account/api-keys`.
- `GetOrder.tsx:41` — `https://cdn.hasaprint.com/...` (đây là JSON ví dụ, không phải ảnh thật).
- `sections/Webhooks.tsx:23` — `X-HasaPrint-Signature`. Header này hiện chỉ có trong tài liệu, backend chưa gửi (đã kiểm tra: `apps/api` không có chuỗi này). Ghi vào Ghi chú để khi làm webhook thật dùng đúng tên mới.

### 5.3 Định danh kỹ thuật

- Class CSS `printverse-popover` → `hasaprint-popover`. Phải đổi **đồng bộ** ở mọi nơi: `components/compat/` (`Dropdown`, `Drawer`, `DatePicker`, `Modal`, `Popover`, `Popconfirm`, `Pagination`, `Select`, `Table`), `components/shell/TopNav.tsx:277`, `ImpersonatePopover.tsx:157`, `components/home/PeriodRangeBar.tsx:124`. `Drawer.tsx:13` và `Modal.tsx:41` dùng nó làm selector (`.printverse-popover`) — sót một chỗ là popover trong Modal/Drawer bị đóng sai.
- `store/themeStore.ts:27,41` — key `printverse-theme` → `hasaprint-theme` (hai dòng phải giống nhau).
- `components/shell/CommandPalette.tsx:23` — `'printverse.pressmand.recent'` → `'hasaprint.command.recent'` (chuỗi cũ là lỗi do một lần tìm-thay-thế trước đây).
- `theme/globals.css:1` — comment.

**Chưa đổi ở phase này:** ảnh logo (Phase 6); 3 URL ảnh thật trong mục "Không được đổi mù"; `sku: 'PV-WS01-BLK-S'` trong `constants/order.ts:19` (Phase 7).

**Kiểm tra:**
- `rg -i printverse apps/web` chỉ còn: 3 dòng URL ảnh thật, file `printverse-mark.svg`, và các dòng "instance PrintVerse khác".
- `rg "printverse-popover" apps/web` → 0 kết quả.
- `pnpm build:web` không tệ hơn mốc Phase 0.
- Chạy web, mở một Select bên trong một Modal và chọn giá trị: Modal không được tự đóng.

**Commit:** `rename frontend branding text and identifiers to HasaPrint`

---

## Phase 6 — Logo, favicon, tài nguyên hình ảnh

**Cần từ người dùng:** file logo HasaPrint (sáng + tối), biểu tượng vuông (sáng + tối), favicon. Chưa có file → phase này dừng ở bước 1.

1. Liệt kê nơi dùng ảnh cũ: `rg "Print1|Print2|logo\.svg|favicon|printverse-mark" apps/web`. Các file hiện có trong `apps/web/src/assets/images/`: `logo.svg`, `Print1.png`, `Print1-dark.png`, `Print2.png`, `Print2-dark.png`, `favicon.png`, `printverse-mark.svg` (chứa chữ "PV").
2. Thay bằng file mới, đặt tên trung tính: `logo.svg`, `logo-dark.svg`, `mark.png`, `mark-dark.png`, `favicon.png`. Cập nhật mọi import (`TopNav.tsx`, `MainLayout.tsx`, `login/`, `register/`, `ForgotPassword.tsx`, `index.html:5`).
3. Xoá `printverse-mark.svg` và các file `Print*.png` sau khi `rg` xác nhận không còn nơi nào import.

**Kiểm tra:** `pnpm build:web` qua; mở trang login, thanh điều hướng (cả chế độ sáng và tối) và tab trình duyệt để nhìn logo mới.

**Commit:** `replace PrintVerse logo assets with HasaPrint`

---

## Phase 7 — Định danh dính dữ liệu

**Bối cảnh (D1 đã chốt):** DB của HasaPrint được clone **toàn bộ** từ DB nguồn, sau đó xoá đơn hàng và user bằng script (Phase 7C). HasaPrint không kế thừa đơn nào, vì vậy mọi định danh đều đổi được sang `HS`. Nhưng dữ liệu còn lại (sản phẩm, variant, provider, system-config…) vẫn mang giá trị cũ, nên đổi code phải đi kèm chuẩn hoá dữ liệu (Phase 7C). Thứ tự bắt buộc: 7A → 7B → 7C.

Viết tắt mới: `PV` → `HS`, `pv` → `hs`, `Pv` → `Hs`.

### Phase 7A — Hằng số dùng chung và định danh backend

| # | Mục | Vị trí | Việc |
|---|---|---|---|
| 7A.1 | Provider code | `packages/shared/enums/provider-code.ts:2,55`; dùng ở `apps/api/src/modules/order/order.service.ts:8322,8347,10309` | Key và value `PRINTVERSE` → `HASAPRINT`. Dòng 55 là URL logo thật trên `i.ibb.co` — giữ URL cho tới khi có logo mới (Phase 6), chỉ đổi key |
| 7A.2 | Mã đơn POD | `packages/shared/constants/order.ts:4` | `ORDER_CODE_PREFIX = 'HS_'`. Trước đó `rg "PV_"` trong `apps` và `packages` để tìm chỗ hard-code prefix |
| 7A.3 | SKU công khai | `packages/shared/constants/color-code.ts:1,41,46`; ví dụ `apps/web/src/constants/order.ts:19`; comment `apps/api/src/modules/product/product.service.ts:567` | `HS-{type}-{color}-{size}`. `rg "PV-"` để tìm chỗ parse hoặc so khớp SKU theo prefix |
| 7A.4 | Mã đơn Dropship/Stock `'PS_'` | `packages/shared/constants/dropship-order.ts:3`, `stock-order.ts:3` | **Không đổi.** Dropship và Stock không dùng ở HasaPrint (D6) — không động tới |
| 7A.5 | Email admin seed | `apps/api/src/seed/seed.service.ts:360,470,683`; `apps/api/scripts/create-super-admin.js` | `admin@hasaprint.com` (chỉ là đổi chuỗi; user này không có trong dữ liệu clone, và các hàm seed dùng nó là hàm bảo trì đơn chạy tay, không chạy mặc định) |
| 7A.6 | Email hard-code `thomffngoai@printverse.press` | `dropship-order.service.ts:1737`, `stock-order.service.ts:1811`, `order.service.ts:4313` (đã comment) | Email này không còn dùng (người dùng xác nhận). `order.service.ts:4313`: xoá dòng comment. Hai dòng trong service Dropship/Stock: **không sửa** (D6), đưa vào Danh sách giữ lại ở Phase 9 |
| 7A.7 | Regex `EMAIL_PRINTVERSE` | `packages/shared/constants/patterns.ts:5` | `rg EMAIL_PRINTVERSE`: còn dùng → đổi thành `EMAIL_HASAPRINT` với `@hasaprint\.com`; không dùng → xoá |
| 7A.8 | Lark bot | `apps/api/src/shared/services/api-config.service.ts:375`; `transaction.service.ts:508,1874,2047`; 2 file env mẫu | `LARK_HASAPRINT_BOT_ID` / `hasaprintBotId`. Nhắc người dùng đổi tên biến trong file env thật |

**Kiểm tra:** `pnpm build:api` và `pnpm build:web` không tệ hơn mốc Phase 0 (`packages/shared` đổi nên phải build cả hai). `rg -i printverse packages apps/api/src` chỉ còn URL logo `i.ibb.co` và mục đang chờ trả lời.

**Commit:** `rename provider code, order and SKU prefixes to HasaPrint (HS)`

### Phase 7B — Tool chuyển đổi (D4 đã chốt: HasaPrint giữ cả ba tool PrintEra / Cotik / Hapix)

Giữ nguyên chức năng, chỉ đổi phía "đích" từ PV sang HS. Tên hệ nguồn (PrintEra/PE, Cotik, Hapix) không đổi.

1. **Nhãn giao diện** trong `apps/web/src/pages/tools/*.tsx`: "PE → PV" → "PE → HS", "Cotik → PV" → "Cotik → HS", "Copy form PV" → "Copy form HS", "Product (PV)", "Category PV", "Provider PV", "product PV"… → `HS`.
2. **Tool "PV → PV"** nhập đơn xuất từ một instance PrintVerse khác. Ở HasaPrint nó thành **"PV → HS"** (PrintVerse → HasaPrint). Chữ "PrintVerse" chỉ hệ nguồn trong `PvToPvTool.tsx:43,256` và `ToolSettings.tsx:19` được **giữ**.
3. **Định danh nội bộ** — đổi đồng bộ `packages/shared` + `apps/api` + `apps/web` trong **một** commit, khoảng 150 chỗ:

   | Cũ | Mới |
   |---|---|
   | `ToolType.PeToPv = 'pe-to-pv'` | `PeToHs = 'pe-to-hs'` |
   | `ToolType.CotikToPv = 'cotik-to-pv'` | `CotikToHs = 'cotik-to-hs'` |
   | `ToolType.PvToPv = 'pv-to-pv'` | `PvToHs = 'pv-to-hs'` |
   | Route `/tools/pe-pv-map`, `/tools/pe-to-pv`, `/tools/cotik-to-pv`, `/tools/pv-to-pv` | `/tools/pe-hs-map`, `/tools/pe-to-hs`, `/tools/cotik-to-hs`, `/tools/pv-to-hs` |
   | `PE_TO_PV_MAP_KEY = 'pe_to_pv_product_map'` | `PE_TO_HS_MAP_KEY = 'pe_to_hs_product_map'` |
   | DTO/type `PeToPvMapItem*`, `ToolPeToPv*`, `ToolCotikToPv*`, `ToolPvToPv*`, `UpdatePeToPvMapDto`, `GetPeToPvMapResDto` | `…PeToHs…`, `…CotikToHs…`, `…PvToHs…` |
   | Field `pvSku`, `pvProductId` | `hsSku`, `hsProductId` |
   | Hàm `getPeToPvMap`, `setPeToPvMap`, `updatePeToPvMap`, `peToPv`, `cotikToPv`, `pvToPv` | `…PeToHs…`, `peToHs`, `cotikToHs`, `pvToHs` |
   | File `PeToPvTool.tsx`, `CotikToPvTool.tsx`, `PvToPvTool.tsx` | `PeToHsTool.tsx`, `CotikToHsTool.tsx`, `PvToHsTool.tsx` (dùng `git mv`) |
   | Tên file xuất `pe-to-pv-…xlsx`, `pv-to-pv-…xlsx` | `pe-to-hs-…`, `pv-to-hs-…` |

   File liên quan: `packages/shared/enums/tool-type.ts`, `packages/shared/dtos/tool.dto.ts`, `apps/api/src/modules/tool/{tool.controller,tool.service,tool.module}.ts`, `apps/web/src/services/tool.ts`, `apps/web/src/pages/tools/{index,ToolSettings,PeToPvTool,CotikToPvTool,PvToPvTool,HapixCloneTool}.tsx`.

   Cẩn thận: không dùng tìm-thay-thế mù chuỗi `Pv`/`pv` trên toàn repo — nó khớp cả những từ không liên quan. Làm theo từng file trong danh sách trên, và trong tool PV → HS phân biệt `PV` nguồn (giữ) với `PV` đích (đổi).

**Kiểm tra:**
- `rg "\bPV\b|PeToPv|CotikToPv|PvToPv|pe-to-pv|cotik-to-pv|pv-to-pv|pe_to_pv|pvSku|pvProductId" apps packages` chỉ còn `PV` chỉ hệ nguồn trong tool PV → HS.
- `pnpm build:api`, `pnpm build:web` không tệ hơn mốc Phase 0.
- Mở tab Tools: ba tool chuyển đổi hiện đúng nhãn mới; tab Settings lưu được map PE → HS.

**Commit:** `rename conversion tools target from PV to HS`

### Phase 7C — Script dọn và chuẩn hoá DB đã clone

**Cách làm (D1):** clone **toàn bộ** DB nguồn sang DB HasaPrint, rồi chạy một script có **tuỳ chọn** xoá đơn hàng và xoá user. Clone toàn bộ giữ nguyên mọi tham chiếu (variant, provider, role, permission, ảnh, bảng giá), nên không phải lo thiếu collection.

Quy trình clone (dump/restore) đã có ở `documents/Plans/white-label-clone-vps.md` mục 5 — dùng lại, không viết lại ở đây.

#### An toàn — đọc trước khi viết script

- Script **chỉ thao tác trên MongoDB**. Không xoá file trên R2/S3/CDN: file ảnh có thể vẫn nằm trên bucket của hệ nguồn và hệ nguồn còn dùng.
- Script phải **từ chối chạy** nếu không truyền tên DB đích một cách tường minh, và từ chối nếu tên DB là `printverse` (tên DB của hệ nguồn). Mục đích: không bao giờ chạy nhầm lên DB gốc.
- Mặc định là **chạy thử**: chỉ in số document sẽ xoá/đổi theo từng collection. Chỉ ghi khi có cờ `APPLY=true`.
- Chạy script **trước lần khởi động API đầu tiên** trên DB clone. DB clone còn chứa đơn thật; nếu API khởi động với cron bật và credential nhà cung cấp/SMTP/Telegram của hệ cũ, nó có thể gọi trùng API thật hoặc gửi mail cho khách thật (xem `white-label-clone-vps.md` mục 2).
- Chạy lại nhiều lần không gây hại.
- Tên collection dưới đây lấy từ `@DatabaseEntity` ngày 16/11/2026; kiểm tra lại với code trước khi viết.

#### Script: `apps/api/scripts/hasaprint-clean-cloned-db.js` (mongosh)

Tham số (truyền qua `--eval` như các script sẵn có): `TARGET_DB`, `DELETE_ORDERS`, `DELETE_USERS`, `KEEP_EMAILS` (mặc định `['namdfang@gmail.com']`), `APPLY`.

**Phần 1 — Chuẩn hoá (luôn chạy):**

| Dữ liệu | Việc |
|---|---|
| `productVariants`: SKU công khai `PV-…` | → `HS-…`. Trước đó `rg` trong entity để tìm mọi collection khác lưu SKU này (`price_group_items`, `customer_prices`, `modifier_prices`…) và đổi cùng lúc |
| `providers`: `code: 'PRINTVERSE'` | → `'HASAPRINT'` |
| `system_configs`: key `pe_to_pv_product_map` | Đổi key thành `pe_to_hs_product_map`, giữ value |
| `system_configs`: key `tool_visibility` | Trong value: `pe-to-pv` → `pe-to-hs`, `cotik-to-pv` → `cotik-to-hs`, `pv-to-pv` → `pv-to-hs` |

**Phần 2 — Tuỳ chọn `DELETE_ORDERS`:** xoá toàn bộ document của:

- Đơn POD: `orders`, `lineItems`, `providerOrders`, `trackings`, `imports`, `issues`, `orbitUploads`, `labelMerges`, `exports`.
- Đơn Dropship/Stock (chỉ xoá dữ liệu, không đụng code): `dropShipOrders`, `dropshipOrderItems`, `stockOrders`, `stockOrderItems`.
- Giao dịch và lịch sử gắn với đơn: `transactions`, `mailHistory`, `notifications`, `apiAuditLogs`, `actions`.
- `counters`: đặt lại các bộ đếm sinh mã đơn để mã `HS_…` bắt đầu từ đầu. Đọc `counter.service.ts` và chỗ dùng ở `order.service.ts:3371` để biết counter nào thuộc đơn; không xoá counter dùng cho việc khác (ví dụ mã user).
- Số dư ví của user còn lại: đặt về 0, vì toàn bộ giao dịch đã bị xoá. Xác định field số dư trong `user.entity.ts`.

**Phần 3 — Tuỳ chọn `DELETE_USERS`:** xoá mọi user **trừ** email trong `KEEP_EMAILS`.

- Trước khi xoá, kiểm tra user được giữ tồn tại và có role SuperAdmin. Không thoả → dừng, không xoá gì (tránh tự khoá mình khỏi hệ thống).
- Xoá dữ liệu thuộc về user bị xoá: `stores`, `apiKeys`, `webhooks`, `customer_prices`, `feedbacks`, `userLogs`, `folders`.
- `images`, `uniqueImages`: chỉ xoá document do user bị xoá tải lên **và** không được sản phẩm, variant, category, provider hay user được giữ tham chiếu. Ảnh sản phẩm phải còn nguyên.
- Tham chiếu tới user bị xoá trong dữ liệu được giữ (`createdBy`, `updatedBy`… trong `products`, `productVariants`, `categories`, và các field trỏ `UserEntity` khác): gán về user được giữ.
- **Giữ nguyên:** `products`, `productVariants`, `productVariantLogs`, `productWeights`, `categories`, `providers`, `roles`, `permissions`, `customRoles`, `departments`, `price_groups`, `price_group_items`, `modifier_prices`, `mailTemplates`, `contents`, `system_configs`, `cronjobs`, `files`.

**Phần 4 — Báo cáo:** in bảng số document trước/sau theo collection, và danh sách tham chiếu mồ côi còn lại (nếu có).

#### Việc cần làm trong phase này

1. Đọc các entity liên quan để xác nhận tên collection, field tham chiếu, field số dư ví.
2. Viết script theo đặc tả trên.
3. Chạy thử trên một bản sao DB (không phải DB sẽ dùng thật), đưa bảng số liệu cho người dùng duyệt.
4. Người dùng chạy thật với `APPLY=true`. AI không tự chạy thật.

**Kiểm tra sau khi chạy thật:** đăng nhập bằng `namdfang@gmail.com`; danh sách sản phẩm và một sản phẩm bất kỳ hiển thị đủ ảnh, variant, giá; danh sách đơn trống; danh sách user chỉ còn một; tạo đơn POD thử: mã `HS_…`, SKU `HS-…`; tab Tools còn đúng phân quyền và map PE → HS.

**Commit:** `add script to clean and normalize cloned database for HasaPrint`

---

### Phase 7D — Copy file ảnh sang bucket riêng của HasaPrint

**Quyết định:** HasaPrint dùng bucket riêng, phục vụ qua `cdn.hasaprint.com`. Không dùng chung bucket với PrintVerse.

**Hiện trạng dữ liệu:** mỗi document trong `images` lưu `bucket`, `region`, các key (`key`, `previewKey`, `thumbKey`) **và URL đầy đủ** (`url`, `previewUrl`, `thumbUrl`) — xem `apps/api/src/modules/upload/image.entity.ts`. Vì vậy copy file chưa đủ, còn phải sửa URL và tên bucket trong DB.

**Cần từ người dùng trước khi chạy:** bucket R2 mới đã tạo, domain `cdn.hasaprint.com` đã trỏ vào bucket đó, và credential của **cả hai** bucket (bucket nguồn chỉ cần quyền đọc).

**Thứ tự:** chạy **sau** Phase 7C. Khi đó ảnh của user đã xoá không còn trong DB, chỉ phải copy phần ảnh còn dùng.

1. Đọc `upload.service.ts` và `api-config.service.ts` để biết cách hệ thống ghép URL (biến env CDN, cấu trúc key) và các biến env bucket cần đặt cho HasaPrint.
2. Tìm mọi nơi khác lưu URL ảnh dạng chuỗi ngoài collection `images`: `rg` trong các entity của product, product variant, category, provider, user, mail template, content (ví dụ mockup, ảnh trong mô tả HTML, logo provider). Liệt kê cho người dùng trước khi sửa.
3. Viết `apps/api/scripts/hasaprint-copy-images.mjs`:
   - Đọc danh sách key từ `images` (bỏ qua document có `storage: 'local'` và ảnh Google Drive — chúng không nằm trên bucket).
   - Copy từng object từ bucket nguồn sang bucket đích, **giữ nguyên key**. Bỏ qua object đã có ở đích để chạy lại được. **Chỉ đọc** bucket nguồn, không xoá, không ghi.
   - Ghi log các key copy lỗi hoặc không tồn tại ở nguồn.
   - Có chế độ chạy thử: chỉ đếm số object và tổng dung lượng.
4. Sau khi copy xong và không còn lỗi: cập nhật DB — `bucket` (và `region` nếu khác), đổi host trong `url`, `previewUrl`, `thumbUrl` sang `cdn.hasaprint.com`, cùng các field tìm được ở bước 2. Bước này cũng mặc định chạy thử, và từ chối chạy trên DB tên `printverse`.
5. Sau phase này, 3 URL ảnh mẫu trong mục "Không được đổi mù" (`printversecdn.iamzic.com/printverse-dev/...`, `cdn.printverse.press/image/...`) có thể được thay: tải file đó lên bucket mới rồi đổi URL trong code web.

**Kiểm tra:** `db.images.countDocuments({ url: /printverse/ })` bằng 0; mở danh sách sản phẩm và 5 sản phẩm bất kỳ, tab Network của trình duyệt chỉ tải ảnh từ `cdn.hasaprint.com`; tải lên một ảnh mới và xác nhận nó nằm ở bucket mới.

**Commit:** `add script to copy product images to HasaPrint bucket`

---

## Phase 8 — Tài liệu `documents/`

| Nhóm | File | Việc |
|---|---|---|
| Hiện trạng | `README.md`, `documents/Foundation/*`, `documents/Architecture/*`, `documents/FunctionDescription/*`, `documents/ShipBySeller.md`, `documents/FinancialStatsGuide.md`, `documents/resizeDesign/*` | Đổi tên thương hiệu, domain, tên container/DB/đường dẫn cho khớp với kết quả Phase 2–7. Mục nào ở Phase 7 được **giữ** thì tài liệu cũng giữ và ghi rõ là di sản |
| Vận hành | `documents/Plans/deployment-ubuntu-vps.md` (112 chỗ), `cicd-github-actions-runner.md` (24), `cloudflare_r2_migration.md` (16) | Đổi tên để dùng được cho việc deploy HasaPrint. Giá trị hạ tầng thật của PrintVerse (IP, tên bucket, domain đang chạy) thay bằng placeholder `<...>` |
| Lịch sử | Các file còn lại trong `documents/Plans/`, `documents/risks/security-audit-2026-04-03.md` | **Không** tìm-thay-thế. Thêm một dòng đầu file: `> Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026). HasaPrint kế thừa codebase này; tên PrintVerse bên dưới được giữ nguyên.` |
| Đặc biệt | `documents/Plans/white-label-clone-vps.md` | Mô tả đúng quy trình tạo một instance mới từ PrintVerse — giữ nội dung, thêm dòng ghi chú lịch sử và trỏ sang file kế hoạch này |
| Dữ liệu mẫu | `documents/datas/order-import-samples/*` | Đổi chữ "printverse" trong hướng dẫn và email mẫu; đổi SKU mẫu `PV-…` → `HS-…` cho khớp Phase 7A.3 (file `.xlsx` mẫu cần người dùng tự sửa hoặc tạo lại) |
| Script mới | `documents/FunctionDescription/Scripts.md` | Thêm mô tả `rebrand-cloned-data.js` (Phase 7C); `documents/FunctionDescription/Tools.md` cập nhật tên tool và route mới (Phase 7B) |

Việc tiện làm cùng lúc: `README.md` và `documents/Foundation/System_Overview.md` còn ghi Ant Design và styled-components, trong khi `CLAUDE.md` nói đã gỡ. Sửa cho khớp `CLAUDE.md`.

**Kiểm tra:** `rg -il printverse documents README.md` — mỗi file còn lại phải thuộc nhóm "Lịch sử"/"Đặc biệt" (có dòng ghi chú đầu file) hoặc chứa mục được giữ có chủ đích.

**Commit:** `update documents for HasaPrint rebrand`

---

## Phase 9 — Rà soát cuối

1. Quét toàn repo:
   ```bash
   rg -i "printverse" --glob '!pnpm-lock.yaml' --glob '!documents/datas/**' --glob '!.impeccable/**'
   rg "\bPV\b|PV_|PV-" apps packages
   ```
2. Với **từng** kết quả còn lại: đổi nốt, hoặc đưa vào "Danh sách giữ lại" kèm lý do.
3. Điền "Danh sách giữ lại" vào khối định danh trong `CLAUDE.md` (tạo ở Phase 1): mỗi dòng gồm vị trí, giá trị, lý do giữ, điều kiện để đổi sau này.
4. `pnpm install`, `pnpm build`, `pnpm lint`. So với mốc Phase 0.
5. Chạy thử: khởi động docker, API, web; đăng nhập; mở Swagger (`/documentation`) xem tiêu đề; mở trang About, Developers, Tools; gửi thử một mail để xem người gửi.
6. Cập nhật Bảng tiến độ, đổi dòng đầu file này thành "Hoàn tất ngày …".

**Commit:** `finalize HasaPrint rebrand and document retained legacy names`

---

## Phase 10 — Làm lại giao diện seller (ngoài phạm vi)

Chưa lập kế hoạch ở đây. Khi bắt đầu, tạo file riêng trong `upgrate/` (ví dụ `seller-ui-redesign-plan.md`). Những thứ các phase trên cố ý để lại cho phase này:

- Bảng màu vàng gold / đồng và font Manrope + Fraunces của PrintVerse (`apps/web/src/theme/globals.css`, `documents/Architecture/Design_System.md`).
- Câu mô tả trong title (`Premium Print & Fulfillment`) và dòng bản quyền trang login.
- Toàn bộ nội dung trang About (`apps/web/src/pages/about/index.tsx`).
- Bố cục shell, TopNav, trang login/register.

---

## Câu hỏi đã trả lời (16/11/2026)

| Câu hỏi | Trả lời |
|---|---|
| File ảnh sản phẩm để ở đâu? | Copy sang bucket riêng, phục vụ qua `cdn.hasaprint.com` (Phase 7D) |
| Giữ user nào? | Chỉ `namdfang@gmail.com` |
| DB nguồn? | DB của PrintVerse — SKU dạng `PV-…`, provider code `PRINTVERSE` |

## Việc người dùng phải tự chuẩn bị

| Việc | Cần trước phase |
|---|---|
| Repo GitHub mới, đổi remote, đổi tên thư mục (D2) | Trước khi push bất kỳ commit nào |
| File logo và favicon HasaPrint | 6 |
| Bản dump DB PrintVerse để chạy thử script | 7C |
| Bucket R2 mới, domain `cdn.hasaprint.com`, credential hai bucket | 7D |
