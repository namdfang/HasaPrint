> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Partner / Public API — Plan (FINAL — Confirmed Decisions)

> **Status:** ✅ Confirmed — ready for implementation
> **Implementation tracking:** xem `partner-api-implementation.md`
> **Owner:** Backend + Frontend
> **Effort estimate:** ~3 tuần full-stack (3 phases)
> **Mức độ rủi ro:** **CAO** — exposes orders/products + tiêu balance user. Yêu cầu security review trước go-live.

---

## 1. Mục tiêu

Cung cấp REST API cho **developer của user** (mỗi user có thể tự generate key để tích hợp hệ thống của họ với PrintVerse) để:

- **GET** product variants
- **GET / POST / PATCH / DELETE** orders
- **Import** đơn từ Excel + **Download** template

API đáp ứng:
1. Bảo mật cao — HMAC signature, audit log, key rotation, rate limit
2. 2 môi trường tách biệt: `test` (sandbox) và `live`
3. Documentation portal công khai (không cần login)
4. Không ảnh hưởng web hiện tại
5. **Tuyệt đối KHÔNG leak thông tin wallet** (balance, debit) qua API

---

## 2. Confirmed Decisions

| # | Quyết định | Đã chốt |
|---|---|---|
| 1 | Host | **Cùng app**, prefix `/api/v1/partner/*` |
| 2 | Authentication | **HMAC signature** (không dùng static credentials) |
| 3 | Key ownership | **Mỗi user** tự generate key cho chính account của họ |
| 4 | Wallet/Balance | **Chung wallet với user** (không tách riêng). **KHÔNG bao giờ trả thông tin wallet/balance/debit qua API** |
| 5 | Environment isolation | Cùng DB, mỗi user có 2 key set (test + live), order có flag `partnerEnv` |
| 6 | Webhook | Phase 2 |
| 7 | Docs UI | **Custom React + Scalar embed**, match theme project, layout giống FlashShip docs (3-column dark theme) |
| 8 | Docs URL | `/developers` (public, no auth) |
| 9 | Code example languages | **cURL + Node + Python + PHP** |
| 10 | Order code | **Random** (không sequential) |

---

## 3. Architecture

### 3.1 Endpoint structure

```
Base URL (chung cho cả test + live):
  https://api.printverse.space/api/v1/partner/*

Phân biệt env qua API key prefix:
  - Test key  → orders tạo có partnerEnv='test', không trigger side effects
  - Live key  → orders tạo có partnerEnv='live', đi vào luồng production
```

### 3.2 Module placement

```
apps/api/src/modules/
├── partner-api/              ← NEW: External-facing endpoints
│   ├── partner-api.module.ts
│   ├── controllers/
│   │   ├── partner-products.controller.ts
│   │   ├── partner-orders.controller.ts
│   │   ├── partner-import.controller.ts
│   │   └── partner-auth.controller.ts (chỉ ping endpoint)
│   ├── services/
│   │   └── partner-api.service.ts
│   ├── guards/
│   │   ├── hmac-auth.guard.ts
│   │   ├── api-rate-limit.guard.ts
│   │   └── api-permission.guard.ts
│   ├── interceptors/
│   │   └── api-audit-log.interceptor.ts
│   ├── decorators/
│   │   ├── api-user.decorator.ts        → @ApiUser() inject user từ key
│   │   └── require-scope.decorator.ts   → @RequireScope('orders.write')
│   └── helpers/
│       ├── hmac.helper.ts
│       └── sanitize-response.helper.ts  → strip wallet/balance fields
│
└── api-key/                  ← NEW: Internal key management
    ├── api-key.module.ts
    ├── api-key.controller.ts            → /v1/api-keys/* (user thường gọi)
    ├── api-key.service.ts
    ├── api-key.repository.ts
    ├── api-key.entity.ts
    ├── api-audit-log.entity.ts
    └── api-audit-log.repository.ts
```

### 3.3 Frontend structure

```
apps/web/src/
├── pages/
│   ├── developers/                     ← Public docs (no auth)
│   │   ├── index.tsx                   → Landing
│   │   ├── DevelopersLayout.tsx        → 3-column dark layout
│   │   ├── sections/
│   │   │   ├── Introduction.tsx
│   │   │   ├── Authentication.tsx
│   │   │   ├── Environments.tsx
│   │   │   ├── RateLimit.tsx
│   │   │   ├── Errors.tsx
│   │   │   └── Webhook.tsx (placeholder)
│   │   └── endpoints/
│   │       ├── EndpointTemplate.tsx
│   │       ├── ListVariants.tsx
│   │       ├── ListOrders.tsx
│   │       ├── GetOrderDetail.tsx
│   │       ├── CreateOrder.tsx
│   │       ├── UpdateOrder.tsx
│   │       ├── CancelOrder.tsx
│   │       ├── DeleteOrder.tsx
│   │       ├── ImportOrders.tsx
│   │       └── DownloadTemplate.tsx
│   └── account/
│       └── api-keys/                   ← User-facing key management
│           ├── index.tsx               → List & manage keys
│           └── CreateKeyModal.tsx
│
├── components/
│   └── developers/
│       ├── DocsSidebar.tsx             → Left nav with endpoint list
│       ├── EndpointHeader.tsx          → Method badge + path + lock icon
│       ├── ParamTable.tsx              → Request params table
│       ├── ResponseTable.tsx           → Response fields table
│       ├── CodeTabs.tsx                → cURL/Node/Python/PHP tabs
│       ├── ExamplePanel.tsx            → Right column container
│       └── HmacSignatureHelper.tsx     → Interactive HMAC builder
│
└── services/
    └── apiKey.ts                       → Calls to /v1/api-keys/*
```

---

## 4. Authentication — HMAC Detail

### 4.1 Key format

```
Public key:    pk_test_<24 random chars>     pk_live_<24 random chars>
Secret key:    sk_test_<48 random chars>     sk_live_<48 random chars>
```

- Public key: index unique trong DB (lookup nhanh).
- Secret key: **bcrypt hash** (cost 12) tại DB; plain chỉ hiện 1 lần khi tạo.

### 4.2 Headers required cho mỗi request

```
X-Partner-Key:   pk_live_abc123...           (public key — identifier)
X-Timestamp:     1716537600                   (Unix seconds)
X-Nonce:         <uuid v4 hoặc random hex>    (single-use)
X-Signature:     <hex of HMAC-SHA256>
Content-Type:    application/json
```

### 4.3 Signature formula

```
canonical_string = METHOD + "\n" +
                   PATH + "\n" +              (vd: "/api/v1/partner/orders")
                   QUERY_STRING + "\n" +      (raw, no leading "?"; sorted alphabetically)
                   SHA256(BODY).hex + "\n" +  (rỗng nếu GET → SHA256 of empty string)
                   TIMESTAMP + "\n" +
                   NONCE

signature = HMAC-SHA256(secret_key, canonical_string).hex_lowercase
```

### 4.4 Server validation flow

```
1. Parse X-Partner-Key → query apiKeys collection
   - If not found / revoked → 401 INVALID_KEY
   - If env mismatch (key=test nhưng route đòi live) → 403

2. Check X-Timestamp:
   - abs(now - X-Timestamp) > 300s → 401 TIMESTAMP_OUT_OF_RANGE
   (5-minute window — chuẩn AWS)

3. Check X-Nonce:
   - Look up in Redis with key `api-nonce:{publicKey}:{nonce}` 
   - If exists → 401 NONCE_REPLAY
   - Set with TTL 600s (gấp đôi window timestamp để chắc)

4. Compute server-side signature:
   - Reconstruct canonical_string từ request
   - HMAC-SHA256 với secret (cần unhash — KHÔNG ĐƯỢC)
   
   → Vấn đề: bcrypt one-way. Giải pháp:
   
   OPTION A (recommended): KHÔNG bcrypt secret, dùng AES-256-GCM
   encrypted với master key trong env. Server decrypt lookup được.
   
   OPTION B: HMAC keyed-by-secret-hash — nhưng partner client cũng
   phải hash trước khi sign → phức tạp UX.
   
   → Chọn OPTION A: AES-256-GCM encryption, master key trong env var.

5. constantTimeCompare(serverSig, clientSig)
   - Mismatch → 401 INVALID_SIGNATURE
   
6. ✅ Pass — inject userId, env, scopes vào request context
7. Update apiKey.lastUsedAt, lastUsedIp
8. Audit log
```

### 4.5 Code example — cURL with HMAC

```bash
#!/bin/bash
SECRET="sk_live_..."
KEY="pk_live_..."
METHOD="POST"
PATH="/api/v1/partner/orders"
BODY='{"externalRef":"REF-001","lineItems":[...]}'
TIMESTAMP=$(date +%s)
NONCE=$(uuidgen)

BODY_HASH=$(echo -n "$BODY" | openssl dgst -sha256 -hex | awk '{print $2}')
CANONICAL="${METHOD}\n${PATH}\n\n${BODY_HASH}\n${TIMESTAMP}\n${NONCE}"
SIGNATURE=$(printf "%b" "$CANONICAL" | openssl dgst -sha256 -hmac "$SECRET" -hex | awk '{print $2}')

curl -X POST "https://api.printverse.space${PATH}" \
  -H "X-Partner-Key: ${KEY}" \
  -H "X-Timestamp: ${TIMESTAMP}" \
  -H "X-Nonce: ${NONCE}" \
  -H "X-Signature: ${SIGNATURE}" \
  -H "Content-Type: application/json" \
  -d "${BODY}"
```

### 4.6 Why HMAC over static credentials?

- ✅ Secret **không gửi qua wire** mỗi request → không lo log capture
- ✅ Replay-safe (timestamp + nonce)
- ✅ Integrity-protected (body bị tamper → signature fail)
- ❗ Phức tạp hơn cho partner → cung cấp SDK + helper trong docs

---

## 5. Wallet/Balance Protection (CRITICAL)

User explicitly yêu cầu: **KHÔNG được hiển thị/trả về bất cứ thông tin wallet/balance/debit nào** qua partner API.

### 5.1 Output sanitization

Service layer có wrapper `sanitizeForPartner(obj)` strip mọi field:
- `balance`, `debit`, `credit`
- `walletBalance`, `availableBalance`
- `paymentMethod`, `paymentInfo`
- `bankAccount`, `cardInfo`
- `topUpHistory`

Apply ở **mọi response** trước khi serialize. Test này phải bao phủ 100% endpoints.

### 5.2 Error messages

Khi tạo order mà balance không đủ:
- ❌ KHÔNG: `"Insufficient balance: $5.00 needed, $2.50 available"`
- ✅ ĐÚNG: `"Order created with PAYMENT_PENDING status. Please complete payment via web admin."`
- Status: `200 OK` (giống FlashShip — order vẫn tạo, payment pending)
- Response code custom: `"PAYMENT_PENDING"` (tham khảo FlashShip `FLS_406`)

### 5.3 Endpoints CẤM expose

Không có endpoint nào trong `/api/v1/partner/*` được:
- `/wallet/*`
- `/balance`
- `/payments`
- `/topups`
- `/transactions` (kể cả của họ)

User nếu muốn xem chi tiêu phải vào **web admin**, không qua API.

### 5.4 Order detail response

Cho phép trả:
- `orderCode`, `externalRef`, `status`, `isPaid`, `total`, `createdAt`, etc.
- `paymentStatus`: enum `paid | pending | failed` (KHÔNG kèm amount missing)

KHÔNG cho phép trả:
- `userBalance`, `transactionId`, `walletDeducted`, etc.

---

## 6. Schema

### 6.1 `apiKeys` collection (NEW)

```ts
@DatabaseEntity({ collection: 'apiKeys' })
class ApiKeyEntity {
  userId: string;                         // ref UserEntity (owner)
  publicKey: string;                      // pk_live_xxx — index unique
  encryptedSecret: string;                // AES-256-GCM(secretKey, masterKey)
  iv: string;                             // GCM IV (lưu để decrypt)
  authTag: string;                        // GCM auth tag
  secretLast4: string;                    // "...abcd" để hiển thị
  env: 'test' | 'live';
  name: string;                           // User-defined: "My ERP integration"
  scopes: ApiScope[];                     // ['products.read', 'orders.write', ...]
  ipWhitelist?: string[];                 // Optional
  status: 'active' | 'revoked';
  lastUsedAt?: Date;
  lastUsedIp?: string;
  revokedAt?: Date;
  expiresAt?: Date;                       // Optional, key tự hết hạn
  createdAt: Date;
  updatedAt: Date;
}
```

Indexes:
- `{ publicKey: 1 }` unique
- `{ userId: 1, status: 1 }`

### 6.2 `apiAuditLogs` collection (NEW)

```ts
@DatabaseEntity({ collection: 'apiAuditLogs' })
class ApiAuditLogEntity {
  userId: string;
  apiKeyId: string;
  env: 'test' | 'live';
  method: string;
  path: string;
  statusCode: number;
  ip: string;
  userAgent?: string;
  durationMs: number;
  errorCode?: string;
  errorMessage?: string;
  resourceId?: string;                    // orderCode nếu liên quan
  requestBodySize: number;                // bytes
  createdAt: Date;                        // TTL index 90 ngày
}
```

Indexes:
- `{ userId: 1, createdAt: -1 }`
- `{ apiKeyId: 1, createdAt: -1 }`
- TTL: `createdAt` expires after 90 days

### 6.3 Modifications to existing collections

#### `orders`
Thêm:
- `apiKeyId?: string` (ref ApiKey)
- `partnerEnv?: 'test' | 'live'`
- `partnerExternalRef?: string` (partner-supplied unique ID)

#### `lineItems`
Thêm:
- `partnerEnv?: 'test' | 'live'` (denormalize)

#### Indexes mới
- `orders`: `{ userId: 1, partnerEnv: 1, createdAt: -1 }`
- `orders`: `{ partnerExternalRef: 1, userId: 1 }` unique sparse (prevent duplicate per user)

---

## 7. Endpoint List (Final)

Prefix: `/api/v1/partner`

### 7.1 Auth & Health
| Method | Path | Scope | Mô tả |
|---|---|---|---|
| GET | `/auth/ping` | (any) | Verify key. Return `{ name, env, scopes, userEmail }` (no balance) |

### 7.2 Products
| Method | Path | Scope | Mô tả |
|---|---|---|---|
| GET | `/products` | `products.read` | List products (paginated, filterable) |
| GET | `/products/{productCode}` | `products.read` | Product detail |
| GET | `/product-variants` | `products.read` | **List Product Variants** (catalog browse) |
| GET | `/product-variants/{variantCode}` | `products.read` | Variant detail with pricing |

### 7.3 Orders
| Method | Path | Scope | Mô tả |
|---|---|---|---|
| GET | `/orders` | `orders.read` | **List Orders** — paginated, filter status/from/to |
| GET | `/orders/{orderCode}` | `orders.read` | **Get Order Detail** |
| GET | `/orders/by-external-ref/{ref}` | `orders.read` | Get by partner's external ref |
| POST | `/orders` | `orders.write` | **Create New Order** |
| PATCH | `/orders/{orderCode}` | `orders.write` | **Update Existing Order** (chỉ khi status=Pending; update shipping address, note) |
| POST | `/orders/{orderCode}/cancel` | `orders.cancel` | **Cancel Order** |
| DELETE | `/orders/{orderCode}` | `orders.delete` | **Delete Order** (chỉ Pending + chưa paid) |

### 7.4 Import
| Method | Path | Scope | Mô tả |
|---|---|---|---|
| POST | `/orders/import` | `orders.write` | **Import Orders from Excel** (async, queue) |
| GET | `/orders/import/{importId}` | `orders.read` | Get import status |
| GET | `/orders/import/template` | (any) | **Download Import Template** (xlsx) |

### 7.5 Scopes catalog

```ts
enum ApiScope {
  ProductsRead = 'products.read',
  OrdersRead = 'orders.read',
  OrdersWrite = 'orders.write',
  OrdersCancel = 'orders.cancel',
  OrdersDelete = 'orders.delete',
}
```

User tạo key có thể chọn subset (như Github fine-grained tokens).

---

## 8. Rate Limiting

Per-key sliding window (Redis-backed):

| Limit | Default | Override |
|---|---|---|
| Per minute | **60 req/min** | Admin có thể bump per-key (vd: 600/min cho partner lớn) |
| Per day | **10,000 req/day** | Same |
| Burst (10s) | 100 req/10s → temp ban 5 min | Static |

Headers response:
```
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
X-RateLimit-Reset: 1716537660
```

429 response body:
```json
{ "success": false, "error": { "code": "RATE_LIMITED", "message": "Too many requests" } }
```

---

## 9. Documentation Portal Design

### 9.1 Layout (giống FlashShip — 3-column)

```
+--------------------+------------------------+------------------------+
| LEFT SIDEBAR       | MAIN CONTENT           | RIGHT EXAMPLES         |
| (Endpoint list)    | (Endpoint description) | (Code + Response)      |
|                    |                        |                        |
| Introduction       | GET get Variant list   | Example Request        |
| Authentication     |                        | [Variant list ▾]       |
|   POST Login       | {{base_url}}/orders/   |                        |
| Orders             |     list-variant-sku   | ┌─ curl ─────────────┐ |
|   GET get Variant  |                        | │ curl --location... │ |
|        list        | Use this API to        | └────────────────────┘ |
|   POST Create...   | retrieve list of...    |                        |
|   POST Cancel      |                        | Example Response       |
|   GET Detail by    | AUTHORIZATION HMAC     | Body | Headers (18)   |
|        order_code  | Headers: X-Partner-Key,| 200 OK                 |
|   ...              |   X-Timestamp, ...     |                        |
| Webhook            |                        | ┌─ json ──────────────┐|
|                    | Body Parameters        | │ {                   │|
|                    | ...                    | │  "code": "PRT_200", │|
|                    |                        | │  "data": [...]      │|
|                    |                        | │ }                   │|
|                    |                        | └─────────────────────┘|
+--------------------+------------------------+------------------------+
```

### 9.2 Color scheme

Dark mode default (giống FlashShip), nhưng dùng **primary indigo `#6366F1`** của project thay vì cam:

| Element | Color |
|---|---|
| Background main | `#0f172a` (slate-900) |
| Sidebar | `#1e293b` (slate-800) |
| Code block | `#020617` (slate-950) |
| Primary accent (link, badge active) | `#6366F1` (indigo-500) |
| GET badge | `#3b82f6` (blue) |
| POST badge | `#10b981` (green) |
| PATCH badge | `#8b5cf6` (purple) |
| DELETE badge | `#ef4444` (red) |
| Body text | `#e2e8f0` (slate-200) |
| Muted text | `#94a3b8` (slate-400) |
| Border | `#334155` (slate-700) |

Theme này độc lập với app theme (force dark cho `/developers`). Layout này KHÔNG dùng `MainLayout` chung — tạo `DevelopersLayout` riêng.

### 9.3 Sections (matching FlashShip structure)

**Sidebar groups:**

```
INTRODUCTION
  └─ Overview
  └─ Base URLs (test + live)
  └─ Change logs

AUTHENTICATION
  └─ HMAC Signature
  └─ Generating Keys (link to account)
  └─ Test vs Live keys

PRODUCTS
  └─ GET List Product Variants
  └─ GET Get Variant Detail

ORDERS
  └─ GET List Orders
  └─ GET Get Order Detail
  └─ POST Create Order
  └─ PATCH Update Order
  └─ POST Cancel Order
  └─ DELETE Delete Order
  └─ POST Import from Excel
  └─ GET Download Template

ERRORS
  └─ Status Codes
  └─ Error Code Catalog

RATE LIMITS

WEBHOOKS (Phase 2 — show "Coming soon")
```

### 9.4 Endpoint page structure

Mỗi endpoint page chung component `EndpointTemplate`:

```tsx
<EndpointTemplate
  method="POST"
  path="/api/v1/partner/orders"
  title="Create New Order"
  description="..."
  authRequired
  requestParams={{...}}
  bodySchema={{...}}
  responseSchema={{...}}
  examples={{
    curl: '...',
    nodejs: '...',
    python: '...',
    php: '...'
  }}
  responseExamples={{
    success: { code: 200, body: {...} },
    errors: [{ code: 400, body: {...} }, ...]
  }}
/>
```

### 9.5 Right column — code examples

Tab bar: `cURL | Node.js | Python | PHP`

Mỗi tab show:
- Request example với HMAC builder filled in (placeholder values)
- Copy button
- "View More" (expand collapsed)

Bên dưới: **Example Response** với tabs `Body | Headers`, status code badge `200 OK`.

### 9.6 OpenAPI / Scalar integration

Thêm route phụ `/developers/api-reference`:
- Generated từ `@nestjs/swagger` decorators (đã có)
- Render qua `@scalar/api-reference-react`
- Override theme variables để match indigo + dark

Mục đích: dev nào quen Postman/Swagger thì xem ở đây; ai thích custom UX thì xem main pages.

---

## 10. Frontend — User-facing API Key Management

Trong page Account (`/account`), thêm tab "API Keys" hoặc trang riêng `/account/api-keys`.

### 10.1 Layout

```
┌─────────────────────────────────────────────────┐
│ Your API Keys                                   │
│ [+ Create new key]                              │
├─────────────────────────────────────────────────┤
│ Name        | Env  | Public Key  | Last used   │
│ My ERP      | live | pk_live...4 | 2 min ago   │
│ Local test  | test | pk_test...8 | 1 day ago   │
│ Old key     | live | pk_live...x | Revoked     │
└─────────────────────────────────────────────────┘
```

### 10.2 Create key modal

```
┌─ Tạo API key mới ──────────────────────┐
│                                        │
│ Tên (mô tả): [_________________]       │
│ Môi trường:  ○ Test     ○ Live         │
│ Quyền:                                 │
│   ☑ Đọc sản phẩm (products.read)       │
│   ☑ Đọc đơn hàng (orders.read)         │
│   ☐ Tạo/sửa đơn (orders.write)         │
│   ☐ Hủy đơn (orders.cancel)            │
│   ☐ Xóa đơn (orders.delete)            │
│ IP whitelist (optional):               │
│   [192.168.1.1, ...] (1 IP/dòng)       │
│                                        │
│ [Hủy]              [Tạo key]           │
└────────────────────────────────────────┘
```

### 10.3 Show-once secret modal (sau khi tạo)

```
┌─ ⚠️ Secret chỉ hiển thị 1 LẦN ─────────────────────┐
│                                                    │
│ Lưu ngay vào nơi an toàn. Mất là phải tạo key mới. │
│                                                    │
│ Public Key:                                        │
│ pk_live_abc123def456ghi789jkl012         [Copy]    │
│                                                    │
│ Secret Key:                                        │
│ sk_live_xyz...                            [Copy]    │
│                                                    │
│ ☐ Tôi đã lưu secret vào nơi an toàn.               │
│                                                    │
│              [Đóng (disabled until checked)]       │
└────────────────────────────────────────────────────┘
```

### 10.4 Restrictions

- User chỉ thấy/quản lý **key của chính mình** (filter `userId = profile._id`).
- Admin có quyền view tất cả keys (audit purpose) qua page admin riêng `/admin/api-keys` (nhưng không thấy được secret — đã hash/encrypted).

---

## 11. Security Checklist

| Hạng mục | Phase 1 |
|---|---|
| HMAC signature auth | ✅ |
| Master encryption key cho secret (env var) | ✅ |
| Bcrypt-hashed nonce — KHÔNG, dùng Redis store | ✅ |
| Audit log every request, TTL 90 days | ✅ |
| Rate limit per key (Redis sliding window) | ✅ |
| IP whitelist option per key | ✅ |
| HTTPS enforced (reject HTTP) | ✅ |
| Input validation Zod | ✅ |
| **Wallet/balance NEVER returned** | ✅ |
| Output sanitization wrapper | ✅ |
| Permission scopes per key | ✅ |
| Key rotation (revoke + create new) | ✅ |
| Secret show once, then hidden | ✅ |
| Mask `X-Signature`, `X-Partner-Key` in logs | ✅ |
| Error messages không leak internal state | ✅ |
| `partnerEnv=test` block side effects (no Telegram, no fulfillment, no real charge) | ✅ |
| Idempotency via `externalRef` (unique per user) | ✅ |
| Pen-test trước go-live live env | ✅ |

---

## 12. Files mới — chi tiết xem `partner-api-implementation.md`

---

## 13. Risks & Mitigation

| Rủi ro | Mitigation |
|---|---|
| Secret leak qua git/log | Mask in logs, scan tools, rotation API, doc cảnh báo |
| Wallet info leak qua response | Test rigorous + sanitize wrapper + code review |
| Test order vào luồng production | Fail-closed checks ở multiple layers (controller, service, queue) |
| Rate limit bị bypass | Redis là source of truth, không in-memory |
| Order spam | Rate limit + idempotency + ban auto-banning |
| Mass delete | Soft delete + status check + audit |

---

## 14. Success Metrics

- Số user active API key (live env)
- Số order/ngày via API
- % success rate (2xx vs 4xx/5xx)
- p50, p95 response time
- 429 rate
- Wallet leak incidents (target: 0)
- Time-to-first-order (developer onboarding)

---

> **Implementation chi tiết xem file `partner-api-implementation.md`**.
