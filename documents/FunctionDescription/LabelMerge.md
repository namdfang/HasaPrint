# Label Merge — Gộp label nhiều đơn thành 1 file PDF

Chức năng **chỉ Admin**. Từ order list (All Orders), admin chọn nhiều đơn → bấm **Merge Labels** → backend gộp ngầm label của các đơn (mỗi đơn 1 label, mỗi label 1 trang) thành 1 file PDF, upload lên R2, trả về **URL public** để admin copy gửi cho bên khác. Trang **Label Merges** (`/orders/label-merges`) quản lý các lần gộp.

## Luồng xử lý

```
FE: chọn đơn → nút "Merge Labels" (ordersTable, chỉ Admin)
  → POST /label-merges { orderIds }            (@Auth Admin)
  → tạo record labelMerges (status Pending) + publish RabbitMQ "<EX>.label-merge.merge"
  → trả về ngay, không chờ gộp

Consumer (label-merge.consumer.ts):
  → status Processing
  → resolve label mỗi đơn: labelFile.url (ưu tiên) hoặc tracking.shippingLabelUrl — giống download-labels zip
  → tải song song (pLimit 8), gộp bằng pdf-lib theo đúng thứ tự đơn được chọn:
      - label PDF  → copy toàn bộ trang
      - label ảnh  → embed PNG/JPG, 1 ảnh = 1 trang đúng kích thước
  → upload PDF lên R2 (UploadService.uploadPdf, FileType.MergedLabel, folder merged-labels/)
  → update record: Done + url (lưu "bucket/key", convert CDN URL khi đọc) + fileKey + mergedCount
    + skippedOrders (đơn thiếu label/tải lỗi/file hỏng) + durationMs + expiresAt (+7 ngày)
  → mọi xử lý in-memory, không ghi file tạm; lỗi → status Error + message
  → 0 label gộp được → Error "No label could be merged"

Cron LABEL-MERGE-CLEANUP (02:30 hằng ngày, cronjob/jobs/label-merge-cleanup.job.ts):
  → record Done có expiresAt quá hạn → xoá object trên R2 (deleteMultiImages) → status Expired, xoá url/fileKey
```

## API

| Endpoint | Role | Mô tả |
|---|---|---|
| `POST /label-merges` | Admin | Body `{ orderIds: string[] }` (1–1000, tự dedupe) → tạo job gộp async |
| `GET /label-merges` | Admin | List phân trang (page/limit), sort mới nhất, populate user (email/fullName), url trả về full CDN URL |

Status: `Pending → Processing → Done | Error`, `Expired` (sau cleanup). Entity: `labelMerges` collection (`label-merge.entity.ts`).

## Frontend

- **Nút "Merge Labels"** (icon FileStack) trong thanh action khi select đơn ở order table — cạnh nút "Labels" (zip). Zip giữ nguyên cho số lượng ít; Merge Labels cho hàng trăm label.
- **Trang `/orders/label-merges`** (menu Orders → Label Merges, chỉ Admin): bảng Created At / Created By / Orders / Merged / Skipped (tooltip danh sách đơn skip) / Duration / Status (tooltip error) / URL (link + nút copy) / Expires At. Tự poll 5s khi còn job Pending/Processing.

## Ghi chú

- Shared: `LabelMergeStatus`, `LabelMergeZod`, `CreateLabelMergeDto`, `GetLabelMergesResDto` (`dtos/label-merge.dto.ts`, `constants/label-merge.ts`); `FileType.MergedLabel`.
- File trên R2 tự xoá sau **7 ngày** (`LABEL_MERGE_EXPIRE_DAYS`) — link gửi đi sẽ chết sau đó, record vẫn giữ để tra cứu.
- Phần "tài chính" của khu vực admin này là hạng mục riêng, chưa triển khai.
