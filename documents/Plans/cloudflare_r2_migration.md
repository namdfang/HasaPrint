# Hướng dẫn chuyển sang Cloudflare R2 — HasaPrint

Hướng dẫn từng bước setup Cloudflare R2 thay thế AWS S3 cho hệ thống upload của HasaPrint.
**Không cần sửa code** — chỉ đổi environment variables.

---

## Tại sao chọn Cloudflare R2?

| So sánh               | AWS S3             | Cloudflare R2           |
| --------------------- | ------------------ | ----------------------- |
| Storage miễn phí      | 5GB (12 tháng đầu) | **10GB vĩnh viễn**      |
| Egress (bandwidth ra) | $0.09/GB           | **$0 (miễn phí)**       |
| Write requests        | $0.005/1K          | 1 triệu/tháng miễn phí  |
| Read requests         | $0.0004/1K         | 10 triệu/tháng miễn phí |
| S3-compatible API     | Gốc                | **Tương thích 100%**    |

> Với dự án dùng dưới 10GB, chi phí = **$0/tháng**.

---

## Bước 1: Tạo tài khoản Cloudflare

1. Truy cập https://dash.cloudflare.com/sign-up
2. Đăng ký bằng email
3. Xác nhận email
4. Không cần thêm domain hay website — chỉ cần tài khoản là đủ

---

## Bước 2: Tạo R2 Bucket

1. Đăng nhập Cloudflare Dashboard: https://dash.cloudflare.com
2. Ở sidebar trái, click **R2 Object Storage**
3. Lần đầu sẽ yêu cầu **thêm phương thức thanh toán** (thẻ Visa/Mastercard)
   - Cloudflare yêu cầu thẻ để xác minh, nhưng **sẽ không tính phí** nếu dùng trong free tier
   - Có thể dùng thẻ ảo (virtual card) nếu lo ngại
4. Click **Create bucket**
5. Điền thông tin:
   - **Bucket name:** `hasaprint` (hoặc tên tùy chọn, ví dụ `hasaprint-prod`, `hasaprint-dev`)
   - **Location:** Chọn **Automatic** (Cloudflare tự chọn location gần nhất) hoặc chọn **Asia Pacific (APAC)** nếu server ở Việt Nam
6. Click **Create bucket**

### Cấu hình CORS cho bucket (bắt buộc nếu dùng presigned URL từ frontend)

1. Vào bucket vừa tạo → tab **Settings**
2. Kéo xuống phần **CORS Policy** → click **Edit CORS Policy**
3. Thêm config sau:

```json
[
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

> **Lưu ý production:** Thay `"*"` trong `AllowedOrigins` bằng domain thực tế, ví dụ `["https://app.hasaprint.com"]`

4. Click **Save**

---

## Bước 3: Tạo API Token (Access Key)

1. Trong trang **R2 Object Storage**, click **Manage R2 API Tokens** (góc phải trên)
2. Click **Create API Token**
3. Điền thông tin:
   - **Token name:** `hasaprint-api` (đặt tên tùy ý)
   - **Permissions:** Chọn **Object Read & Write**
   - **Specify bucket(s):** Chọn **Apply to specific buckets only** → chọn bucket `hasaprint` vừa tạo
   - **TTL:** Để mặc định (không hết hạn) hoặc set thời gian tùy ý
4. Click **Create API Token**
5. **LƯU LẠI NGAY** các thông tin hiển thị — chỉ hiện 1 lần:

```
Access Key ID:     xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
Secret Access Key: xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
Endpoint:          https://<ACCOUNT_ID>.r2.cloudflarestorage.com
```

> Lưu 3 giá trị này vào nơi an toàn. Nếu mất, phải tạo token mới.

---

## Bước 4: Lấy Account ID

Nếu chưa ghi lại từ bước 3:

1. Vào Cloudflare Dashboard
2. Sidebar trái → **R2 Object Storage**
3. **Account ID** hiển thị ở góc phải trang, hoặc trong URL: `https://dash.cloudflare.com/<ACCOUNT_ID>/r2`

---

## Bước 5: Cập nhật Environment Variables

### File cần sửa

Mở file `.env` (hoặc `.env.development`, `.env.production`) trong thư mục `apps/api/`:

### Giá trị cũ (AWS S3)

```env
AWS_S3_API_VERSION=2010-12-01
AWS_S3_ACCESS_KEY_ID=<aws_access_key>
AWS_S3_SECRET_ACCESS_KEY=<aws_secret_key>
AWS_S3_BUCKET_REGION=eu-central-1
AWS_S3_ENDPOINT=https://s3.eu-central-1.amazonaws.com
AWS_S3_IMAGES_BUCKET_NAME=printverse-dev
```

### Giá trị mới (Cloudflare R2)

```env
AWS_S3_API_VERSION=2010-12-01
AWS_S3_ACCESS_KEY_ID=<r2_access_key_id_từ_bước_3>
AWS_S3_SECRET_ACCESS_KEY=<r2_secret_access_key_từ_bước_3>
AWS_S3_BUCKET_REGION=auto
AWS_S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
AWS_S3_IMAGES_BUCKET_NAME=hasaprint
```

| Variable                    | Giá trị                                         | Giải thích                               |
| --------------------------- | ----------------------------------------------- | ---------------------------------------- |
| `AWS_S3_API_VERSION`        | `2010-12-01`                                    | Giữ nguyên                               |
| `AWS_S3_ACCESS_KEY_ID`      | Token từ bước 3                                 | R2 Access Key                            |
| `AWS_S3_SECRET_ACCESS_KEY`  | Token từ bước 3                                 | R2 Secret Key                            |
| `AWS_S3_BUCKET_REGION`      | `auto`                                          | R2 dùng `auto` thay vì region cụ thể     |
| `AWS_S3_ENDPOINT`           | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` | Thay `<ACCOUNT_ID>` bằng Account ID thực |
| `AWS_S3_IMAGES_BUCKET_NAME` | `hasaprint`                                    | Tên bucket tạo ở bước 2                  |

---

## Bước 6: Cấu hình Public Access (để truy cập file qua URL)

Mặc định R2 bucket là **private**. Cần bật public access để file upload có thể truy cập qua URL (hiển thị ảnh sản phẩm, artwork, mockup...).

### Cách 1: Dùng R2.dev subdomain (nhanh, dễ)

1. Vào bucket `hasaprint` → tab **Settings**
2. Phần **Public Access** → **R2.dev subdomain**
3. Click **Allow Access**
4. Cloudflare cấp URL dạng: `https://pub-xxxxxxxxxxxx.r2.dev`

> URL truy cập file: `https://pub-xxxxxxxxxxxx.r2.dev/<file_key>`

### Cách 2: Dùng Custom Domain (khuyến nghị cho production)

1. Thêm domain vào Cloudflare (ví dụ: `hasaprint.com`)
2. Vào bucket → **Settings** → **Public Access** → **Custom Domains**
3. Click **Connect Domain**
4. Nhập subdomain: `cdn.hasaprint.com`
5. Cloudflare tự tạo DNS record

> URL truy cập file: `https://cdn.hasaprint.com/<file_key>`

### Lưu ý quan trọng

Code hiện tại trong `AwsS3Service` upload file với `ACL: 'public-read'`. R2 **không hỗ trợ ACL**, nhưng sẽ **bỏ qua** tham số này mà không báo lỗi — miễn là đã bật Public Access ở trên.

---

## Bước 7: Kiểm tra hoạt động

### 7.1 Khởi động lại API server

```bash
# Development
pnpm dev:api

# Production
pnpm be-deploy
```

### 7.2 Test upload

1. Đăng nhập vào Web App
2. Thử upload 1 ảnh sản phẩm hoặc artwork
3. Kiểm tra:
   - Upload thành công không?
   - Ảnh hiển thị được không? (mở URL ảnh trên browser)
   - Preview và thumbnail có được tạo không?

### 7.3 Kiểm tra trên Cloudflare Dashboard

1. Vào **R2** → bucket `hasaprint`
2. Tab **Objects** — thấy file vừa upload
3. Kiểm tra cấu trúc folder: `images-original/`, `images-preview/`, `images-thumbnail/`...

### 7.4 Test presigned URL (nếu dùng)

```bash
curl -X POST "http://localhost:3007/api/upload/generate-put-url?key=test.jpg&ContentType=image/jpeg"
```

Response phải trả về `putUrl` với domain R2.

---

## Bước 8: Migrate dữ liệu cũ (nếu có)

Nếu đã có file trên AWS S3 cần chuyển sang R2:

### Dùng rclone (khuyến nghị)

```bash
# Cài rclone
brew install rclone    # macOS
# hoặc
curl https://rclone.org/install.sh | sudo bash    # Linux

# Cấu hình source (AWS S3)
rclone config
# Chọn: New remote → name: aws → type: s3 → provider: AWS → nhập credentials

# Cấu hình destination (Cloudflare R2)
rclone config
# Chọn: New remote → name: r2 → type: s3 → provider: Cloudflare
# endpoint: https://<ACCOUNT_ID>.r2.cloudflarestorage.com
# access_key_id: <r2_key>
# secret_access_key: <r2_secret>

# Sync toàn bộ dữ liệu
rclone sync aws:<old_bucket_name> r2:hasaprint --progress
```

### Dùng Cloudflare Super Slurper (GUI)

1. Vào R2 Dashboard → bucket → **Settings** → **Data Migration**
2. Chọn **Import from AWS S3**
3. Nhập AWS credentials + bucket name
4. Cloudflare tự động copy toàn bộ file

---

## Xử lý sự cố

### Lỗi "SignatureDoesNotMatch"

- Kiểm tra `AWS_S3_ACCESS_KEY_ID` và `AWS_S3_SECRET_ACCESS_KEY` có đúng không
- Đảm bảo không có khoảng trắng thừa trong env

### Lỗi "NoSuchBucket"

- Kiểm tra `AWS_S3_IMAGES_BUCKET_NAME` có đúng tên bucket không
- Kiểm tra endpoint có đúng Account ID không

### File upload thành công nhưng không mở được URL

- Kiểm tra đã bật **Public Access** ở bước 6 chưa
- Nếu dùng R2.dev subdomain, đảm bảo đã click **Allow Access**

### Lỗi CORS khi upload từ frontend

- Kiểm tra CORS policy ở bước 2 đã được cấu hình chưa
- Đảm bảo `AllowedOrigins` chứa domain frontend

### Lỗi "AccessDenied" hoặc "InvalidAccessKeyId"

- Token có thể đã bị xóa hoặc hết hạn → tạo token mới ở bước 3

---

## Tóm tắt checklist

- [ ] Tạo tài khoản Cloudflare
- [ ] Thêm phương thức thanh toán (thẻ Visa/Mastercard)
- [ ] Tạo R2 bucket (tên: `hasaprint`)
- [ ] Cấu hình CORS cho bucket
- [ ] Tạo API Token (Object Read & Write)
- [ ] Lưu lại Access Key ID, Secret Key, Endpoint
- [ ] Bật Public Access (R2.dev subdomain hoặc custom domain)
- [ ] Cập nhật 4 env variables trong `apps/api/.env`
- [ ] Restart API server
- [ ] Test upload + hiển thị ảnh
- [ ] (Tùy chọn) Migrate dữ liệu cũ từ S3 bằng rclone hoặc Super Slurper
