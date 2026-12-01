> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Plan: Soát đơn (Order Review / Proofing)

> Hiện trạng behavior xem `FunctionDescription/OrderReview.md`. File này là kế hoạch triển khai (tham khảo).

## Mục tiêu
Admin soát design vs mockup từng item của đơn (Processing trở đi), 3 kết quả: Đi đơn / Chờ des / Cần sửa tay. Kết quả lưu ở field `reviewStatus` tách khỏi `OrderStatus`. Full Approved & đang Processing → tự đẩy in (InProduction).

## Quyết định (đã chốt)
- `reviewStatus` = field riêng (item + order), KHÔNG đụng `OrderStatus`.
- Soát từng item → tổng hợp lên đơn (ManualFix > WaitingDesign > Approved > Partial > Pending).
- Phạm vi: Processing trở đi (gồm InProduction, ShipOut...). Đơn đã qua Processing không auto chuyển status.
- File size: BE resolve (ưu tiên `ImageEntity.fileSize`, thiếu thì gọi metadata Drive CDN).
- Lý do (note): tùy chọn. Chỉ Admin.

## Phân đoạn
- **P1 Data**: `OrderReviewStatus` enum + fields `reviewStatus/reviewedById/reviewedAt/reviewNote` (LineItem) + `reviewStatus/reviewedAt` (Order) + expose Zod DTO. ✅
- **P2 BE**: `GET /orders/:id/review`, `POST /orders/:orderId/items/:lineItemId/review`, aggregate, `finalizeApprovedOrder` (hook), guard `validateProviderSendable`, filter+projection `reviewStatus`. ✅
- **P3 FE**: service methods, nút "Soát đơn" (bulk bar, Admin), `OrderReviewModal` full-screen, badge + filter. ✅
- **P4**: cắm "các thao tác sau khi Đi đơn" (user cung cấp) vào `finalizeApprovedOrder` — `TODO(review)`. ⏳

## Ghi chú kỹ thuật
- Import enum trong DTO phải dùng alias `@shared/constants` (không dùng `..`) vì `..` resolve tới `dist` cũ → export mới chưa có → build fail.
- Route `:orderId/review` đặt TRƯỚC `:orderId` trong controller.
- `finalized` xác định bằng cách re-fetch `order.status === InProduction` sau khi gọi `sendToProvider` (vì results trộn cả lỗi lẫn success).
