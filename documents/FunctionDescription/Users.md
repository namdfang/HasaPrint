# User Management

Trang quản lý user: `apps/web/src/pages/users/index.tsx` (route `PATHS.USERS`, "User Manager").

## Thành phần

- **`pages/users/index.tsx`**: khung trang — SectionTitle + nút **Create user** / **Export** (xlsx qua `users/export`), `FilterForm` (search), `UsersTable`, và `UserFormModal` (create). Fetch qua `RepositoryRemote.users.getUsers(query)`; phân trang bằng query param `page/limit/search`.
- **Đổi mật khẩu** (`ChangePasswordModal` → `POST /users/change-password`, `ChangePasswordZod`): mật khẩu cũ chỉ cần không rỗng (tài khoản cũ có thể ngắn hơn luật hiện tại), mật khẩu mới ≥ `PASSWORD_MIN_LENGTH` (12) và khớp ô xác nhận; sai mật khẩu cũ → 400 "Incorrect password"; thành công → hash mới, `forcePassChange = false`, ghi `userLogs` type `Change Password`. Log endpoint không ghi body (tránh lộ mật khẩu). Phiên đăng nhập hiện tại vẫn giữ sau khi đổi. Lưu ý: dữ liệu sai định dạng bị `ZodValidationPipe` chặn trước service nhưng hiện trả 500 thay vì 4xx (lỗi chung của pipe).
- **Tự sửa hồ sơ** (trang `/account`, `POST /users/update` → `UserService.updateUser`): nhận fullName, phone, gender, address, avatarId (+ teleBotToken/teleChannelId cho Admin/SuperAdmin/SellerManager); lưu xong xoá cache `user:info:{id}` để `GET /auth/me` trả ngay tên/ảnh mới (web gọi lại `getMe` và cập nhật header).
- **`components/users/UsersTable.tsx`**: bảng + dropdown action mỗi dòng (Edit, Reset Password, Credit topup, Force change password, Set Debt Limit, Clear user cache, Pricing). Edit mở lại `UserFormModal` (mode update → `updateUserByAdmin`). Các modal phụ: ResetPassword, CreditTopup, SetDebtLimit, UserPricingDrawer, UserLogs.
- **`components/users/UserFormModal.tsx`**: form create/update (react-hook-form + zod). Dùng chung cho create (không `dataDefault`) và edit (có `dataDefault`); ở edit password optional.

## Trường dữ liệu (shared `UserZod`)

Cơ bản: `fullName, email, phone, gender, address, roleId, customRoleId, providerId, departmentId, status, password`, `balance/debtLimit/totalTopup/totalSpent`, `avatarId`, `priceGroupIds` (pricing), `userCode` (mã tự sinh).

**Seller / hoa hồng (phục vụ module tính hoa hồng sau này):**

| Field | Ý nghĩa | Nơi nhập/hiển thị |
|---|---|---|
| `shopName` | Tên shop của seller | Form (Input) · cột **Shop / Referrer** |
| `sellerRemark` | Ghi chú nội bộ về seller | Form (Input) · cột **Seller Remark** (truncate + tooltip) |
| `referrerId` | **User ID người giới thiệu** (ai giới thiệu user này) | Form: Select tìm kiếm user (`referrerId`) · cột **Shop / Referrer** hiện `referrer.fullName` |

- `referrerId` đã có sẵn trong `UserZod` + entity (`@Prop ref: 'UserEntity'`) kèm virtual `referrer`; `shopName`/`sellerRemark` là field mới (thêm cả `UserZod` lẫn `UserEntity` để giữ `assertSameType<User, UserEntity>`).
- Cả 3 nằm trong `CreateUserZod` + `UpdateUserZod` (đều optional).
- `refCode` (mã giới thiệu riêng của user role Referrer) là trục khác, không nhầm với `referrerId`.

**Tự đăng ký (trang `/register`, chi tiết ở `Architecture/Auth_System.md` mục 7):**

| Field | Ý nghĩa |
|---|---|
| `authProvider` | `password` (email + mật khẩu) hoặc `google`; không có = admin tạo |
| `googleId` | ID Google đã gắn với tài khoản |
| `emailVerified` | `false` = chưa nhập mã xác thực, chưa login được |
| `welcomeDiscountRemaining` | Số đơn còn được giảm $1 (bắt đầu 10) |
| `welcomeDiscountEnabled` | Bật ưu đãi giảm $1/đơn cho user (mặc định `false` = tính giá thường) |

- Bảng User Manager (`components/users/UsersTable.tsx`) có cột **Sign-up**: tag `Google` (xanh), `Email` (xanh lá) hoặc `Email · unverified` (vàng, chưa nhập mã), `Admin created` (không có `authProvider`); dòng phụ "Google linked" khi tài khoản email đã gắn Google, và "Welcome offer: N/10 left" khi user đã được bật ưu đãi ("Welcome offer: off" cho tài khoản tự đăng ký chưa bật).
- Tài khoản tự đăng ký: role **Seller**, `departmentId` để trống (field này giờ optional trong `UserZod`/entity), tự tạo store mặc định, `referrerId` lấy từ mã giới thiệu (`?ref=` trên link).

## Backend (`apps/api/src/modules/user`)

- **`createUser`**: spread `...createUserDto` → 3 field mới tự persist.
- **`updateUserByAdmin`**: tìm user theo `email`, build `update` gồm `referrerId/shopName/sellerRemark` (đã thêm vào destructure + object); ghi `UserLog` cho field thay đổi. *Lưu ý:* clear referrer (giá trị `undefined`) không `$unset` — Mongoose bỏ qua field undefined nên không xoá referrer cũ.
- **`getUsers`**: `findAllAndCount` populate `role/customRole/department/provider` **+ `referrer`** (`select: fullName/email/userCode`) để bảng hiện tên người giới thiệu.

## Phạm vi quản trị Admin con / Product Manager (SuperAdmin gán)

- `managedUserIds` + `managedProductIds` (optional) trên user role **Admin**: giới hạn Admin chỉ thấy đơn CỦA seller trong danh sách **VÀ** chứa product trong danh sách. Trống cả 2 → toàn quyền.
- `managedProductIds` (optional) trên user role **Product Manager**: giới hạn chỉ thấy/sửa đúng các sản phẩm đó trong Catalog + chỉ thấy đơn (của MỌI seller) có chứa sản phẩm đó — `managedUserIds` không áp dụng cho role này (bị bỏ qua nếu set nhầm). Trống → toàn quyền. Chi tiết ngữ nghĩa + điểm áp filter/chặn truy cập: `Architecture/Auth_System.md` mục 3.2b.
- Form: multi-select "Phạm vi quản lý — Sellers / Sản phẩm" chỉ hiện khi **người đang sửa là SuperAdmin**; hiện CẢ 2 ô khi role được chọn là Admin, chỉ hiện ô "Sản phẩm" khi role được chọn là Product Manager (sellers từ `getUsers` limit 500, products từ `product.getAllProducts` limit 500).
- Dropdown Role trong form user **ẩn option SuperAdmin** (SuperAdmin chỉ gán qua script `create-super-admin.js`); ngoại lệ: user đang sửa vốn là SuperAdmin thì option vẫn hiện để select không hiển thị id thô.

## Giới hạn catalog cho Seller (Admin/SuperAdmin gán)

- `visibleProductIds` (optional) trên user role **Seller**: seller chỉ thấy các product trong danh sách ở Catalogs và chỉ đặt đơn được với chúng (kể cả import/paste, partner API — chặn ở `order.service.createOrder`). Trống → thấy toàn bộ catalog. Chi tiết: `FunctionDescription/Catalogs.md` mục "Giới hạn catalog theo seller".
- Form: multi-select "Catalog — Sản phẩm được thấy" hiện khi **người sửa là Admin/SuperAdmin** và role đang chọn là Seller. BE `updateUserByAdmin` nhận field từ Admin/SuperAdmin, xóa cache `user:{id}` để hiệu lực ngay. `getUserById` ($project cache) phải select `visibleProductIds`.
- `welcomeDiscountEnabled` (boolean, mặc định false) trên user role **Seller/SellerManager**: công tắc «Giảm $1/đơn cho 10 đơn đầu» ở form **sửa** user (chỉ Admin/SuperAdmin), bật thì hiện thêm ô «Số đơn còn được giảm» (`welcomeDiscountRemaining`, 0–1000; bật khi đang 0 thì tự điền 10). BE `updateUserByAdmin` chỉ nhận 2 field này từ Admin/SuperAdmin. Cách tính khi thanh toán: `Billing.md` §4.1b.
- `apiAccess` (boolean, mặc định false) trên user role **Seller/SellerManager**: bật thì seller dùng được Partner API (trang API keys, tài liệu `/developers`, gọi API bằng key). Form: công tắc «Dùng API (Partner API)» chỉ ở form **sửa** user, hiện khi người sửa là Admin/SuperAdmin và role là Seller/SellerManager. BE `updateUserByAdmin` nhận field từ Admin/SuperAdmin, xóa cache `user:{id}`; `getUserById` và `getMe` select `apiAccess`. Chi tiết: `Architecture/Auth_System.md` mục «Quyền dùng API theo từng seller».
- BE `updateUserByAdmin` chỉ nhận 2 field này từ SuperAdmin; đổi scope xóa cache `user:{id}` để hiệu lực ngay. Trang Users của Admin bị scope chỉ hiện các seller được quản lý + chính mình.

## FE form — referrer picker

`UserFormModal` fetch danh sách user (`getUsers('?page=1&limit=500&order=desc')`) làm option cho Select `referrerId` (label `fullName — email`, `showSearch` + `allowClear`), lọc bỏ chính user đang sửa (so email). Create dùng `RepositoryRemote.auth.createUser`, update dùng `RepositoryRemote.users.updateUserByAdmin`.
