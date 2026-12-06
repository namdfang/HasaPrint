# User Management

Trang quản lý user: `apps/web/src/pages/users/index.tsx` (route `PATHS.USERS`, "User Manager").

## Thành phần

- **`pages/users/index.tsx`**: khung trang — SectionTitle + nút **Create user** / **Export** (xlsx qua `users/export`), `FilterForm` (search), `UsersTable`, và `UserFormModal` (create). Fetch qua `RepositoryRemote.users.getUsers(query)`; phân trang bằng query param `page/limit/search`.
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
| `welcomeDiscountRemaining` | Số đơn còn được giảm $1 (bắt đầu 20) |

- Bảng User Manager (`components/users/UsersTable.tsx`) có cột **Sign-up**: tag `Google` (xanh), `Email` (xanh lá) hoặc `Email · unverified` (vàng, chưa nhập mã), `Admin created` (không có `authProvider`); dòng phụ "Google linked" khi tài khoản email đã gắn Google, và "Welcome offer: N/20 left" cho tài khoản tự đăng ký.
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
- BE `updateUserByAdmin` chỉ nhận 2 field này từ SuperAdmin; đổi scope xóa cache `user:{id}` để hiệu lực ngay. Trang Users của Admin bị scope chỉ hiện các seller được quản lý + chính mình.

## FE form — referrer picker

`UserFormModal` fetch danh sách user (`getUsers('?page=1&limit=500&order=desc')`) làm option cho Select `referrerId` (label `fullName — email`, `showSearch` + `allowClear`), lọc bỏ chính user đang sửa (so email). Create dùng `RepositoryRemote.auth.createUser`, update dùng `RepositoryRemote.users.updateUserByAdmin`.
