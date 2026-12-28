# Authentication & Authorization — HasaPrint

Tài liệu mô tả hệ thống xác thực (Authentication) và phân quyền (Authorization) của HasaPrint.

---

## 1. Tổng quan

```
┌──────────────────────────────────────────────────────────┐
│                   Auth Architecture                       │
│                                                           │
│  ┌─────────────┐  ┌────────────┐  ┌───────────────────┐  │
│  │  Passport   │  │   JWT      │  │   Redis           │  │
│  │  Strategies │  │  RS256     │  │   Token Store     │  │
│  │  jwt,public │  │  Signing   │  │   Session Mgmt    │  │
│  └──────┬──────┘  └─────┬──────┘  └────────┬──────────┘  │
│         │               │                   │             │
│         ▼               ▼                   ▼             │
│  ┌──────────────────────────────────────────────────────┐ │
│  │              @Auth() Decorator                        │ │
│  │  Composes: AuthGuard + RateLimiter + Permissions     │ │
│  │             + Roles + Swagger + Interceptor           │ │
│  └──────────────────────────────────────────────────────┘ │
│                          │                                │
│         ┌────────────────┼────────────────┐               │
│         ▼                ▼                ▼               │
│  ┌────────────┐  ┌─────────────┐  ┌──────────────┐      │
│  │ RolesGuard │  │ Permissions │  │ RateLimiter  │      │
│  │            │  │ Guard       │  │ Guard        │      │
│  └────────────┘  └─────────────┘  └──────────────┘      │
└──────────────────────────────────────────────────────────┘
```

---

## 2. Authentication (Xác thực)

### 2.1 JWT Configuration

| Setting | Giá trị | Mô tả |
|---------|---------|-------|
| **Algorithm** | RS256 (RSA) | Asymmetric signing — private key sign, public key verify |
| **Private Key** | `JWT_PRIVATE_KEY` (env) | PEM format RSA private key |
| **Public Key** | `JWT_PUBLIC_KEY` (env) | PEM format RSA public key |
| **Expiration** | `JWT_EXPIRATION_TIME` (env) | Default: 86400 seconds (24 giờ) |

### 2.2 JWT Payload

```typescript
{
  sessionId: string,   // Unique session ID (nanoid)
  userId: string,      // MongoDB _id of user
  type: 'ACCESS_TOKEN',
  role: RoleType,      // System role name (e.g., 'Admin', 'Seller')
}
```

### 2.3 Login Flow

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant API as AuthController
    participant AS as AuthService
    participant US as UserService
    participant R as Redis
    participant DB as MongoDB

    U->>API: POST /auth/login {email, password}
    API->>API: Generate sessionId (nanoid)
    API->>AS: validateUser(loginDto)
    AS->>US: findByIdOrUsernameOrEmail({email})
    US->>DB: Query user + populate role
    DB-->>US: UserDocument
    US-->>AS: User
    AS->>AS: validateHash(password, user.password)
    alt Master Password
        AS->>AS: Check against MASTER_PASSWORD env
    end
    alt Invalid password or Inactive user
        AS-->>API: throw UserNotFoundException
    end
    alt emailVerified === false (tự đăng ký, chưa nhập mã)
        AS-->>API: throw 403 "Email not verified" (web chuyển sang /register?verify=email)
    end
    AS-->>API: Validated User
    API->>AS: createAccessToken({userId, role, sessionId})
    AS->>AS: jwtService.signAsync(payload, {privateKey})
    AS->>R: SET token:{sessionId}:{userId} = accessToken (TTL: jwtExpirationTime)
    AS-->>API: {accessToken, expiresIn}
    API-->>U: {userId, accessToken, user}
```

### 2.4 Token Storage in Redis

Tokens được lưu trong Redis với key pattern:

```
token:{sessionId}:{userId}
```

Mục đích:
- **Session management** — Cho phép deactivate sessions riêng lẻ
- **Token invalidation** — Logout xóa token khỏi Redis
- **Multi-device support** — Mỗi login tạo sessionId mới

### 2.5 Passport Strategies

| Strategy | Class | Mục đích |
|----------|-------|---------|
| **jwt** | `JwtStrategy` | Strategy chính — extract token từ `Authorization: Bearer` header, verify signature, load user |
| **public** | `PublicStrategy` | Cho phép request không có token đi qua — user = `{ [Symbol.for('isPublic')]: true }` |

#### JwtStrategy.validate()

```
Extract token → Verify RS256 signature → Decode payload
    → Check type === ACCESS_TOKEN
    → UserService.getUserById(userId)
    → Check user.status !== Inactive
    → Return user (attached to request)
```

### 2.6 Logout Flow

```
User → GET /auth/logout (with Bearer token)
    → Decode token to get sessionId
    → Redis: DELETE token:{sessionId}:{userId}
    → DB: Mark action session as inactive
```

### 2.7 Session Deactivation

Admin/Seller có thể deactivate sessions khác:

```
GET /auth/deactivate-session/:userId/:sessionId
    → Redis: DELETE token:{sessionId}:{userId}
    → DB: Update actions {userId, sessionId} → active: false
```

---

## 3. Authorization (Phân quyền)

### 3.1 Mô hình phân quyền

Hệ thống sử dụng mô hình **Role-Based Access Control (RBAC)** với 3 lớp:

```
User
 ├── roleId → RoleEntity (System Role)
 │       └── permissionIds → [PermissionEntity...]
 │
 ├── customRoleId → CustomRoleEntity (Custom Role)
 │       └── permissionIds → [PermissionEntity...]
 │
 └── otherPermissionIds → [PermissionEntity...]
         (Extra permissions cho user cụ thể)
```

### 3.2 System Roles (RoleEntity)

Roles cố định, built-in:

| Role | Mô tả | Ví dụ quyền |
|------|-------|-------------|
| `SuperAdmin` | Toàn quyền — bypass MỌI check role (`RolesGuard` return true sớm; FE `validatePermission` cũng bypass). Duy nhất SuperAdmin được gán phạm vi quản trị cho Admin con. Tạo role + gán bằng script `apps/api/scripts/create-super-admin.js`. **Lưu ý code**: trong service KHÔNG so sánh cứng `role === RoleType.Admin` (SuperAdmin sẽ bị rơi vào nhánh seller/scope-theo-userId → "Some orders not found") — dùng `isAdminRole(user)`; đã sửa các chỗ: order `adminCancelOrders`, dropship/stock cancel (2 chỗ mỗi service), folder `updateFolder`, store `getStores`, pricing `resolve/resolve-modifiers`. | Tất cả |
| `Admin` | Quản trị. **Có thể bị giới hạn phạm vi** (xem 3.2b) | CRUD users, roles, settings |
| `Seller` | Người bán | Tạo đơn, quản lý store, wallet |
| `Manager` | Quản lý | View báo cáo, quản lý team |
| `SellerManager` | Quản lý seller | Quản lý nhóm seller |
| `ProductManager` | Quản lý SP | CRUD products, categories; nếu được SuperAdmin gán `managedProductIds` → chỉ thấy/sửa đúng các sản phẩm đó trong Catalog + chỉ thấy đơn chứa sản phẩm đó (§3.2b) |
| `SupportManager` | Quản lý support | Quản lý issues, team support |
| `Support` | Hỗ trợ | Xử lý issues, hỗ trợ seller |
| `Developer` | Dev | Truy cập kỹ thuật, cronjobs |
| `Shipment` | Vận chuyển | Quản lý tracking |
| `Provider` | Nhà cung cấp | Xem đơn liên quan |
| `Accountant` | Kế toán | Quản lý transactions |
| `Designer` | Thiết kế | Quản lý artworks |
| `Logistics` | Logistics | Ship out, manifest, tracking |
| `Fulfillment` | Fulfillment | Đóng gói, giao hàng |
| `Referrer` | Giới thiệu | Xem commission |

**Entity:** `RoleEntity` trong collection `roles`:

| Field | Type | Mô tả |
|-------|------|-------|
| `name` | `RoleType` (enum) | Tên role — unique |
| `description` | string | Mô tả |
| `permissionIds` | string[] | Danh sách permission IDs |
| `status` | Status | Active / Inactive |

### 3.2b Phạm vi quản trị của Admin con / Product Manager (Admin Scope)

Cho phép chia nhiều Admin/Product Manager, mỗi người chỉ quản lý một "vùng" seller × sản phẩm (Admin) hoặc chỉ sản phẩm (Product Manager):

- **Field trên `UserEntity`/`UserZod`**: `managedUserIds: string[]` (sellers được quản lý) + `managedProductIds: string[]` (products được quản lý). Cả 2 optional.
- **Admin — ngữ nghĩa GIAO (AND)**: đơn thuộc phạm vi khi `order.userId ∈ managedUserIds` **VÀ** đơn chứa ≥1 line item có `productId ∈ managedProductIds` (danh sách nào trống thì bỏ qua vế đó). Để trống cả 2 → Admin toàn quyền như cũ.
- **Product Manager — CHỈ theo sản phẩm**: role này không có khái niệm "seller quản lý" — `managedUserIds` (nếu bị set nhầm) bị bỏ qua hoàn toàn, chỉ `managedProductIds` có hiệu lực. Để trống `managedProductIds` → toàn quyền như Product Manager thường.
- Helper chung cho cả 2 role: `getAdminScope(user)` (trả `{userIds?, productIds?} | null`), `isProductInScope(scope, productId)` (dùng để chặn truy cập trực tiếp theo ID), `isSuperAdmin`, `isAdminRole` — trong `apps/api/src/utils/admin-scope.ts`.
- **Điểm áp filter DANH SÁCH** (`applyAdminScope` trong `order.service.ts` — gọi SAU khi filter build xong, GIAO với điều kiện sẵn có): `getOrders`, `getStatistics` (tab counts), `getStatisticDashboard`, `getStatisticsDepartment`, `getOrdersWithLabelInfo`. Export "By Time Selected" đi qua `getOrders` nên tự ăn scope. Dropship/Stock orders: chỉ áp vế seller (item không có `productId`, nên Product Manager không bị scope ở 2 nơi này). `getUsers` (trang Users chỉ hiện seller được quản lý + chính mình), `getIssues`, `getTransactions`: áp vế seller (chỉ Admin, Product Manager không có vế này). Catalog (`product.service.ts` `getProducts`) cũng lọc theo `managedProductIds` cho cả Admin và Product Manager (cache key riêng `managed:{userId}`).
- **Điểm chặn TRUY CẬP TRỰC TIẾP theo ID** (403, không chỉ ẩn khỏi danh sách): `OrderService.getOrderDetail` (đơn phải chứa ≥1 line item thuộc `managedProductIds` nếu có set), `ProductService.getProductDetail/updateProduct/hiddenProduct/deleteProduct` (sản phẩm phải nằm trong `managedProductIds` nếu có set). `hiddenProduct`/`deleteProduct` đã thêm tham số `user` để check.
- Role-exemption list (chỗ set `filterQuery.userId = user._id` để khoá 1 role về đúng đơn của chính họ) ở `order.service.ts` (`getStatistics`, `getOrders`, `getOrderDetail`) đã thêm `RoleType.ProductManager` vào danh sách loại trừ — nếu không, Product Manager sẽ bị khoá về `userId` riêng TRƯỚC khi `applyAdminScope`/check theo sản phẩm có cơ hội chạy, vô hiệu hoá scope theo sản phẩm.
- Controller: `GET /orders` và `GET /orders/:orderId` đã thêm `RoleType.ProductManager` vào `@Auth([...])` — trước đây role này không gọi được 2 endpoint này.
- **Gán scope**: chỉ SuperAdmin (check trong `updateUserByAdmin` — role khác gửi field này bị bỏ qua, không phân biệt target là Admin hay Product Manager). UI: `UserFormModal` hiện multi-select "Phạm vi quản lý — Sellers/Sản phẩm" khi người sửa là SuperAdmin và role đang chọn là Admin; chỉ hiện "Phạm vi quản lý — Sản phẩm" (không có Sellers) khi role đang chọn là Product Manager. Đổi scope tự xóa cache Redis `user:{id}` để hiệu lực ngay.
- `getUserById` ($project user cache) phải select `managedUserIds/managedProductIds` — thiếu là scope thành rỗng (toàn quyền).
- Trong vùng của mình, Admin con/Product Manager có full quyền thao tác; ngoài vùng không thấy dữ liệu (list) và bị 403 (truy cập trực tiếp).

### 3.3 Custom Roles (CustomRoleEntity)

Admin có thể tạo roles tùy chỉnh:

| Field | Type | Mô tả |
|-------|------|-------|
| `name` | string (unique) | Tên role tùy chỉnh |
| `description` | string | Mô tả |
| `permissionIds` | string[] | Danh sách permission IDs |
| `status` | Status | Active / Inactive |

Custom roles cho phép linh hoạt tạo vai trò mới mà không cần thay đổi code.

### 3.4 Permission System

**PermissionEntity** (collection `permissions`) định nghĩa các quyền granular:

```typescript
enum PermissionType {
  ViewProduct = 0,
  EditProduct = 1,
  CreateProduct = 2,
  ViewTracking = 3,
  CreateTracking = 4,
  EditTracking = 5,
}
```

User có permissions từ 3 nguồn:
1. **System Role** → `role.permissionIds`
2. **Custom Role** → `customRole.permissionIds`
3. **Other Permissions** → `user.otherPermissionIds`

### 3.5 User Entity (Auth-related fields)

| Field | Type | Mô tả |
|-------|------|-------|
| `email` | string (unique) | Email đăng nhập |
| `password` | string (hashed) | Bcrypt hash |
| `roleId` | string (ref: RoleEntity) | System role ID |
| `customRoleId` | string (ref: CustomRoleEntity) | Custom role ID (optional) |
| `otherPermissionIds` | string[] | Extra permission IDs |
| `status` | Status | Active / Inactive / Pending |
| `tier` | Tier | Standard / Silver / Gold / Diamond |
| `telegramConfig` | object | Telegram notification settings |
| `debtLimit` | number | Credit limit |
| `authProvider` | `password` \| `google` | Cách tài khoản tự đăng ký được tạo (không có = admin tạo / tài khoản cũ) |
| `googleId` | string (unique sparse) | `sub` của Google, gắn khi đăng nhập Google lần đầu |
| `emailVerified` | boolean | `false` = đăng ký email chưa nhập mã → chặn login. Không có = tài khoản cũ, coi như hợp lệ |
| `welcomeDiscountRemaining` | number | Số đơn còn được giảm giá chào mừng (xem `Billing.md`) |
| `welcomeDiscountEnabled` | boolean (mặc định false) | Admin bật thì mới được giảm; tắt → giá thường |
| `departmentId` | string (optional) | Tài khoản tự đăng ký **không có phòng ban** |

**Virtual populates:**
- `role` → populate `RoleEntity` from `roleId`
- `customRole` → populate `CustomRoleEntity` from `customRoleId`

---

## 4. `@Auth()` Decorator

Central decorator kết hợp tất cả guards và metadata:

### Definition

```typescript
// apps/api/src/decorators/http.decorator.ts
function Auth(
  roles: RoleType[] = [],
  permission: PermissionType[] = [],
  options?: { public: boolean }
): MethodDecorator
```

### Composition

`@Auth()` apply các decorators sau theo thứ tự:

```
@Auth([RoleType.Admin], [PermissionType.EditProduct])
    │
    ├── SetMetadata('roles', [RoleType.Admin])
    ├── SetMetadata('permission', [PermissionType.EditProduct])
    ├── UseGuards(
    │       AuthGuard({public: false}),  ← JWT verification
    │       RateLimiterGuard,            ← Rate limiting
    │       PermissionsGuard,            ← Check permission metadata
    │       RolesGuard                   ← Check role metadata
    │   )
    ├── ApiBearerAuth()                  ← Swagger: require Bearer token
    ├── UseInterceptors(AuthUserInterceptor)  ← Attach user to request
    └── PublicRoute(false)               ← Mark as non-public
```

### Guard Execution Order

```
Request
 │
 ▼
AuthGuard (Passport JWT)
 │ → Verify JWT token
 │ → Load user from DB
 │ → Attach user to request
 ▼
RateLimiterGuard
 │ → Check rate limit (Redis-based)
 ▼
PermissionsGuard
 │ → Read 'permission' metadata
 │ → Check user has required permissions
 ▼
RolesGuard
 │ → Read 'roles' metadata
 │ → Check user.role.name is in allowed roles
 │ → Empty roles array = any authenticated user
 ▼
Controller Method
```

### Usage Patterns

```typescript
// Any authenticated user
@Auth()

// Specific roles only
@Auth([RoleType.Admin, RoleType.Seller])

// Roles + specific permission
@Auth([RoleType.Admin, RoleType.Logistics], [PermissionType.CreateTracking])

// Public endpoint (no auth required, but user is populated if token exists)
@Auth([], [], { public: true })
```

---

## 4b. Impersonation — SuperAdmin mạo danh user (09/2026)

`POST /auth/impersonate` (`@Auth([SuperAdmin])`, body `{userId}`) — SuperAdmin vào tài khoản BẤT KỲ user nào (kể cả Admin/SuperAdmin khác, đã chốt không giới hạn) với **full quyền như user tự đăng nhập**:

- BE cấp **access token thật** của user đích (cùng `createAccessToken` như login, `sessionId` mới → không đụng phiên gốc; chặn user Inactive; xoá cache `user:info:<id>`). Response cùng shape `LoginResDto`. Mọi lượt mạo danh **ghi log audit** (winston: adminId/adminEmail → targetId/targetEmail).
- FE (`components/shell/ImpersonatePopover.tsx`): nút icon `UserRoundCog` trên TopNav (chỉ hiện với SuperAdmin, ẩn khi đang mạo danh) → popover tìm user theo **tên / email / userId** (GET /users search, debounce 400ms, tự loại chính mình) → bấm user → xác nhận → swap token: phiên SuperAdmin gốc (`{token, tokenExpiredAt, fullName}`) lưu vào `authStore.impersonator` (persist localStorage), token mới + profile mới ghi đè → `window.location.href = '/'` reload toàn app để mọi store nạp lại theo user mới.
- **Banner vàng** (`ImpersonationBanner`, sticky dưới TopNav) hiện suốt phiên mạo danh: "Đang mạo danh: X (email) — Thoát về <tên SuperAdmin>". Thoát = khôi phục token gốc từ `impersonator` + reload (không cần login lại); token gốc hết hạn → `clearToken()` về login. `clearToken` (logout thường) cũng xoá `impersonator`.

---

## 4c. Chặn route ở web (Frontend)

- `PrivateRoute` (`apps/web/src/App.tsx`): chưa đăng nhập → `/login` (trừ `/about-us`, `/catalog`, `/product/*` — API tương ứng mở public, xem `Catalogs.md`); `/` → `/dashboard`. Các route khác **không** kiểm tra role — `permissionMap` (`constants/role.ts`) chỉ dùng để ẩn/hiện menu và nút.
- **Ngoại lệ — trang cấm phía seller (18/11/2026):** role `Seller` và `SellerManager` (`SELLER_SIDE_ROLES`) mở các path trong `SELLER_BLOCKED_PATHS` (kể cả gõ URL, có/không dấu `/` cuối) → chuyển `/error/404` (`replace`). Danh sách: `/orders/create`, `/orders/create-label-order`, `/orders/order-issues`, `/orders/order-issues/create`, `/orders/exported`, `/tracking`, `/trackings/import`, `/payments`, `/account/api-keys`, `/webhooks`, `/feedback`, `/employee`. Kiểm tra qua `isSellerBlockedPath(profile, pathname)`.
- **Tài liệu API `/developers/*`** (layout công khai, ngoài `PrivateRoute`): bọc `SellerBlockedGuard` — Seller/SellerManager đã đăng nhập → 404 (`SELLER_BLOCKED_PREFIXES`); khách chưa đăng nhập vẫn xem được.
- **Quyền dùng API theo từng seller (12/2026):** user có cờ `apiAccess` (Admin/SuperAdmin bật ở form sửa user, chỉ hiện khi role là Seller/SellerManager). Helper `canUseApi(user)` (`packages/shared/constants/api-key.ts`): Seller/SellerManager cần `apiAccess === true`, role nội bộ luôn được. Seller được bật thì `isSellerBlockedPath` bỏ chặn `/account/api-keys` và `/developers/*`, TopNav hiện nút chìa khoá «API keys», trang Account có mục «API» (Manage API keys / API documentation). Chặn cả ở API: `POST /api-keys` trả 403 «API access is not enabled for this account» khi `!canUseApi`; `HmacAuthGuard` kiểm chủ key (`UserService.getUserById`, cache `user:{id}` bị xóa khi admin đổi quyền) → 403 `API_ACCESS_DISABLED`, nên tắt quyền là key cũ bị từ chối ngay.
- Các trang còn lại chỉ chặn ở giao diện: API của các tính năng này **không đổi** (seller vẫn gọi được endpoint nếu tự gửi request). Muốn chặn hẳn phải thêm role guard ở `@Auth()` phía API.

## 5. Rate Limiting

- **Service:** `RateLimiterService` (trong `SharedModule`)
- **Guard:** `RateLimiterGuard` (applied via `@Auth()`)
- **Backend:** Redis-based
- **Config:** `RATE_LIMITER_*` env variables

---

## 6. Security Considerations

### Implemented

| Feature | Implementation |
|---------|---------------|
| Password hashing | Bcrypt (via `core/utils`) |
| JWT asymmetric signing | RS256 (RSA key pair) |
| Token storage | Redis with TTL |
| Session management | Per-device sessions via sessionId |
| Rate limiting | Redis-based per-user/IP |
| Role-based access | Multi-layer RBAC |
| Input validation | Zod DTOs on all endpoints |
| Master password | Emergency access (env-configured) |

### Notes

- `RateLimiterGuard`: request không có token (route public, khách chưa đăng nhập) được cho qua — chỉ còn giới hạn theo IP của `FastifyThrottlerGuard` toàn cục (100 / 60s), tránh dồn mọi khách vào chung 1 bucket.
- **reCAPTCHA** ở login vẫn commented out; form đăng ký dùng **Cloudflare Turnstile** (mục 7).
- **Refresh token** logic exists nhưng đang **commented out** — hiện chỉ dùng access token.
- **Master password** cho phép login bất kỳ account nào — chỉ nên dùng trong emergency.
- **Password validation** pattern: 12-32 chars, uppercase + lowercase + digit + special char.
- **User inactive check** — inactive users bị block ở cả JWT validation (strategy) và login (service).

---

## 7. Auth Flow Diagrams

### Registration (tự đăng ký — trang `/register`)

Endpoint public (không `@Auth`, chỉ `@Throttle` theo IP), code ở `auth.controller.ts` / `auth.service.ts` / `UserService.register*`:

| Endpoint | Throttle | Việc làm |
|---|---|---|
| `POST /auth/register` `{fullName, email, password, passwordConfirm, refCode?, turnstileToken?}` | 10 / 15 phút | Kiểm Turnstile → tạo user → gửi mã 6 số. Trả `{email, needVerify: true}` |
| `POST /auth/verify-email` `{email, code}` | 20 / 15 phút | Đúng mã → `emailVerified = true` → trả token như login |
| `POST /auth/resend-verify-code` `{email, turnstileToken?}` | 5 / 15 phút | Gửi lại mã nếu email đang chờ xác thực (không tiết lộ email có tồn tại) |
| `POST /auth/google` `{credential, refCode?}` | 30 / 15 phút | Xác minh ID token Google (`google-auth-library`, audience = `GOOGLE_CLIENT_ID`) → login / tạo tài khoản |

- **Tài khoản tạo ra:** role **Seller**, **không phòng ban**, `status` Active, store mặc định `<tên> Default`, `welcomeDiscountRemaining = WELCOME_DISCOUNT_ORDERS` (10), `refCode` hợp lệ → `referrerId` (sai mã → 400 "Invalid referral code").
- **Email + mật khẩu:** `emailVerified = false` cho tới khi nhập mã. Đăng ký lại email chưa xác thực → cập nhật tên/mật khẩu và gửi mã mới; email đã xác thực → 400 "Email already registered".
- **Mã xác thực:** 6 số, lưu Redis dạng SHA-256 `auth:verify:<email>` (TTL 10 phút), đếm sai `auth:verify-attempts:<email>` (quá 5 lần → phải gửi mã mới), chống spam gửi `auth:verify-cooldown:<email>` (60 giây). Mail gửi thẳng qua `MailService.processSendEmail` (SMTP). Môi trường không phải production mà gửi lỗi → mã được ghi vào log `[DEV] ... verify code for <email>: <code>`; production gửi lỗi → 503 và xoá cooldown để gửi lại ngay.
- **Google:** email chưa có tài khoản → tạo mới (`authProvider = google`, `emailVerified = true`, mật khẩu ngẫu nhiên — muốn login bằng mật khẩu thì đổi mật khẩu sau). Email đã có → gắn `googleId` và đánh dấu `emailVerified = true`. Mỗi lần login Google lưu claim `picture` vào `googleAvatarUrl` (trả qua `GET /auth/me`) để header hiện ảnh Google khi user chưa tự upload avatar. Thiếu `GOOGLE_CLIENT_ID` → 400 "Google sign-in is not configured".
- **Turnstile:** `TURNSTILE_SECRET_KEY` trống → bỏ qua kiểm tra (dev). Web: `VITE_TURNSTILE_SITE_KEY` trống → không hiện widget; `VITE_GOOGLE_CLIENT_ID` trống → không hiện nút Google.
- **Web:** `pages/register` (form → bước nhập mã, banner ưu đãi chào mừng, `?ref=` điền sẵn mã giới thiệu, `?verify=<email>` mở thẳng bước nhập mã), `pages/login` (nút Google, link "Create an account"), component `components/auth/{AuthSplitLayout,GoogleSignInButton,TurnstileWidget,authUi}` (`AuthSplitLayout` = khung chia đôi + `AuthInput`; script Google nạp với `?hl=en` + `locale: 'en'` để nút luôn tiếng Anh), hook `hooks/useCompleteLogin` (lưu token + profile rồi vào app). Trang login/register không có TopNav (bố cục xem `Design_System.md`).

### Get Current User

```mermaid
sequenceDiagram
    participant U as User
    participant G as AuthGuard
    participant API as AuthController
    participant US as UserService

    U->>G: GET /auth/me (Bearer token)
    G->>G: Verify JWT → Load user
    G-->>API: request.user = UserDocument
    API->>US: getMe(userId, user)
    US-->>API: Full user with populated relations
    API-->>U: {success: true, data: user}
```

---

## Tài liệu liên quan

- [Glossary](../Foundation/Glossary.md) — Danh sách Roles, Tiers, Permissions
- [C4 Model](./C4_Model.md) — Architecture overview
- [Infrastructure](./Infrastructure.md) — Redis, JWT env variables
