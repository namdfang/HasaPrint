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

- `PrivateRoute` (`apps/web/src/App.tsx`): chưa đăng nhập → `/login` (trừ `/about-us`); `/` → `/dashboard`. Các route khác **không** kiểm tra role — `permissionMap` (`constants/role.ts`) chỉ dùng để ẩn/hiện menu và nút.
- **Ngoại lệ — trang cấm phía seller (18/11/2026):** role `Seller` và `SellerManager` (`SELLER_SIDE_ROLES`) mở các path trong `SELLER_BLOCKED_PATHS` (kể cả gõ URL, có/không dấu `/` cuối) → chuyển `/error/404` (`replace`). Danh sách: `/orders/create`, `/orders/create-label-order`, `/orders/order-issues`, `/orders/order-issues/create`, `/orders/exported`, `/tracking`, `/trackings/import`, `/payments`, `/account/api-keys`, `/webhooks`, `/feedback`, `/employee`. Kiểm tra qua `isSellerBlockedPath(role, pathname)`.
- **Tài liệu API `/developers/*`** (layout công khai, ngoài `PrivateRoute`): bọc `SellerBlockedGuard` — Seller/SellerManager đã đăng nhập → 404 (`SELLER_BLOCKED_PREFIXES`); khách chưa đăng nhập vẫn xem được.
- Chỉ chặn ở giao diện: API của các tính năng này **không đổi** (seller vẫn gọi được endpoint nếu tự gửi request). Muốn chặn hẳn phải thêm role guard ở `@Auth()` phía API.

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

- **reCAPTCHA** verification code exists nhưng đang **commented out**.
- **Refresh token** logic exists nhưng đang **commented out** — hiện chỉ dùng access token.
- **Master password** cho phép login bất kỳ account nào — chỉ nên dùng trong emergency.
- **Password validation** pattern: 12-32 chars, uppercase + lowercase + digit + special char.
- **User inactive check** — inactive users bị block ở cả JWT validation (strategy) và login (service).

---

## 7. Auth Flow Diagrams

### Registration

```mermaid
sequenceDiagram
    participant U as User
    participant API as AuthController
    participant US as UserService

    U->>API: POST /auth/register {email, password, passwordConfirm}
    API->>API: Validate password === passwordConfirm
    API->>US: register(registerDto)
    US->>US: Hash password (bcrypt)
    US->>US: Assign default role (Seller)
    US->>US: Create user in MongoDB
    US-->>API: Created User
    API-->>U: {success: true, data: user}
```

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
