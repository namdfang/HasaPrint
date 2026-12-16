# GDrive Image CDN (gimagecdn.iamzic.com) — Hướng dẫn dùng lại cho dự án khác

Tài liệu mô tả cách HasaPrint biến **link Google Drive khách gửi** (design/artwork) thành **link ảnh preview/thumbnail nhúng được vào `<img>`**, qua một proxy CDN đặt tại `https://gimagecdn.iamzic.com`. Viết để dự án khác copy dùng được ngay.

## 1. Vấn đề & giải pháp

Link share Drive (`https://drive.google.com/file/d/<id>/view`) KHÔNG nhúng trực tiếp vào `<img>` được; link `uc?export=download` thì dính trang confirm virus-scan với file lớn, chậm và không có bản thumbnail. Giải pháp: một **Cloudflare Worker** (domain `gimagecdn.iamzic.com`, code worker KHÔNG nằm trong repo này — deploy riêng) proxy Google Drive và expose 4 endpoint đơn giản theo **file id**.

**Điều kiện duy nhất về phía file**: file Drive phải share công khai ("Anyone with the link – Viewer").

## 2. Contract của CDN

Base URL cấu hình qua env `GDRIVE_CDN_URL` (HasaPrint: `https://gimagecdn.iamzic.com`). `<id>` = Drive file id (HasaPrint validate **đúng 33 ký tự**).

| Endpoint             | Trả về                                                                                                                               | HasaPrint dùng để                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /metadata/<id>` | JSON kiểu Drive API file resource — code đang đọc các field: `name`, `size`, `imageMediaMetadata.width`, `imageMediaMetadata.height` | Validate link lúc import đơn (link chết/không public → lỗi ngay) + lấy tên/size/kích thước lưu vào ImageEntity; backfill `fileSize` khi soát đơn |
| `GET /thumb/<id>`    | Ảnh thumbnail nhỏ (~220px), servable trong `<img>`                                                                                   | Ảnh nhỏ trong bảng orders, preview import                                                                                                        |
| `GET /preview/<id>`  | Ảnh preview vừa (~500px), servable trong `<img>`                                                                                     | Ảnh xem trong drawer/modal                                                                                                                       |
| `GET /original/<id>` | Bytes ảnh gốc full-res, servable trong `<img>`                                                                                       | Màn soát đơn (hiển thị full-res), fallback tải bytes khi tải trực tiếp từ Google fail                                                            |

Id sai → HTTP 400 body `Invalid fileId`.

> Bên trong worker (suy đoán — code không có ở đây): `/metadata` gọi Drive API v3 `files/<id>?fields=...` bằng API key; `/thumb`/`/preview` lấy qua thumbnail của Drive với size khác nhau; `/original` là `files/<id>?alt=media`. Dự án khác muốn tự host chỉ cần viết worker giữ đúng contract 4 endpoint trên.

## 3. Luồng trong HasaPrint (tham chiếu code)

### 3.1. Lúc import đơn — lưu ImageEntity

`OrderService.uploadDriveImage` (`apps/api/src/modules/order/order.service.ts` ~3317):

1. Extract file id từ link khách bằng `UploadService.getGDriveFileId(url)` (`apps/api/src/modules/upload/upload.service.ts` ~801) — hỗ trợ cả 3 dạng link:
   - `.../file/d/<id>/...` → lấy đoạn sau `/file/d/`
   - `...?id=<id>` (cắt tới `&` nếu có)
   - `...&id=<id>`
2. Validate id dài đúng 33 ký tự, sai → `BadRequestException`.
3. `GET {GDRIVE_CDN_URL}/metadata/<id>` — fail → báo "Drive link error" (chặn từ lúc import, không để đơn ôm link chết).
4. Tạo `ImageEntity` với điểm mấu chốt: **`url` / `previewUrl` / `thumbUrl` chỉ lưu MỖI file id** (không lưu link đầy đủ), `isGoogleDrive: true`, kèm `fileName`/`fileSize`/`width`/`height` từ metadata.

### 3.2. Lúc trả ảnh ra FE — build link CDN

`parseUrls(doc)` (`apps/api/src/utils/parse-urls.ts`) mutate doc trước khi response, nhánh `isGoogleDrive`:

- Record cũ lỡ lưu link đầy đủ chứa `drive.google.com`: `url` → `https://drive.google.com/uc?export=download&id=<id>`, `previewUrl` → `{CDN}/preview/<id>`, `thumbUrl` → `{CDN}/thumb/<id>`.
- Record chuẩn (url = bare id, không có `http`): `url` → `{CDN}/original/<id>`, `previewUrl` → `{CDN}/preview/<id>`, `thumbUrl` → `{CDN}/thumb/<id>`.

⚠️ `parseUrls` **MUTATE doc.url** — logic nào cần url GỐC làm khóa (vd tra record đẩy orbit theo `sourceUrl`) phải đọc TRƯỚC khi gọi (đã từng gây bug trạng thái đẩy trong màn soát, xem `OrderReview.md`).

Màn soát (`getOrderReview`) còn build thêm: `originalUrl = {CDN}/original/<id>` (hiển thị full-res trong `<img>`) và `openUrl = https://drive.google.com/file/d/<id>/view` (mở tab Drive).

### 3.3. Tải bytes gốc (resize/đẩy fulfillment)

`resolveArtworkDownload` (~5913): với Drive, tải **TRỰC TIẾP từ Google** trước (`uc?export=download&confirm=t` — `confirm=t` bỏ trang cảnh báo virus của file lớn), fail mới fallback `{CDN}/original/<id>` (proxy chậm hơn, chỉ là đường dự phòng).

### 3.4. FE build link không cần BE

FE cũng tự build được từ link khách (preview lúc import, chưa có ImageEntity) — `artworkThumb` (`apps/web/src/pages/orders/importOrder/PreviewOrders.tsx` ~122): lấy id = `pathname.split('/')[3]` (dạng `/file/d/<id>/view`) hoặc query `?id=`, rồi ghép `https://gimagecdn.iamzic.com/thumb/<id>`.

## 4. Tích hợp vào dự án khác — copy/paste

```js
const GDRIVE_CDN = 'https://gimagecdn.iamzic.com'; // nên đặt qua env

// Extract Drive file id từ mọi dạng link share (trả undefined nếu không phải link Drive hợp lệ)
function getDriveFileId(url) {
  let id;
  if (url.includes('/file/d/')) id = url.split('/file/d/')[1].split('/')[0];
  else if (url.includes('?id=')) id = url.split('?id=')[1].split('&')[0];
  else if (url.includes('&id=')) id = url.split('&id=')[1].split('&')[0];
  return id && id.length === 33 ? id : undefined;
}

function driveImageUrls(customerLink) {
  const id = getDriveFileId(customerLink);
  if (!id) return null;
  return {
    thumb: `${GDRIVE_CDN}/thumb/${id}`, // <img> bảng/list (~220px)
    preview: `${GDRIVE_CDN}/preview/${id}`, // <img> modal (~500px)
    original: `${GDRIVE_CDN}/original/${id}`, // <img> full-res / tải bytes
    metadata: `${GDRIVE_CDN}/metadata/${id}`, // fetch JSON: name, size, imageMediaMetadata.{width,height}
    open: `https://drive.google.com/file/d/${id}/view`, // mở tab Drive
    download: `https://drive.google.com/uc?export=download&id=${id}&confirm=t`, // tải trực tiếp Google (nhanh hơn CDN)
  };
}
```

Khuyến nghị làm theo HasaPrint:

1. **Lưu DB chỉ file id + cờ `isGoogleDrive`**, đừng lưu link CDN đầy đủ — sau này đổi domain CDN chỉ cần đổi env.
2. **Validate lúc nhận link**: gọi `/metadata/<id>` một phát; lỗi → báo user link chưa public/link chết ngay từ đầu.
3. **Tải bytes gốc**: ưu tiên link Google trực tiếp (kèm `confirm=t`), fallback `/original` — CDN proxy chậm hơn tải thẳng.
4. Cache metadata (name/size/width/height) vào DB ngay lúc validate để khỏi gọi lại.

## 5. Phân biệt với CDN khác trong hệ thống

- `gimagecdn.iamzic.com` — proxy **Google Drive** (tài liệu này).
- `printversecdn.iamzic.com` (env `CDN_URL`) — CDN **R2/S3** cho ảnh user tự upload; ảnh không phải Drive lưu path tương đối, `parseUrls` prepend `CDN_URL`. Vụ replace `.abc.com→.iamzic.com` ở FE là của CDN này, không liên quan Drive.
