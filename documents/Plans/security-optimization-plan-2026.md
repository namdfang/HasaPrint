> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Kế Hoạch Tối Ưu Hóa Bảo Mật Hệ Thống (PrintVerse)

Dựa trên báo cáo kiểm soát bảo mật ngày 03/04/2026, tài liệu này đề xuất lộ trình và cách thức triển khai chi tiết để khắc phục các lỗ hổng từ Nghiêm trọng (Critical) đến Trung bình (Medium).

---

## 1. Ưu Tiên 1: Khắc Phục Các Lỗ Hổng Nghiêm Trọng (Tuần 1)

Các lỗ hổng này có nguy cơ gây mất kiểm soát hệ thống hoặc thất thoát tài chính ngay lập tức.

<!-- ### 1.1. Chuẩn Hóa Cơ Chế "Master Password" (Dạng Bật/Tắt)
- **Vấn đề:** Cho phép dùng một password chung để vào bất kỳ tài khoản nào mà không có sự kiểm soát.
- **Giải pháp:**
    - **Backend:** Thêm một biến cấu hình trong Database/Config (ví dụ: `enable_master_password`) để bật/tắt tính năng này.
    - **Logic Login:** Chỉ cho phép đăng nhập bằng `MASTER_PASSWORD` nếu `enable_master_password = true`.
    - **Frontend:** Thêm một nút gạt (Toggle) trong phần **Settings -> Security** của trang Admin (chỉ Tài khoản Admin/Super Admin mới thấy).
    - **Audit Log:** Ghi lại log mỗi khi Admin thay đổi trạng thái On/Off của tính năng này. -->

### 1.2. Thắt Chặt Cấu Hình CORS & Helmet
- **Vấn đề:** `origin: '*'` và thiếu CSP headers.
- **Giải pháp:**
    - Cấu hình whitelist domains cụ thể trong `apps/api/src/main-nest.ts`.
    - Cấu hình Helmet với Content Security Policy (CSP) chặt chẽ để chặn các script lạ.

### 1.3. Bảo Mật Cổng Thanh Toán (Payment Webhook)
- **Vấn đề:** Không xác thực webhook, cho phép tạo giao dịch ảo.
- **Giải pháp:** 
    - [Tạm hoãn] Hiện tại chưa cần dùng đến webhook này, nên tạm thời đóng/comment lại logic liên quan để tránh bị lợi dụng.

### 1.4. Xử Lý Race Condition Trong Ví (Double Spending & Debt Limit)
- **Vấn đề:** Trừ tiền không atomic dẫn đến việc vượt quá hạn mức công nợ (Debt Limit) khi có nhiều request đồng thời.
- **Giải pháp:**
    - [Tạm hoãn]
     <!-- Sử dụng `findOneAndUpdate` với điều kiện kiểm tra hạn mức ngay trong câu lệnh update (Atomic Update).
    - Ngay cả khi cho phép nợ, lệnh update phải kiểm tra: `balance - amount >= debtLimit`.
    - Ví dụ: `db.users.updateOne({ _id: userId, $expr: { $gte: [ { $subtract: ["$balance", amount] }, "$debtLimit" ] } }, { $inc: { balance: -amount } })`. -->

### 1.5. Chống Brute Force & Rate Limiting
- **Vấn đề:** Endpoint Login không có giới hạn số lần thử.
- **Giải pháp:**
    - Enable `@nestjs/throttler` cho toàn bộ ứng dụng.
    - Áp dụng Rate Limit riêng (ví dụ 5 lần/15 phút) cho endpoint `/auth/login`.

---

## 2. Ưu Tiên 2: Bảo Vệ Dữ Liệu & Chặn Tấn Công Injection (Tuần 2)

### 2.1. Ngăn Chặn NoSQL Injection
- **Vấn đề:** Truyền trực tiếp string của user vào `$regex`.
- **Giải pháp:**
    - Tạo một utility `escapeRegExp` và áp dụng cho tất cả các tìm kiếm dùng regex trong Service.
    - Rà soát >12 files bị ảnh hưởng (Order, User, Artwork...).

### 2.2. Kiểm Tra Quyền Sở Hữu Tài Nguyên (IDOR Protection)
- **Vấn đề:** Thao tác Order/Folder mà không check `userId`.
- **Giải pháp:**
    - Luôn thêm `createdBy: user._id` hoặc `sellerId: user._id` vào tham số tìm kiếm khi Update/Delete/View chi tiết.
    - Không chỉ dựa vào `id` truyền lên từ Client.

### 2.3. Ngăn Chặn SSRF Khi Tải File Từ URL
- **Vấn đề:** Hệ thống có thể bị lợi dụng để scan mạng nội bộ qua URL do user cung cấp.
- **Giải pháp:**
    - Sử dụng một library validate IP/Domain.
    - Chặn các dãy IP private (127.0.0.1, 10.x.x.x, 192.168.x.x).
    - Giới hạn Timeout và dung lượng file tối đa khi tải.

### 2.4. Chống XSS Trên Frontend
- **Vấn đề:** Dùng `dangerouslySetInnerHTML` mà không sanitize.
- **Giải pháp:**
    - Sử dụng `dompurify` để làm sạch HTML trước khi render.
    - Ưu tiên hiển thị text thuần nếu có thể.

---

## 3. Ưu Tiên 3: Tăng Cường Bảo Mật Hạ Tầng & Quy Trình (Tuần 3)

### 3.1. Chuyển JWT Sang HttpOnly Cookie
- **Vấn đề:** Token lưu ở localStorage dễ bị đánh cắp qua XSS.
- **Giải pháp:**
    - Cấu hình Backend set cookie với các cờ `httpOnly`, `Secure`, `SameSite=Strict`.
    - Frontend không còn cần lưu token thủ công, trình duyệt sẽ tự gỡ và gửi kèm theo request.

### 3.2. Chuẩn Hóa Logging & Giấu Thông Tin Nhạy Cảm
- **Vấn đề:** Password/Token lọt vào log.
- **Giải pháp:**
    - Sử dụng interceptor để mask/ẩn các trường nhạy cảm (`password`, `access_token`, `secret`) trước khi ghi log.
    - Xóa các `console.log` dư thừa trong code production.

### 3.3. Xác Thực Magic Bytes Khi Upload File
- **Vấn đề:** Bypass kiểm tra định dạng file bằng cách đổi đuôi mở rộng.
- **Giải pháp:**
    - Sử dụng thư viện `file-type` để kiểm tra header của file (magic bytes) thay vì chỉ nhìn vào extension.

---

## 4. Bảng Theo Dõi Tiến Độ (Checklist)

| Danh Mục | Nhiệm Vụ | Mức Độ | Trạng Thái |
| :--- | :--- | :---: | :---: |
| **Auth** | Remove Master Password | Critical | [ ] |
| **Auth** | Rate Limit Login | Critical | [ ] |
| **Auth** | POST Logout (CSRF) | Medium | [ ] |
| **Finance** | Payment Webhook Auth | Critical | [ ] |
| **Finance** | Atomic Wallet Update | Critical | [ ] |
| **Finance** | Amount Validation (>0) | High | [ ] |
| **Infra** | Whitelist CORS Domains | Critical | [ ] |
| **Infra** | Helmet & CSP | Medium | [ ] |
| **Data** | Escape NoSQL Regex | High | [ ] |
| **Data** | Stop logging passwords | High | [ ] |
| **Data** | IDOR Ownership Check | High | [ ] |
| **Frontend**| XSS Sanitization | High | [ ] |
| **Frontend**| HttpOnly Cookie Migration| Medium | [ ] |

## 5. Kế Hoạch Kiểm Thử (Verification)

1.  **Kiểm thử xâm nhập (Pen-test) thủ công:**
    - Thử login bằng Master Password sau khi xóa.
    - Thử nạp tiền ảo bằng cách gọi trực tiếp Webhook.
    - Thử rút tiền bằng cách truyền số âm vào transaction.
2.  **Kiểm thử tự động:**
    - Viết Unit Test cho utility `escapeRegExp`.
    - Viết Integration Test cho logic trừ tiền đồng thời (Race Condition).
3.  **Audit định kỳ:**
    - Chạy lại các tool automated scan sau mỗi sprint bảo mật.

---
**Người lập kế hoạch:** Antigravity (AI Assistant)
**Ngày:** 07/04/2026
