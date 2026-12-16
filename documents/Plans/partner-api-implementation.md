> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Partner API — Implementation Plan (Step-by-Step)

> **Prerequisite:** đọc qua `partner-public-api-plan.md` trước.
> Đây là file thực hiện chi tiết: file list + thứ tự code + tasks cụ thể.

---

## Phase Roadmap

| Phase | Scope | Time |
|---|---|---|
| **Phase 1 (MVP)** | Auth, key mgmt, core endpoints (variants + orders CRUD), 1 admin UI, docs intro+auth+5 endpoints | 1.5 tuần |
| **Phase 2** | Update/Delete order, Import Excel, full docs, OpenAPI/Scalar | 1 tuần |
| **Phase 3** | Webhooks, IP whitelist polish, stats, pen-test | 3-5 ngày |

---

# PHASE 1 — MVP

## P1.1 — Shared Package (BE+FE)

### File: `packages/shared/constants/api-key.ts` (NEW)

```ts
export enum ApiKeyEnv {
  Test = 'test',
  Live = 'live',
}

export enum ApiKeyStatus {
  Active = 'active',
  Revoked = 'revoked',
}

export enum ApiScope {
  ProductsRead = 'products.read',
  OrdersRead = 'orders.read',
  OrdersWrite = 'orders.write',
  OrdersCancel = 'orders.cancel',
  OrdersDelete = 'orders.delete',
}

export const ALL_SCOPES = Object.values(ApiScope);

export enum PartnerApiErrorCode {
  Unauthorized = 'UNAUTHORIZED',
  InvalidKey = 'INVALID_KEY',
  InvalidSignature = 'INVALID_SIGNATURE',
  TimestampOutOfRange = 'TIMESTAMP_OUT_OF_RANGE',
  NonceReplay = 'NONCE_REPLAY',
  EnvMismatch = 'ENV_MISMATCH',
  IpBlocked = 'IP_BLOCKED',
  ForbiddenScope = 'FORBIDDEN_SCOPE',
  RateLimited = 'RATE_LIMITED',
  ValidationError = 'VALIDATION_ERROR',
  NotFound = 'NOT_FOUND',
  VariantNotFound = 'VARIANT_NOT_FOUND',
  DuplicateExternalRef = 'DUPLICATE_EXTERNAL_REF',
  PaymentPending = 'PAYMENT_PENDING',
  OrderImmutable = 'ORDER_IMMUTABLE',
  InternalError = 'INTERNAL_ERROR',
}
```

### File: `packages/shared/dtos/api-key.dto.ts` (NEW)

- `ApiKeyZod` (entity shape)
- `CreateApiKeyZod` (request): name, env, scopes, ipWhitelist?
- `CreateApiKeyResZod`: data có **publicKey + secretKey plain** (one-time)
- `ListApiKeysResZod`: data array, **không có secret**
- `RevokeApiKeyZod` (just id param)

### File: `packages/shared/dtos/partner-api.dto.ts` (NEW)

External-facing DTOs (request/response cho partner API). Tách hoàn toàn khỏi internal DTOs để tránh leak.

- `PartnerVariantZod`: chỉ fields cần (variantCode, sku, productCode, optionValues, price, weight, dimensions)
- `PartnerOrderZod`: chỉ fields safe (no userId, no internal IDs)
- `CreatePartnerOrderZod`: externalRef, lineItems[{variantCode, quantity, frontArtworkUrl, backArtworkUrl}], shippingAddress, shippingMethod, note
- `PartnerOrderLineItemZod`: variantCode, quantity, artworkUrls, mockupUrls (output)
- `PartnerErrorResZod`: { success: false, error: { code, message, details? } }
- `PartnerSuccessResZod`: { success: true, data: T, meta: { requestId } }

### Update `packages/shared/dtos/index.ts`

Add exports.

### Update `packages/shared/constants/index.ts`

Add `export * from './api-key'`.

**⚠️ Sau khi sửa: rebuild shared:**
```bash
pnpm --filter shared build
```

---

## P1.2 — Backend: `api-key` module

### File: `apps/api/src/modules/api-key/api-key.entity.ts` (NEW)

```ts
@DatabaseEntity({ collection: 'apiKeys' })
export class ApiKeyEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, ref: 'UserEntity' })
  userId: string;

  @Prop({ required: true, unique: true, index: true })
  publicKey: string;

  @Prop({ required: true })
  encryptedSecret: string;  // AES-256-GCM ciphertext (base64)

  @Prop({ required: true })
  iv: string;               // 12 bytes base64

  @Prop({ required: true })
  authTag: string;          // 16 bytes base64

  @Prop({ required: true })
  secretLast4: string;

  @Prop({ required: true, enum: ApiKeyEnv })
  env: ApiKeyEnv;

  @Prop({ required: true })
  name: string;

  @Prop({ type: [String], default: [] })
  scopes: ApiScope[];

  @Prop({ type: [String], default: [] })
  ipWhitelist: string[];

  @Prop({ required: true, enum: ApiKeyStatus, default: ApiKeyStatus.Active })
  status: ApiKeyStatus;

  @Prop()
  lastUsedAt?: Date;

  @Prop()
  lastUsedIp?: string;

  @Prop()
  revokedAt?: Date;

  @Prop()
  expiresAt?: Date;
}

export const ApiKeySchema = SchemaFactory.createForClass(ApiKeyEntity);

ApiKeySchema.index({ userId: 1, status: 1 });
ApiKeySchema.virtual('user', { ref: 'UserEntity', localField: 'userId', foreignField: '_id', justOne: true });

export type ApiKeyDocument = HydratedDocument<ApiKeyEntity>;
```

### File: `apps/api/src/modules/api-key/api-audit-log.entity.ts` (NEW)

```ts
@DatabaseEntity({ collection: 'apiAuditLogs' })
export class ApiAuditLogEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, ref: 'UserEntity' })
  userId: string;

  @Prop({ required: true, ref: 'ApiKeyEntity' })
  apiKeyId: string;

  @Prop({ required: true, enum: ApiKeyEnv })
  env: ApiKeyEnv;

  @Prop({ required: true })
  method: string;

  @Prop({ required: true })
  path: string;

  @Prop({ required: true })
  statusCode: number;

  @Prop({ required: true })
  ip: string;

  @Prop()
  userAgent?: string;

  @Prop({ required: true })
  durationMs: number;

  @Prop()
  errorCode?: string;

  @Prop()
  errorMessage?: string;

  @Prop()
  resourceId?: string;

  @Prop({ default: 0 })
  requestBodySize: number;
}

export const ApiAuditLogSchema = SchemaFactory.createForClass(ApiAuditLogEntity);

// TTL — auto delete after 90 days
ApiAuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });
ApiAuditLogSchema.index({ userId: 1, createdAt: -1 });
ApiAuditLogSchema.index({ apiKeyId: 1, createdAt: -1 });

export type ApiAuditLogDocument = HydratedDocument<ApiAuditLogEntity>;
```

### File: `apps/api/src/modules/api-key/api-key.repository.ts` (NEW)
Standard pattern.

### File: `apps/api/src/modules/api-key/api-audit-log.repository.ts` (NEW)
Standard pattern.

### File: `apps/api/src/modules/api-key/api-key.service.ts` (NEW)

Methods:
- `createKey(userId, dto)` — generate random pk + sk, encrypt sk, save, return plain sk **once**
- `listMyKeys(userId)` — return without secret fields
- `revokeKey(userId, keyId)` — set status=revoked, revokedAt
- `getKeyByPublicKey(publicKey)` — internal (for auth guard)
- `decryptSecret(key: ApiKeyEntity)` — internal use only
- `recordUsage(keyId, ip)` — update lastUsedAt/Ip (debounced — chỉ update mỗi 60s)

Key generation:
```ts
import crypto from 'node:crypto';

private generateKeys(env: ApiKeyEnv): { publicKey: string; secretKey: string } {
  const prefix = env === ApiKeyEnv.Live ? 'live' : 'test';
  const publicKey = `pk_${prefix}_${crypto.randomBytes(18).toString('base64url')}`;
  const secretKey = `sk_${prefix}_${crypto.randomBytes(36).toString('base64url')}`;
  return { publicKey, secretKey };
}
```

Encryption helper (separate file `helpers/secret-encryption.ts`):
```ts
import crypto from 'node:crypto';

const ALGO = 'aes-256-gcm';

export function encryptSecret(plain: string, masterKey: Buffer): { ciphertext: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, masterKey, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: enc.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

export function decryptSecret(ciphertext: string, iv: string, authTag: string, masterKey: Buffer): string {
  const decipher = crypto.createDecipheriv(ALGO, masterKey, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));
  const dec = Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]);
  return dec.toString('utf8');
}
```

Master key load: `process.env.API_KEY_MASTER_KEY` (32 bytes base64). Validate length tại bootstrap.

### File: `apps/api/src/modules/api-key/api-key.controller.ts` (NEW)

Endpoints (auth = logged-in user, not partner API):
- `POST /v1/api-keys` — create (returns secret once)
- `GET /v1/api-keys` — list own keys
- `DELETE /v1/api-keys/:id` — revoke

Use `@Auth([])` (any logged-in user).

### File: `apps/api/src/modules/api-key/api-key.module.ts` (NEW)

```ts
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ApiKeyEntity.name, schema: ApiKeySchema },
      { name: ApiAuditLogEntity.name, schema: ApiAuditLogSchema },
    ]),
  ],
  controllers: [ApiKeyController],
  providers: [ApiKeyService, ApiKeyRepository, ApiAuditLogRepository],
  exports: [ApiKeyService, ApiAuditLogRepository, ApiKeyRepository],
})
export class ApiKeyModule {}
```

### Register vào `app.module.ts`

```ts
import { ApiKeyModule } from './modules/api-key/api-key.module';
// ...
imports: [
  ...
  ApiKeyModule,
  ...
]
```

---

## P1.3 — Backend: `partner-api` module (External endpoints)

### File: `apps/api/src/modules/partner-api/helpers/hmac.helper.ts` (NEW)

```ts
import crypto from 'node:crypto';

export interface HmacComputeParams {
  method: string;
  path: string;
  queryString: string;
  body: string;
  timestamp: string;
  nonce: string;
  secret: string;
}

export function computeHmacSignature(params: HmacComputeParams): string {
  const bodyHash = crypto.createHash('sha256').update(params.body).digest('hex');
  const canonical = [
    params.method.toUpperCase(),
    params.path,
    params.queryString,
    bodyHash,
    params.timestamp,
    params.nonce,
  ].join('\n');

  return crypto.createHmac('sha256', params.secret).update(canonical).digest('hex');
}

export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);

  if (bufA.length !== bufB.length) return false;

  return crypto.timingSafeEqual(bufA, bufB);
}

export function normalizeQueryString(qs: string): string {
  if (!qs) return '';
  const params = new URLSearchParams(qs);
  const sorted = [...params.entries()].sort(([a], [b]) => a.localeCompare(b));

  return sorted.map(([k, v]) => `${k}=${v}`).join('&');
}
```

### File: `apps/api/src/modules/partner-api/guards/hmac-auth.guard.ts` (NEW)

Implements `CanActivate`:

```
1. Extract headers: X-Partner-Key, X-Timestamp, X-Nonce, X-Signature
   → 401 if missing
2. Find apiKey by publicKey
   → 401 INVALID_KEY if not found / revoked
3. Check timestamp window (5 min)
   → 401 TIMESTAMP_OUT_OF_RANGE
4. Check nonce in Redis
   → 401 NONCE_REPLAY if exists
   → set with TTL 600s
5. Decrypt secret
6. Compute signature, compare constant-time
   → 401 INVALID_SIGNATURE
7. Check IP whitelist if set
   → 403 IP_BLOCKED
8. Set req.apiKey = key
   Set req.partnerEnv = key.env
   Set req.userId = key.userId
   Set req.scopes = key.scopes
9. Fire-and-forget: apiKeyService.recordUsage()
```

### File: `apps/api/src/modules/partner-api/guards/api-permission.guard.ts` (NEW)

Reads `@RequireScope('orders.write')` metadata. Check `req.scopes.includes(scope)`. 403 FORBIDDEN_SCOPE if not.

### File: `apps/api/src/modules/partner-api/guards/api-rate-limit.guard.ts` (NEW)

Per-`apiKeyId` sliding window via Redis (`SimpleRateLimitService` hoặc tự viết với INCR + EXPIRE).

```
Key: rl:{apiKeyId}:{windowMinute}
Limit per minute: from apiKey.rateLimitPerMin OR default 60
```

### File: `apps/api/src/modules/partner-api/decorators/require-scope.decorator.ts` (NEW)

```ts
import { SetMetadata } from '@nestjs/common';
import { ApiScope } from 'shared';

export const REQUIRE_SCOPE_KEY = 'requireScope';
export const RequireScope = (scope: ApiScope) => SetMetadata(REQUIRE_SCOPE_KEY, scope);
```

### File: `apps/api/src/modules/partner-api/decorators/api-user.decorator.ts` (NEW)

```ts
export const ApiUser = createParamDecorator((data: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest();
  return { userId: req.userId, env: req.partnerEnv, scopes: req.scopes, apiKeyId: req.apiKey._id };
});
```

### File: `apps/api/src/modules/partner-api/interceptors/api-audit-log.interceptor.ts` (NEW)

```
1. Capture start time
2. Run handler
3. On success/error: enqueue audit log record (don't block response)
   - resourceId: extract from response.data?.orderCode if exists
4. Strip sensitive headers from any logged payload
```

### File: `apps/api/src/modules/partner-api/helpers/sanitize-response.helper.ts` (NEW)

```ts
const FORBIDDEN_FIELDS = new Set([
  'balance', 'debit', 'credit', 'walletBalance', 'availableBalance',
  'paymentMethod', 'paymentInfo', 'bankAccount', 'cardInfo', 'topUpHistory',
  'transactionId', 'walletDeducted', 'refundedAmount',
  // also strip mongo internal noise
  '__v', 'deletedAt', 'roleId', 'departmentId', 'referrerId',
]);

export function sanitizePartnerResponse<T>(data: T): T {
  if (!data || typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map(sanitizePartnerResponse) as any;

  const result: any = {};
  for (const [k, v] of Object.entries(data)) {
    if (FORBIDDEN_FIELDS.has(k)) continue;
    result[k] = typeof v === 'object' ? sanitizePartnerResponse(v) : v;
  }
  return result;
}
```

Apply trong service trước khi return.

### File: `apps/api/src/modules/partner-api/controllers/partner-auth.controller.ts` (NEW)

```ts
@Controller('api/v1/partner/auth')
@UseGuards(HmacAuthGuard, ApiRateLimitGuard)
@UseInterceptors(ApiAuditLogInterceptor)
export class PartnerAuthController {
  @Get('ping')
  async ping(@ApiUser() user: ApiUserContext) {
    const u = await this.userService.getById(user.userId);
    return {
      success: true,
      data: {
        name: u.fullName,
        email: u.email,
        env: user.env,
        scopes: user.scopes,
      },
    };
  }
}
```

### File: `apps/api/src/modules/partner-api/controllers/partner-products.controller.ts` (NEW)

```ts
@Controller('api/v1/partner')
@UseGuards(HmacAuthGuard, ApiRateLimitGuard, ApiPermissionGuard)
@UseInterceptors(ApiAuditLogInterceptor)
export class PartnerProductsController {
  @Get('product-variants')
  @RequireScope(ApiScope.ProductsRead)
  async listVariants(@Query() q: PartnerListVariantsDto, @ApiUser() user: ApiUserContext) {
    return this.partnerApiService.listVariants(q, user);
  }

  @Get('product-variants/:variantCode')
  @RequireScope(ApiScope.ProductsRead)
  async getVariant(@Param('variantCode') code: string, @ApiUser() user: ApiUserContext) {
    return this.partnerApiService.getVariant(code, user);
  }
}
```

### File: `apps/api/src/modules/partner-api/controllers/partner-orders.controller.ts` (NEW)

7 endpoints (GET list, GET detail, GET by ref, POST create, PATCH update, POST cancel, DELETE). Phase 1 chỉ làm: GET list, GET detail, POST create, POST cancel. Update + Delete để Phase 2.

### File: `apps/api/src/modules/partner-api/services/partner-api.service.ts` (NEW)

Methods (Phase 1):
- `listVariants(query, user)` — call `productVariantService` filter active products, sanitize output
- `getVariant(code, user)` — single variant
- `listOrders(query, user)` — filter `userId + partnerEnv`, paginate, sanitize
- `getOrder(orderCode, user)` — find by code AND userId AND env, sanitize (strip wallet info)
- `createOrder(dto, user)` —
  - Check idempotency (find by externalRef + userId)
  - Validate variants exist
  - Call existing `orderService.createOrder` with extra fields: `apiKeyId`, `partnerEnv`, `partnerExternalRef`
  - If env=test → skip downstream (override flags before queue dispatch)
  - Return sanitized order
- `cancelOrder(orderCode, user)` — call existing cancel logic, ensure ownership, sanitize

**Hiện trạng (cập nhật 12/2026):**
- **Sản phẩm đang ẩn** (`products.isHidden = true`, vd hàng vừa đẩy từ Supplier Catalog) không lộ qua partner API: list variants loại bỏ, lookup trả vào `notFound`, get variant 404, tạo đơn báo `VARIANT_NOT_FOUND` (helper `hiddenProductIds()`).
- **Mặt in / phụ phí:** line item nhận thêm `printSide`, `printType` (tuỳ chọn). Bỏ trống `printSide` thì `resolvePrintSide()` tự suy theo số mặt có artwork (front + back → `2 side`, 1 mặt → `1 side`, có left/right → `N side + sleeves` hoặc `N+1 side`) rồi truyền vào `orderService.createOrder` để cộng `priceDelta` của modifier. Giá trị truyền vào không khớp modifier của product → `INVALID_PRINT_SIDE` / `INVALID_PRINT_TYPE`.
- **Label / shipping type:** `shippingLabelUrl` + `trackingNumber` không còn bắt buộc (gửi cái này thì phải gửi cái kia). Có label → đơn `Customer Label` (order `shippingType = Label`); không có label → đơn `Factory Label` (order `shippingType = Normal`, xưởng mua label, bỏ qua bước tải label). Field tuỳ chọn `shippingType` (`Customer Label` / `Factory Label`, nhận cả tên cũ `Ship By Label` / `Ship By Seller`) phải khớp với việc có label, sai → lỗi validate. Line item được gán `shippingMethod` tương ứng; product có cấu hình `modifiers.shippingMethod` mà không có loại này → `SHIPPING_TYPE_NOT_SUPPORTED`. Get/list order trả thêm `shippingType`.
- **Quyền dùng API theo seller:** Seller/SellerManager chỉ tạo key và gọi partner API khi user có `apiAccess = true` (`canUseApi`); tắt quyền → `HmacAuthGuard` trả 403 `API_ACCESS_DISABLED` cho cả key cũ. Role nội bộ không cần cờ.
- **Sản phẩm không mở cho tài khoản:** seller bị giới hạn catalog (`visibleProductIds`, helper `getVisibleProductScope`) mà gửi variant của sản phẩm ngoài danh sách → lỗi validate `PRODUCT_NOT_AVAILABLE` ngay ở phase 1 (trước đây lọt qua validate rồi báo 409 `INTERNAL_ERROR` lúc tạo đơn).
- **Câu lỗi không lộ provider:** mã lỗi trung tính `MOCKUP_REQUIRED`, `MOCKUP_REQUIRED_2_SIDE`, `MOCKUP_MAX_1`, `LEFT_ARTWORK_NOT_SUPPORTED`, `RIGHT_ARTWORK_NOT_SUPPORTED`; message ghi "Sản phẩm này…", không có tên/mã provider. Danh sách mã lỗi cho dev ở trang `/developers` (`sections/Errors.tsx`).

### File: `apps/api/src/modules/partner-api/partner-api.module.ts` (NEW)

```ts
@Module({
  imports: [
    ApiKeyModule,
    OrderModule,
    ProductModule,
    ProductVariantModule,
    UserModule,
    RedisCacheModule,
  ],
  controllers: [
    PartnerAuthController,
    PartnerProductsController,
    PartnerOrdersController,
  ],
  providers: [
    PartnerApiService,
    HmacAuthGuard,
    ApiPermissionGuard,
    ApiRateLimitGuard,
    ApiAuditLogInterceptor,
  ],
})
export class PartnerApiModule {}
```

### Register vào `app.module.ts`

```ts
imports: [
  ...
  ApiKeyModule,
  PartnerApiModule,
  ...
]
```

---

## P1.4 — Backend: Modify Order Module

### File: `apps/api/src/modules/order/order.entity.ts` (EDIT)

Add fields:
```ts
@Prop({ ref: 'ApiKeyEntity' })
apiKeyId?: string;

@Prop({ enum: ApiKeyEnv })
partnerEnv?: ApiKeyEnv;

@Prop()
partnerExternalRef?: string;
```

Add index:
```ts
OrderSchema.index({ userId: 1, partnerEnv: 1, createdAt: -1 });
OrderSchema.index(
  { partnerExternalRef: 1, userId: 1 },
  { unique: true, partialFilterExpression: { partnerExternalRef: { $exists: true } } }
);
```

### File: `apps/api/src/modules/order-item/order-item.entity.ts` (EDIT)

Add `partnerEnv?: ApiKeyEnv`.

### File: `apps/api/src/modules/order/order.service.ts` (EDIT)

#### `createOrder` — add param `partnerContext?`:
```ts
async createOrder(
  dto: CreateOrderDto,
  user: UserDocument,
  partnerContext?: { apiKeyId: string; env: ApiKeyEnv; externalRef?: string }
) {
  // ... existing logic
  
  // Tag order with partner info
  if (partnerContext) {
    newOrder.apiKeyId = partnerContext.apiKeyId;
    newOrder.partnerEnv = partnerContext.env;
    newOrder.partnerExternalRef = partnerContext.externalRef;
    newLineItems.forEach(li => li.partnerEnv = partnerContext.env);
  }
}
```

#### `getOrders` & all consumers — filter out test orders by default:
```ts
// Anywhere querying orders for web UI / fulfillment / payment:
filter.partnerEnv = { $ne: ApiKeyEnv.Test };  // exclude test orders
```

Audit toàn bộ services/consumers gọi order data → đảm bảo test orders không leak vào production flow:
- `OrderConsumer` (queue) — skip nếu partnerEnv=test
- `IssueService` — không tạo issue cho test order
- `ProviderOrderService` — không sync sang provider
- `MailService` — không gửi mail thật, log thay vào
- `TelegramService` — không notify
- `TransactionService` — không charge wallet (hoặc charge sandbox amount?)

**Quyết định**: env=test KHÔNG charge wallet. Order tạo với `status=Pending`, `isPaid=false`, sau đó skip mọi side effect. Cleanup cron xóa sau 30 ngày.

### Test khoảng cách (P1.4 — quan trọng nhất)

Trước khi go-live cần test rằng:
- Tạo test order → đã có trong DB nhưng không có trong web UI
- Tạo test order → không có log Telegram
- Tạo test order → không charge wallet
- Tạo test order → admin có toggle "Show test orders" để debug
- Test order cancel/delete → cleanup hoàn toàn

---

## P1.5 — Frontend: User API Key Management

### File: `apps/web/src/services/apiKey.ts` (NEW)

```ts
const createKey = (data: CreateApiKeyDto) => callApi('/v1/api-keys', 'post', data);
const listKeys = () => callApi('/v1/api-keys', 'get');
const revokeKey = (id: string) => callApi(`/v1/api-keys/${id}`, 'delete');

export const apiKey = { createKey, listKeys, revokeKey };
```

Register vào `services/index.ts`.

### File: `apps/web/src/pages/account/api-keys/index.tsx` (NEW)

- BreadCrumb
- Header: title + "Tạo key mới" button
- Tabs: "Live keys" | "Test keys" (filter UI)
- Table:
  - Name
  - Env (tag)
  - Public Key + secretLast4 (vd `pk_live...ABCD`)
  - Scopes (tags)
  - Status (active/revoked)
  - Last used
  - Created
  - Actions (Revoke button)

### File: `apps/web/src/pages/account/api-keys/CreateKeyModal.tsx` (NEW)

Form:
- Name (required)
- Env (radio: Test / Live)
- Scopes (checkbox group)
- IP whitelist (TextArea, 1 per line, optional)
- Submit → call `createKey` → show `ShowSecretModal`

### File: `apps/web/src/pages/account/api-keys/ShowSecretModal.tsx` (NEW)

Modal show-once:
- Cảnh báo to (Alert type=warning)
- Public Key + Copy button
- Secret Key + Copy button
- Checkbox "Tôi đã lưu secret vào nơi an toàn"
- Đóng button disabled until checkbox checked

### Routing

Add `PATHS.ACCOUNT_API_KEYS = '/account/api-keys'`. Wire vào routerConfig.

Add menu item trong Account dropdown / Sidebar.

---

## P1.6 — Frontend: Developers Docs Portal (Phase 1 = intro + auth + 5 endpoints)

### Force dark theme cho route /developers

Tạo `DevelopersLayout` standalone, KHÔNG nest trong `MainLayout`. Apply dark mode local.

### File: `apps/web/src/pages/developers/DevelopersLayout.tsx` (NEW)

```tsx
<div className="min-h-screen bg-slate-900 text-slate-200 flex">
  <DocsSidebar />
  <div className="flex-1 flex">
    <main className="flex-1 max-w-3xl px-8 py-10">
      <Outlet />
    </main>
    <ExamplePanel className="w-[480px] border-l border-slate-700" />
  </div>
</div>
```

### File: `apps/web/src/components/developers/DocsSidebar.tsx` (NEW)

Sidebar 320px width, slate-800 bg, nested menu:
- Section heading (uppercase, slate-400)
- Link items với method badge

State: pathname → active item highlight.

### File: `apps/web/src/components/developers/EndpointTemplate.tsx` (NEW)

Wrapper component cho mỗi endpoint page. Props:
```ts
interface EndpointTemplateProps {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  title: string;
  description: ReactNode;
  authRequired?: boolean;
  pathParams?: ParamSpec[];
  queryParams?: ParamSpec[];
  bodySchema?: SchemaSpec;
  responseSchema?: SchemaSpec;
  examples: {
    curl: string;
    nodejs: string;
    python: string;
    php: string;
  };
  responseExamples: ResponseExample[];
}
```

Layout: 2-column (main content + examples panel — examples sticky bên phải).

### File: `apps/web/src/components/developers/CodeTabs.tsx` (NEW)

Tab bar: cURL | Node.js | Python | PHP

Each tab:
- Pre-formatted code block (use `react-syntax-highlighter` with prism theme `vsc-dark-plus`)
- Copy button
- "View More" expand

### File: `apps/web/src/components/developers/MethodBadge.tsx` (NEW)

```tsx
const COLORS = {
  GET: 'bg-blue-600',
  POST: 'bg-green-600',
  PATCH: 'bg-purple-600',
  DELETE: 'bg-red-600',
};

<span className={`${COLORS[method]} text-white text-xs px-2 py-1 rounded font-bold`}>
  {method}
</span>
```

### Pages cho Phase 1:

```
pages/developers/
├── index.tsx                       → Landing
├── sections/
│   ├── Introduction.tsx
│   ├── Authentication.tsx          → HMAC flow + sample SDK
│   ├── Environments.tsx
│   ├── RateLimit.tsx
│   └── Errors.tsx
└── endpoints/
    ├── PingApi.tsx                 → GET /auth/ping
    ├── ListVariants.tsx            → GET /product-variants
    ├── GetVariant.tsx              → GET /product-variants/:code
    ├── ListOrders.tsx              → GET /orders
    ├── GetOrderDetail.tsx          → GET /orders/:code
    ├── CreateOrder.tsx             → POST /orders
    └── CancelOrder.tsx             → POST /orders/:code/cancel
```

### Route config

```ts
const Developers = lazy(() => import('../pages/developers'));
const DevelopersLayout = lazy(() => import('../pages/developers/DevelopersLayout'));

// In router (without MainLayout wrapping!):
{
  path: '/developers',
  element: <DevelopersLayout />,
  children: [
    { index: true, element: <Introduction /> },
    { path: 'authentication', element: <Authentication /> },
    { path: 'endpoints/list-variants', element: <ListVariants /> },
    // ...
  ]
}
```

`/developers/*` cần là **public route** — không require auth. Hiện route protection thế nào tùy infrastructure router.

---

## P1.7 — Environment Variables

Add vào `.env`:

```env
# Master key dùng để mã hóa API secret tại DB (AES-256-GCM)
# Generate: openssl rand -base64 32
API_KEY_MASTER_KEY=<base64 32-byte key>

# HMAC timestamp tolerance (seconds)
PARTNER_API_TIMESTAMP_WINDOW=300

# Rate limit defaults
PARTNER_API_RATE_LIMIT_PER_MIN=60
PARTNER_API_RATE_LIMIT_PER_DAY=10000
```

Update `ApiConfigService` add getters.

Bootstrap validation: nếu `API_KEY_MASTER_KEY` không tồn tại hoặc length sai → app fail-fast.

---

## P1.8 — Testing checklist (Phase 1)

### Unit tests
- [ ] HMAC compute reproducible
- [ ] Constant-time compare works
- [ ] Encrypt/decrypt secret roundtrip
- [ ] Sanitize response strips all forbidden fields recursively
- [ ] Query string normalization (sorted alphabetically)

### Integration tests
- [ ] Tạo key → secret hiện 1 lần, list call sau không có secret
- [ ] Call ping endpoint with valid HMAC → 200
- [ ] Call với timestamp cũ → 401 TIMESTAMP_OUT_OF_RANGE
- [ ] Replay request (cùng nonce) → 401 NONCE_REPLAY
- [ ] Wrong signature → 401 INVALID_SIGNATURE
- [ ] Wrong scope → 403 FORBIDDEN_SCOPE
- [ ] Test key tạo order → có trong DB nhưng KHÔNG trong web list orders
- [ ] Live key tạo order → có trong web list orders + side effects bình thường
- [ ] Idempotency: 2 POST với cùng externalRef → trả lại order cũ, không tạo trùng
- [ ] Response không có balance/debit field nào

### Security tests
- [ ] Penetration test scope: SQL injection, NoSQL injection, XSS in error messages, path traversal
- [ ] Verify HTTPS enforcement
- [ ] Verify CORS headers
- [ ] Verify rate limit can't be bypassed by IP rotation
- [ ] Verify revoked keys reject immediately (no cache lag >5s)

---

# PHASE 2

## P2.1 — Backend: Update + Delete + Import

- Implement PATCH `/orders/:code` — whitelist fields: shippingAddress, note. Only if status=Pending.
- Implement DELETE `/orders/:code` — only Pending + not paid. Soft delete.
- Implement POST `/orders/import` — multipart/form-data, parse XLSX, enqueue BullMQ job. Return importId.
- Implement GET `/orders/import/:importId` — status: pending/processing/done/failed, with rows[]
- Implement GET `/orders/import/template` — generate xlsx template

## P2.2 — Frontend: Full docs

- Implement remaining endpoint pages
- Implement OpenAPI / Scalar embed at `/developers/api-reference`
- Add code example snippets cho mọi endpoint
- Static export friendly (SSR meta tags)

## P2.3 — Webhooks (foundation)

- Add `webhookUrl`, `webhookSecret` fields to ApiKeyEntity
- Implement publisher service (BullMQ queue)
- Sign payload: `X-PrintVerse-Signature: HMAC-SHA256(webhookSecret, body)`
- Events: `order.created`, `order.paid`, `order.in_production`, `order.shipped`, `order.delivered`, `order.cancelled`
- Retry with backoff: 1s, 5s, 30s, 5min, 30min
- Frontend: webhook URL config in CreateKeyModal + view delivery log

---

# PHASE 3

## P3.1 — Polish & Production-readiness

- IP whitelist enforcement edge cases
- Stats dashboard for user (own usage)
- Admin dashboard: all keys, top usage, alerts
- Rate limit override per key (admin)
- Pen-test report fixes
- Operational runbook: how to handle leaked key, abuse, etc.

---

## P3.2 — Documentation Polish

- Migration guide for existing customers
- Comparison with Flashship doc (changelog format)
- SDK npm package skeleton (TypeScript) — `@printverse/node`
- Postman collection export

---

# Implementation Order (Tổng thể)

## Tuần 1
- **Day 1**: P1.1 shared package + P1.7 env setup + P1.2 api-key module schemas
- **Day 2**: P1.2 hoàn thiện api-key service + controller + tests
- **Day 3**: P1.3 hmac helper + guards + sanitize helper + interceptor
- **Day 4**: P1.4 modify order entity + audit consumers/services
- **Day 5**: P1.3 controllers (Auth ping + Products) + tests

## Tuần 2
- **Day 6-7**: P1.3 Orders controller (list/detail/create/cancel) + tests
- **Day 8**: P1.5 Frontend API key management UI
- **Day 9-10**: P1.6 Frontend docs portal (layout + sidebar + intro + auth pages)

## Tuần 3
- **Day 11-12**: P1.6 endpoint docs pages (7 endpoints)
- **Day 13**: Integration tests + security scan + bug fixing
- **Day 14**: Code review + documentation review + go-live readiness check
- **Day 15**: **Phase 2 kickoff**: Update/Delete/Import (parallel với staging deploy of Phase 1)

---

# File Creation Order (Concrete)

Khi bắt đầu code, làm theo thứ tự để có thể compile / test sớm:

1. `packages/shared/constants/api-key.ts`
2. `packages/shared/dtos/api-key.dto.ts`
3. `packages/shared/dtos/partner-api.dto.ts`
4. Update `packages/shared/{constants,dtos}/index.ts`
5. **Rebuild shared:** `pnpm --filter shared build`
6. `apps/api/src/modules/api-key/api-key.entity.ts`
7. `apps/api/src/modules/api-key/api-audit-log.entity.ts`
8. `apps/api/src/modules/api-key/api-key.repository.ts`
9. `apps/api/src/modules/api-key/api-audit-log.repository.ts`
10. `apps/api/src/modules/api-key/helpers/secret-encryption.ts`
11. `apps/api/src/modules/api-key/api-key.service.ts`
12. `apps/api/src/modules/api-key/api-key.controller.ts`
13. `apps/api/src/modules/api-key/api-key.module.ts`
14. Update `app.module.ts` → register `ApiKeyModule`
15. Update `.env.example` + `ApiConfigService` for `API_KEY_MASTER_KEY`
16. Bootstrap validation cho master key
17. **Test:** API key CRUD bằng Postman/curl từ web user normal
18. `apps/api/src/modules/partner-api/helpers/hmac.helper.ts`
19. `apps/api/src/modules/partner-api/helpers/sanitize-response.helper.ts`
20. `apps/api/src/modules/partner-api/decorators/{api-user,require-scope}.decorator.ts`
21. `apps/api/src/modules/partner-api/guards/hmac-auth.guard.ts`
22. `apps/api/src/modules/partner-api/guards/api-permission.guard.ts`
23. `apps/api/src/modules/partner-api/guards/api-rate-limit.guard.ts`
24. `apps/api/src/modules/partner-api/interceptors/api-audit-log.interceptor.ts`
25. `apps/api/src/modules/partner-api/services/partner-api.service.ts`
26. `apps/api/src/modules/partner-api/controllers/partner-auth.controller.ts`
27. `apps/api/src/modules/partner-api/partner-api.module.ts`
28. Update `app.module.ts` → register `PartnerApiModule`
29. **Test:** ping endpoint with HMAC bằng cURL script
30. Update `order.entity.ts` + indexes
31. Update `order.service.ts` createOrder to accept partnerContext
32. Audit other consumers/services for partnerEnv filter
33. `partner-api/controllers/partner-products.controller.ts`
34. `partner-api/controllers/partner-orders.controller.ts`
35. **Test:** end-to-end test orders (list, detail, create test order, create live order, cancel)
36. Frontend services + pages cho API key management
37. Frontend developers layout + sidebar
38. Frontend docs pages (intro, auth, environments, errors, rate limit)
39. Frontend endpoint pages (7 endpoints Phase 1)
40. Final QA + security review

---

# Notes & Open Items

- **SDK packages**: Phase 2/3 — chưa scope vào Phase 1.
- **Multi-language docs (Vietnamese)**: Hiện tại English-only. I18n consider sau.
- **Analytics**: Phase 3 — số request, top endpoints, error rate.
- **Status page**: Out of scope — recommend dùng StatusPage.io / Upptime sau.

---

# Risks to watch during implementation

1. **Order side effects leak**: Test orders trigger Telegram/payment → catastrophic. Cần test rigorous + có flag `IS_TEST_ORDER` middleware ở mọi consumer.
2. **Wallet field leak**: 1 dòng JSON serializer sai → balance lộ. Cần test response shape cho mỗi endpoint.
3. **Master key rotation**: Nếu key lộ, cần re-encrypt mọi secret. Plan emergency procedure.
4. **Performance**: HMAC verify thêm latency ~5ms; nonce check thêm Redis call. Monitor p95.
5. **Order entity bloat**: Thêm 3 fields. Migration check existing data không bị break.

---

> **Sẵn sàng implement.** Confirm xong là bắt đầu Day 1 — file `packages/shared/constants/api-key.ts`.
