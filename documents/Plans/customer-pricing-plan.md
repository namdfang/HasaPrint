> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Customer Pricing — Implementation Plan

> **Phương án C: Hybrid (Price Group + Customer Override)**
> **Frontend: Cách 2 (User Detail Tab) + Cách 3 (Module Pricing Management riêng)**

---

## 1. Tổng quan giải pháp

### Price Resolution Priority

```
┌─────────────────────────────────────────────────────┐
│  1. Customer Price Override  (per-user, per-variant) │  ← Cao nhất
│  2. Price Group Item         (per-group, per-variant)│
│  3. Default variant.price                            │  ← Mặc định
└─────────────────────────────────────────────────────┘
```

### Data Flow

```
Admin tạo Price Group "VIP"
  → Admin thêm variant prices vào group
  → Admin gán user vào group (user.priceGroupId = "VIP")
  → (Optional) Admin set override riêng cho 1 user cụ thể

Khi tạo Order:
  processLineItems() → pricingService.resolvePrice(userId, variantId)
    → Check customer_prices collection (user + variant)
    → Check price_group_items collection (user.priceGroupId + variant)
    → Fallback: variant.price
    → Return resolved price → snapshot vào lineItem.basePrice
```

---

## 2. Danh sách file cần tạo/sửa

### 2.1 Shared Package (`packages/shared/`)

| Action | File | Mô tả |
|--------|------|-------|
| CREATE | `dtos/pricing.dto.ts` | Zod schemas + DTO classes cho Price Group, Price Group Item, Customer Price |
| EDIT | `dtos/user.dto.ts` | Thêm field `priceGroupId` vào UserZod, UpdateUserZod |

### 2.2 Backend — New Module (`apps/api/src/modules/pricing/`)

| Action | File | Mô tả |
|--------|------|-------|
| CREATE | `pricing.module.ts` | NestJS module definition |
| CREATE | `pricing.controller.ts` | HTTP endpoints (CRUD + resolve) |
| CREATE | `pricing.service.ts` | Business logic + resolvePrice() |
| CREATE | `price-group.entity.ts` | Mongoose schema cho price_groups collection |
| CREATE | `price-group.repository.ts` | Data access cho PriceGroup |
| CREATE | `price-group-item.entity.ts` | Mongoose schema cho price_group_items collection |
| CREATE | `price-group-item.repository.ts` | Data access cho PriceGroupItem |
| CREATE | `customer-price.entity.ts` | Mongoose schema cho customer_prices collection |
| CREATE | `customer-price.repository.ts` | Data access cho CustomerPrice |

### 2.3 Backend — Edit Existing

| Action | File | Mô tả |
|--------|------|-------|
| EDIT | `modules/user/user.entity.ts` | Thêm `priceGroupId` field + virtual `priceGroup` |
| EDIT | `modules/order/order.service.ts` | Inject PricingService, sửa `processLineItems()` dùng `resolvePrice()` |
| EDIT | `app.module.ts` | Import PricingModule |

### 2.4 Frontend — Services (`apps/web/src/services/`)

| Action | File | Mô tả |
|--------|------|-------|
| CREATE | `pricing.ts` | API service cho pricing endpoints |
| EDIT | `index.ts` | Export pricing service vào RepositoryRemote |

### 2.5 Frontend — Pricing Management Module (Cách 3)

| Action | File | Mô tả |
|--------|------|-------|
| CREATE | `pages/pricing/index.tsx` | Trang chính: Tabs Price Groups / Customer Overrides |
| CREATE | `pages/pricing/PriceGroupTab.tsx` | Tab 1: CRUD Price Groups |
| CREATE | `pages/pricing/CustomerOverrideTab.tsx` | Tab 2: Quản lý overrides |
| CREATE | `components/pricing/PriceGroupTable.tsx` | Bảng danh sách Price Groups |
| CREATE | `components/pricing/PriceGroupFormModal.tsx` | Modal tạo/sửa Price Group |
| CREATE | `components/pricing/PriceGroupItemTable.tsx` | Bảng variant prices trong 1 group |
| CREATE | `components/pricing/PriceGroupItemFormModal.tsx` | Modal thêm/sửa variant price cho group |
| CREATE | `components/pricing/CustomerPriceTable.tsx` | Bảng customer overrides |
| CREATE | `components/pricing/CustomerPriceFormModal.tsx` | Modal thêm/sửa customer override |
| CREATE | `components/pricing/SelectVariantModal.tsx` | Modal chọn product → variant (reuse cho cả group item & override) |

### 2.6 Frontend — User Detail Tab (Cách 2)

| Action | File | Mô tả |
|--------|------|-------|
| CREATE | `components/users/UserPricingTab.tsx` | Tab Pricing trong User Detail |
| EDIT | `components/users/UserFormModal.tsx` hoặc User detail page | Thêm tab/section Pricing |

### 2.7 Frontend — Constants & Routes

| Action | File | Mô tả |
|--------|------|-------|
| EDIT | `constants/paths.ts` | Thêm `PRICING: '/pricing'` |
| EDIT | `constants/routerConfig.ts` | Thêm route cho Pricing page |

---

## 3. Chi tiết Implementation

### Phase 1: Shared DTOs & Enums

#### File: `packages/shared/dtos/pricing.dto.ts`

```typescript
import { z } from 'zod';
import { createZodDto } from '@anatine/zod-nestjs';
import { extendApi } from '@anatine/zod-openapi';
import { BaseEntityZod, IDZod, NameZod, PriceZod, PageQueryZod, PageResZod, ResZod } from '...';

// ─── Price Group ───

export const PriceGroupZod = BaseEntityZod.extend({
  name: NameZod,
  code: z.string().trim().toUpperCase(),
  description: z.string().trim().optional(),
  status: z.enum(['1', '0']).default('1'),
});
export type PriceGroup = z.infer<typeof PriceGroupZod>;

export const CreatePriceGroupZod = z.object({
  name: PriceGroupZod.shape.name,
  code: PriceGroupZod.shape.code,
  description: PriceGroupZod.shape.description,
});
export class CreatePriceGroupDto extends createZodDto(extendApi(CreatePriceGroupZod)) {}

export const UpdatePriceGroupZod = CreatePriceGroupZod.partial();
export class UpdatePriceGroupDto extends createZodDto(extendApi(UpdatePriceGroupZod)) {}

export const GetPriceGroupsZod = PageQueryZod;
export class GetPriceGroupsDto extends createZodDto(extendApi(GetPriceGroupsZod)) {}

export const GetPriceGroupsResZod = PageResZod.extend({
  data: PriceGroupZod.array(),
});
export class GetPriceGroupsResDto extends createZodDto(extendApi(GetPriceGroupsResZod)) {}

// ─── Price Group Item ───

export const PriceGroupItemZod = BaseEntityZod.extend({
  priceGroupId: IDZod,
  variantId: IDZod,
  productId: IDZod,
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
});
export type PriceGroupItem = z.infer<typeof PriceGroupItemZod>;

export const UpsertPriceGroupItemZod = z.object({
  variantId: IDZod,
  productId: IDZod,
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
});
export type UpsertPriceGroupItem = z.infer<typeof UpsertPriceGroupItemZod>;

export const BulkUpsertPriceGroupItemsZod = z.object({
  items: UpsertPriceGroupItemZod.array().min(1).max(500),
});
export class BulkUpsertPriceGroupItemsDto extends createZodDto(extendApi(BulkUpsertPriceGroupItemsZod)) {}

export const GetPriceGroupItemsZod = PageQueryZod.extend({
  productId: IDZod.optional(),
});
export class GetPriceGroupItemsDto extends createZodDto(extendApi(GetPriceGroupItemsZod)) {}

export const GetPriceGroupItemsResZod = PageResZod.extend({
  data: PriceGroupItemZod.array(),
});
export class GetPriceGroupItemsResDto extends createZodDto(extendApi(GetPriceGroupItemsResZod)) {}

// ─── Customer Price Override ───

export const CustomerPriceZod = BaseEntityZod.extend({
  userId: IDZod,
  variantId: IDZod,
  productId: IDZod,
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
  note: z.string().trim().optional(),
});
export type CustomerPrice = z.infer<typeof CustomerPriceZod>;

export const UpsertCustomerPriceZod = z.object({
  userId: IDZod,
  variantId: IDZod,
  productId: IDZod,
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
  note: z.string().trim().optional(),
});
export class UpsertCustomerPriceDto extends createZodDto(extendApi(UpsertCustomerPriceZod)) {}

export const BulkUpsertCustomerPricesZod = z.object({
  items: UpsertCustomerPriceZod.array().min(1).max(500),
});
export class BulkUpsertCustomerPricesDto extends createZodDto(extendApi(BulkUpsertCustomerPricesZod)) {}

export const GetCustomerPricesZod = PageQueryZod.extend({
  userId: IDZod.optional(),
  productId: IDZod.optional(),
});
export class GetCustomerPricesDto extends createZodDto(extendApi(GetCustomerPricesZod)) {}

export const GetCustomerPricesResZod = PageResZod.extend({
  data: CustomerPriceZod.array(),
});
export class GetCustomerPricesResDto extends createZodDto(extendApi(GetCustomerPricesResZod)) {}

// ─── Price Resolution ───

export const ResolvePricesZod = z.object({
  variantIds: z.array(IDZod).min(1).max(100),
});
export class ResolvePricesDto extends createZodDto(extendApi(ResolvePricesZod)) {}

export const ResolvedPriceZod = z.object({
  variantId: IDZod,
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
  source: z.enum(['customer_override', 'price_group', 'default']),
});
export type ResolvedPrice = z.infer<typeof ResolvedPriceZod>;

export const ResolvePricesResZod = ResZod.extend({
  data: ResolvedPriceZod.array(),
});
export class ResolvePricesResDto extends createZodDto(extendApi(ResolvePricesResZod)) {}
```

#### File: `packages/shared/dtos/user.dto.ts` — Chỉnh sửa

```diff
// Thêm vào UserZod:
+ priceGroupId: IDZod.optional(),

// Thêm vào UpdateUserZod (admin):
+ priceGroupId: IDZod.optional(),

// Thêm vào UserResZod:
+ priceGroup: PriceGroupZod.optional(),
```

---

### Phase 2: Backend — Entities

#### File: `apps/api/src/modules/pricing/price-group.entity.ts`

```typescript
import { Prop, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from '@packages/core';
import { Status, getObjectValues } from '@packages/shared';

@DatabaseEntity({ collection: 'price_groups' })
export class PriceGroupEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, trim: true, index: true })
  name: string;

  @Prop({ required: true, trim: true, unique: true })
  code: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(Status),
    default: Status.Active,
  })
  status: Status;
}

export const PriceGroupSchema = SchemaFactory.createForClass(PriceGroupEntity);
PriceGroupSchema.index({ name: 1 });

export type PriceGroupDocument = HydratedDocument<PriceGroupEntity>;
```

#### File: `apps/api/src/modules/pricing/price-group-item.entity.ts`

```typescript
import { Prop, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { DatabaseEntity, DatabaseEntityAbstract, ID_LENGTH } from '@packages/core';

@DatabaseEntity({ collection: 'price_group_items' })
export class PriceGroupItemEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'PriceGroupEntity', index: true })
  priceGroupId: string;

  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'ProductVariantEntity', index: true })
  variantId: string;

  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'ProductEntity', index: true })
  productId: string;

  @Prop({ required: true, type: Number })
  price: number;

  @Prop({ type: Number })
  shippingFee?: number;

  @Prop({ type: Number })
  extraItemFee?: number;
}

export const PriceGroupItemSchema = SchemaFactory.createForClass(PriceGroupItemEntity);

// UNIQUE: 1 group chỉ có 1 giá cho 1 variant
PriceGroupItemSchema.index({ priceGroupId: 1, variantId: 1 }, { unique: true });
// Query nhanh theo group + product
PriceGroupItemSchema.index({ priceGroupId: 1, productId: 1 });

PriceGroupItemSchema.virtual('variant', {
  ref: 'ProductVariantEntity',
  localField: 'variantId',
  foreignField: '_id',
  justOne: true,
});

PriceGroupItemSchema.virtual('product', {
  ref: 'ProductEntity',
  localField: 'productId',
  foreignField: '_id',
  justOne: true,
});

export type PriceGroupItemDocument = HydratedDocument<PriceGroupItemEntity>;
```

#### File: `apps/api/src/modules/pricing/customer-price.entity.ts`

```typescript
import { Prop, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { DatabaseEntity, DatabaseEntityAbstract, ID_LENGTH } from '@packages/core';

@DatabaseEntity({ collection: 'customer_prices' })
export class CustomerPriceEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'UserEntity', index: true })
  userId: string;

  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'ProductVariantEntity', index: true })
  variantId: string;

  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'ProductEntity', index: true })
  productId: string;

  @Prop({ required: true, type: Number })
  price: number;

  @Prop({ type: Number })
  shippingFee?: number;

  @Prop({ type: Number })
  extraItemFee?: number;

  @Prop({ trim: true })
  note?: string;
}

export const CustomerPriceSchema = SchemaFactory.createForClass(CustomerPriceEntity);

// UNIQUE: 1 user chỉ có 1 giá cho 1 variant
CustomerPriceSchema.index({ userId: 1, variantId: 1 }, { unique: true });
// Query nhanh theo user + product
CustomerPriceSchema.index({ userId: 1, productId: 1 });
// Cleanup khi xóa variant
CustomerPriceSchema.index({ variantId: 1 });

CustomerPriceSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

CustomerPriceSchema.virtual('variant', {
  ref: 'ProductVariantEntity',
  localField: 'variantId',
  foreignField: '_id',
  justOne: true,
});

CustomerPriceSchema.virtual('product', {
  ref: 'ProductEntity',
  localField: 'productId',
  foreignField: '_id',
  justOne: true,
});

export type CustomerPriceDocument = HydratedDocument<CustomerPriceEntity>;
```

---

### Phase 3: Backend — Repositories

> 3 file, cùng pattern như `CategoryRepository`. Mỗi file ~15 dòng.

```
pricing/price-group.repository.ts       → extends DatabaseRepositoryAbstract<PriceGroupEntity>
pricing/price-group-item.repository.ts   → extends DatabaseRepositoryAbstract<PriceGroupItemEntity>
pricing/customer-price.repository.ts     → extends DatabaseRepositoryAbstract<CustomerPriceEntity>
```

---

### Phase 4: Backend — Service

#### File: `apps/api/src/modules/pricing/pricing.service.ts`

```typescript
// Pseudo-code — cấu trúc chính

@Injectable()
export class PricingService {
  constructor(
    private readonly priceGroupRepo: PriceGroupRepository,
    private readonly priceGroupItemRepo: PriceGroupItemRepository,
    private readonly customerPriceRepo: CustomerPriceRepository,
    private readonly userRepo: UserRepository,
    private readonly variantRepo: ProductVariantRepository,
    @Inject('RedisCacheService') private readonly cacheService: RedisCacheService,
  ) {}

  // ─── Price Group CRUD ───

  async getPriceGroups(dto: GetPriceGroupsDto) {
    return this.priceGroupRepo.findAllAndCount(
      { ...(dto.search && { name: { $regex: escapeStringRegexp(dto.search), $options: 'i' } }) },
      { page: dto.page, limit: dto.limit, sort: { createdAt: -1 } },
    );
  }

  async createPriceGroup(dto: CreatePriceGroupDto) {
    const existing = await this.priceGroupRepo.findOne({ code: dto.code });
    if (existing) throw new BadRequestException('Price group code already exists');
    return this.priceGroupRepo.create(dto);
  }

  async updatePriceGroup(id: string, dto: UpdatePriceGroupDto) {
    const group = await this.priceGroupRepo.findOneByIdAndUpdate(id, dto);
    if (!group) throw new NotFoundException('Price group not found');
    return group;
  }

  async deletePriceGroup(id: string) {
    // Kiểm tra còn user nào đang dùng group này không
    const usersCount = await this.userRepo.count({ priceGroupId: id });
    if (usersCount > 0) {
      throw new BadRequestException(`Cannot delete: ${usersCount} users are assigned to this group`);
    }
    // Xóa tất cả items của group
    await this.priceGroupItemRepo.deleteMany({ priceGroupId: id });
    return this.priceGroupRepo.softDelete(id);
  }

  // ─── Price Group Items ───

  async getPriceGroupItems(groupId: string, dto: GetPriceGroupItemsDto) {
    const filter: FilterQuery<PriceGroupItemEntity> = { priceGroupId: groupId };
    if (dto.productId) filter.productId = dto.productId;
    return this.priceGroupItemRepo.findAllAndCount(filter, {
      page: dto.page,
      limit: dto.limit,
      populate: ['variant', 'product'],
    });
  }

  async bulkUpsertPriceGroupItems(groupId: string, dto: BulkUpsertPriceGroupItemsDto) {
    const group = await this.priceGroupRepo.findOneById(groupId);
    if (!group) throw new NotFoundException('Price group not found');

    const ops = dto.items.map((item) => ({
      updateOne: {
        filter: { priceGroupId: groupId, variantId: item.variantId },
        update: { $set: { ...item, priceGroupId: groupId } },
        upsert: true,
      },
    }));

    await this.priceGroupItemRepo.bulkWrite(ops);

    // Invalidate cache cho tất cả users trong group này
    await this.invalidateGroupCache(groupId);

    return { success: true, count: dto.items.length };
  }

  async deletePriceGroupItem(groupId: string, itemId: string) {
    const item = await this.priceGroupItemRepo.findOne({ _id: itemId, priceGroupId: groupId });
    if (!item) throw new NotFoundException('Price group item not found');
    await this.priceGroupItemRepo.softDelete(itemId);
    await this.invalidateGroupCache(groupId);
    return item;
  }

  // ─── Customer Price Overrides ───

  async getCustomerPrices(dto: GetCustomerPricesDto) {
    const filter: FilterQuery<CustomerPriceEntity> = {};
    if (dto.userId) filter.userId = dto.userId;
    if (dto.productId) filter.productId = dto.productId;
    return this.customerPriceRepo.findAllAndCount(filter, {
      page: dto.page,
      limit: dto.limit,
      populate: ['user', 'variant', 'product'],
    });
  }

  async upsertCustomerPrice(dto: UpsertCustomerPriceDto) {
    const result = await this.customerPriceRepo.findOneAndUpdate(
      { userId: dto.userId, variantId: dto.variantId },
      { $set: dto },
      { upsert: true, new: true },
    );
    await this.invalidateUserCache(dto.userId);
    return result;
  }

  async bulkUpsertCustomerPrices(dto: BulkUpsertCustomerPricesDto) {
    const userIds = new Set<string>();
    const ops = dto.items.map((item) => {
      userIds.add(item.userId);
      return {
        updateOne: {
          filter: { userId: item.userId, variantId: item.variantId },
          update: { $set: item },
          upsert: true,
        },
      };
    });
    await this.customerPriceRepo.bulkWrite(ops);
    for (const uid of userIds) {
      await this.invalidateUserCache(uid);
    }
    return { success: true, count: dto.items.length };
  }

  async deleteCustomerPrice(id: string) {
    const item = await this.customerPriceRepo.findOneById(id);
    if (!item) throw new NotFoundException('Customer price not found');
    await this.customerPriceRepo.softDelete(id);
    await this.invalidateUserCache(item.userId);
    return item;
  }

  // ─── CORE: Price Resolution ───

  async resolvePrice(userId: string, variantId: string): Promise<ResolvedPrice> {
    // 1. Check cache
    const cacheKey = `pricing:${userId}:${variantId}`;
    const cached = await this.cacheService.get(cacheKey);
    if (cached) return JSON.parse(cached);

    // 2. Check customer override (highest priority)
    const override = await this.customerPriceRepo.findOne({ userId, variantId });
    if (override) {
      const result: ResolvedPrice = {
        variantId,
        price: override.price,
        shippingFee: override.shippingFee,
        extraItemFee: override.extraItemFee,
        source: 'customer_override',
      };
      await this.cacheService.set(cacheKey, JSON.stringify(result), 3600);
      return result;
    }

    // 3. Check price group
    const user = await this.userRepo.findOneById(userId);
    if (user?.priceGroupId) {
      const groupItem = await this.priceGroupItemRepo.findOne({
        priceGroupId: user.priceGroupId,
        variantId,
      });
      if (groupItem) {
        const result: ResolvedPrice = {
          variantId,
          price: groupItem.price,
          shippingFee: groupItem.shippingFee,
          extraItemFee: groupItem.extraItemFee,
          source: 'price_group',
        };
        await this.cacheService.set(cacheKey, JSON.stringify(result), 3600);
        return result;
      }
    }

    // 4. Default variant price
    const variant = await this.variantRepo.findOneById(variantId);
    const result: ResolvedPrice = {
      variantId,
      price: variant.price,
      shippingFee: variant.shippingFee,
      extraItemFee: variant.extraItemFee,
      source: 'default',
    };
    await this.cacheService.set(cacheKey, JSON.stringify(result), 3600);
    return result;
  }

  // Batch resolve cho nhiều variants (dùng khi tạo order)
  async resolvePrices(userId: string, variantIds: string[]): Promise<ResolvedPrice[]> {
    return Promise.all(variantIds.map((vid) => this.resolvePrice(userId, vid)));
  }

  // ─── Cache Invalidation ───

  private async invalidateUserCache(userId: string) {
    await this.cacheService.delByPattern(`pricing:${userId}:*`);
  }

  private async invalidateGroupCache(groupId: string) {
    const users = await this.userRepo.findAll({ priceGroupId: groupId }, { select: ['_id'] });
    for (const user of users) {
      await this.invalidateUserCache(user._id);
    }
  }
}
```

---

### Phase 5: Backend — Controller

#### File: `apps/api/src/modules/pricing/pricing.controller.ts`

```
@Controller('pricing')
@ApiTags('pricing')

Endpoints:

# Price Groups
GET    /pricing/groups                         → getPriceGroups(query)
       @Auth([RoleType.Admin])

POST   /pricing/groups                         → createPriceGroup(body)
       @Auth([RoleType.Admin])

PATCH  /pricing/groups/:id                     → updatePriceGroup(id, body)
       @Auth([RoleType.Admin])

DELETE /pricing/groups/:id                     → deletePriceGroup(id)
       @Auth([RoleType.Admin])

# Price Group Items
GET    /pricing/groups/:groupId/items          → getPriceGroupItems(groupId, query)
       @Auth([RoleType.Admin])

POST   /pricing/groups/:groupId/items          → bulkUpsertPriceGroupItems(groupId, body)
       @Auth([RoleType.Admin])

DELETE /pricing/groups/:groupId/items/:itemId  → deletePriceGroupItem(groupId, itemId)
       @Auth([RoleType.Admin])

# Customer Price Overrides
GET    /pricing/customer-prices                → getCustomerPrices(query)
       @Auth([RoleType.Admin])

POST   /pricing/customer-prices                → upsertCustomerPrice(body)
       @Auth([RoleType.Admin])

POST   /pricing/customer-prices/bulk           → bulkUpsertCustomerPrices(body)
       @Auth([RoleType.Admin])

DELETE /pricing/customer-prices/:id            → deleteCustomerPrice(id)
       @Auth([RoleType.Admin])

# Price Resolution (cho FE hiển thị)
POST   /pricing/resolve                        → resolvePrices(body, @AuthUser user)
       @Auth()
       Body: { variantIds: string[] }
       Response: ResolvedPrice[]
```

---

### Phase 6: Backend — Sửa Order Service

#### File: `apps/api/src/modules/order/order.service.ts`

Sửa hàm `processLineItems()` — thay đổi tối thiểu, chỉ 1 điểm:

```diff
  // Trong hàm processLineItems(), khi đọc giá variant:

- const variantPrice = variant.price;
- const variantShippingFee = variant.shippingFee || product.shippingFee;

+ // Resolve giá theo customer pricing (override > group > default)
+ const resolved = await this.pricingService.resolvePrice(user._id, variant._id);
+ const variantPrice = resolved.price;
+ const variantShippingFee = resolved.shippingFee ?? variant.shippingFee ?? product.shippingFee;
+ const variantExtraItemFee = resolved.extraItemFee ?? variant.extraItemFee;
```

#### File: `apps/api/src/modules/user/user.entity.ts`

```diff
+ @Prop({ type: String, length: ID_LENGTH, ref: 'PriceGroupEntity' })
+ priceGroupId?: string;

  // Thêm virtual:
+ UserSchema.virtual('priceGroup', {
+   ref: 'PriceGroupEntity',
+   localField: 'priceGroupId',
+   foreignField: '_id',
+   justOne: true,
+ });
```

---

### Phase 7: Frontend — API Service

#### File: `apps/web/src/services/pricing.ts`

```typescript
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const V = CONFIG.API_VERSION;

// Price Groups
const getPriceGroups = (query: string) =>
  callApi(`/${V}/pricing/groups${query || ''}`, 'get');

const createPriceGroup = (data: any) =>
  callApi(`/${V}/pricing/groups`, 'post', data);

const updatePriceGroup = (id: string, data: any) =>
  callApi(`/${V}/pricing/groups/${id}`, 'patch', data);

const deletePriceGroup = (id: string) =>
  callApi(`/${V}/pricing/groups/${id}`, 'delete');

// Price Group Items
const getPriceGroupItems = (groupId: string, query: string) =>
  callApi(`/${V}/pricing/groups/${groupId}/items${query || ''}`, 'get');

const bulkUpsertPriceGroupItems = (groupId: string, data: any) =>
  callApi(`/${V}/pricing/groups/${groupId}/items`, 'post', data);

const deletePriceGroupItem = (groupId: string, itemId: string) =>
  callApi(`/${V}/pricing/groups/${groupId}/items/${itemId}`, 'delete');

// Customer Price Overrides
const getCustomerPrices = (query: string) =>
  callApi(`/${V}/pricing/customer-prices${query || ''}`, 'get');

const upsertCustomerPrice = (data: any) =>
  callApi(`/${V}/pricing/customer-prices`, 'post', data);

const bulkUpsertCustomerPrices = (data: any) =>
  callApi(`/${V}/pricing/customer-prices/bulk`, 'post', data);

const deleteCustomerPrice = (id: string) =>
  callApi(`/${V}/pricing/customer-prices/${id}`, 'delete');

// Resolve
const resolvePrices = (data: { variantIds: string[] }) =>
  callApi(`/${V}/pricing/resolve`, 'post', data);

export const pricing = {
  getPriceGroups, createPriceGroup, updatePriceGroup, deletePriceGroup,
  getPriceGroupItems, bulkUpsertPriceGroupItems, deletePriceGroupItem,
  getCustomerPrices, upsertCustomerPrice, bulkUpsertCustomerPrices, deleteCustomerPrice,
  resolvePrices,
};
```

---

### Phase 8: Frontend — Pricing Management Page (Cách 3)

#### Layout: `pages/pricing/index.tsx`

```
┌─────────────────────────────────────────────────────────────┐
│  BreadCrumb: Home > Pricing Management                      │
│  SectionTitle: "Pricing Management"                         │
├─────────────────────────────────────────────────────────────┤
│  Tabs:                                                      │
│  ┌──────────────────┐  ┌──────────────────────┐             │
│  │  Price Groups     │  │  Customer Overrides   │            │
│  └──────────────────┘  └──────────────────────┘             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  (Tab content renders here)                                 │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

#### Tab 1: Price Groups (`PriceGroupTab.tsx`)

```
┌─────────────────────────────────────────────────────────────┐
│  [Search: ___________]                    [+ Create Group]  │
├─────────────────────────────────────────────────────────────┤
│  Table: PriceGroupTable                                     │
│  ┌──────┬──────────┬────────────┬──────────┬────────┬─────┐ │
│  │ Name │ Code     │ Desc       │ Users    │ Status │ ... │ │
│  ├──────┼──────────┼────────────┼──────────┼────────┼─────┤ │
│  │ VIP  │ VIP      │ Giảm 15%   │ 12 users │ Active │ ⋮   │ │
│  │ Gold │ GOLD     │ Giảm 10%   │  8 users │ Active │ ⋮   │ │
│  └──────┴──────────┴────────────┴──────────┴────────┴─────┘ │
│                                                             │
│  Click row → Expand / Navigate to group detail:             │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ PriceGroupItemTable (variant prices cho group này)      ││
│  │ ┌─────────┬──────────┬──────────┬───────┬──────┬──────┐││
│  │ │ Product │ Variant  │ Options  │ Price │ Ship │ Act  │││
│  │ ├─────────┼──────────┼──────────┼───────┼──────┼──────┤││
│  │ │ T-Shirt │ TSH-001  │ Red / M  │ $8.50 │ $3   │ ✕    │││
│  │ │ T-Shirt │ TSH-002  │ Blue / L │ $9.00 │ $3   │ ✕    │││
│  │ └─────────┴──────────┴──────────┴───────┴──────┴──────┘││
│  │                              [+ Add Variant Prices]     ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘

[+ Add Variant Prices] → SelectVariantModal:
  ┌────────────────────────────────────────────┐
  │  Select Product:  [Dropdown chọn product]  │
  │  Select Variants: [Table variants + check] │
  │  Set Price:       [___] per variant        │
  │  Set ShippingFee: [___] (optional)         │
  │                                            │
  │              [Cancel]  [Add to Group]       │
  └────────────────────────────────────────────┘
```

#### Tab 2: Customer Overrides (`CustomerOverrideTab.tsx`)

```
┌─────────────────────────────────────────────────────────────┐
│  Filter:                                                    │
│  [User: ___________▾]  [Product: ___________▾]  [Search]   │
│                                        [+ Add Override]     │
├─────────────────────────────────────────────────────────────┤
│  Table: CustomerPriceTable                                  │
│  ┌──────────┬─────────┬──────────┬───────────┬───────┬────┐│
│  │ Customer │ Product │ Variant  │ Def.Price │ Price │ .. ││
│  ├──────────┼─────────┼──────────┼───────────┼───────┼────┤│
│  │ John     │ T-Shirt │ Red / M  │ $12.00    │ $8.50 │ ⋮  ││
│  │ Jane     │ Hoodie  │ Black /L │ $25.00    │$20.00 │ ⋮  ││
│  └──────────┴─────────┴──────────┴───────────┴───────┴────┘│
│                                                             │
│  Pagination: < 1 2 3 ... >                                  │
└─────────────────────────────────────────────────────────────┘

[+ Add Override] → CustomerPriceFormModal:
  ┌────────────────────────────────────────────┐
  │  Select User:     [Search dropdown]        │
  │  Select Product:  [Search dropdown]        │
  │  Select Variant:  [Table variants + radio] │
  │  Price:           [___________]            │
  │  Shipping Fee:    [___________] (optional) │
  │  Note:            [___________] (optional) │
  │                                            │
  │              [Cancel]  [Save Override]      │
  └────────────────────────────────────────────┘
```

---

### Phase 9: Frontend — User Pricing Tab (Cách 2)

#### Thêm vào User Detail / UserFormModal

```
User Detail Page / Modal
  ┌──────────────────────────────────────────────────────────┐
  │  Tabs: [Info] [Permissions] [Pricing] [Logs]             │
  ├──────────────────────────────────────────────────────────┤
  │  Tab: Pricing                                            │
  │                                                          │
  │  Price Group: [VIP ▾]  [Remove]    ← Dropdown chọn group│
  │                                                          │
  │  ── Customer Price Overrides ──────────────────────────  │
  │  ┌─────────┬──────────┬──────────┬───────────┬────┬────┐│
  │  │ Product │ Variant  │ Options  │ Def.Price │ $  │ .. ││
  │  ├─────────┼──────────┼──────────┼───────────┼────┼────┤│
  │  │ T-Shirt │ TSH-001  │ Red / M  │ $12.00    │$8  │ ✕  ││
  │  │ Hoodie  │ HOD-003  │ Black/ L │ $25.00    │$20 │ ✕  ││
  │  └─────────┴──────────┴──────────┴───────────┴────┴────┘│
  │                                    [+ Add Override]      │
  └──────────────────────────────────────────────────────────┘
```

---

### Phase 10: Frontend — Product Detail hiển thị giá cho Customer

Khi customer (Seller) xem sản phẩm, gọi `POST /pricing/resolve` để lấy giá thực tế:

```
Product Detail Page:
  Nếu resolvedPrice.source !== 'default':
    ┌─────────────────────────────┐
    │  Price: $̶1̶2̶.̶0̶0̶  →  $8.50   │  ← Gạch ngang giá gốc, hiện giá ưu đãi
    │  (Your special price)       │
    └─────────────────────────────┘
  Nếu source === 'default':
    ┌─────────────────────────────┐
    │  Price: $12.00              │  ← Hiển thị bình thường
    └─────────────────────────────┘
```

---

## 4. MongoDB Indexes tổng hợp

```javascript
// price_groups
{ name: 1 }
{ code: 1 }          // unique

// price_group_items
{ priceGroupId: 1, variantId: 1 }   // unique compound
{ priceGroupId: 1, productId: 1 }   // query by product in group

// customer_prices
{ userId: 1, variantId: 1 }         // unique compound
{ userId: 1, productId: 1 }         // query by product for user
{ variantId: 1 }                    // cleanup khi xóa variant
```

---

## 5. Redis Cache Strategy

```
Key pattern                              TTL       Invalidate khi
─────────────────────────────────────────────────────────────────
pricing:{userId}:{variantId}             1 hour    - Update/delete customer price cho user
                                                   - Update/delete group item (nếu user thuộc group)
                                                   - Thay đổi user.priceGroupId
                                                   - Update default variant.price
```

---

## 6. Thứ tự thực hiện

```
Phase 1: Shared DTOs (1 file)
  │
  ▼
Phase 2: Backend Entities (3 files) ──────────────────┐
  │                                                    │
  ▼                                                    │
Phase 3: Backend Repositories (3 files)                │
  │                                                    │
  ▼                                                    │
Phase 4: Backend Service (1 file — core logic)         │
  │                                                    │
  ▼                                                    │
Phase 5: Backend Controller (1 file — endpoints)       │
  │                                                    │
  ▼                                                    │
Phase 6: Sửa Order Service + User Entity (2 files)     │  ← Backend done
  │                                                    │
  ├────────────────────────────────────────────────────┘
  ▼
Phase 7: Frontend Service (1 file + edit index)
  │
  ├─── Phase 8: Pricing Management Page (Cách 3)      │
  │      8a. pages/pricing/index.tsx                   │  ← Có thể làm
  │      8b. PriceGroupTab + PriceGroupTable           │     song song
  │      8c. PriceGroupItemTable + SelectVariantModal  │     8 và 9
  │      8d. CustomerOverrideTab + CustomerPriceTable  │
  │                                                    │
  └─── Phase 9: User Pricing Tab (Cách 2)             │
         9a. UserPricingTab component                  │
         9b. Tích hợp vào User Detail page             │
  │
  ▼
Phase 10: Sửa Product Detail hiển thị giá resolved
  │
  ▼
Phase 11: Testing & QA
  - Unit test pricing.service.ts (resolvePrice logic)
  - Test concurrent order creation (race condition)
  - Test cache invalidation flow
  - Test edge cases: variant bị xóa, group bị xóa, user đổi group
```

---

## 7. Edge Cases cần xử lý

| Case | Xử lý |
|------|--------|
| Variant bị xóa | Cascade delete: xóa tất cả customer_prices + price_group_items có variantId đó |
| Product bị xóa | Cascade delete tương tự theo productId |
| Price Group bị xóa | Check user count trước, nếu > 0 thì báo lỗi. Nếu cho xóa: set user.priceGroupId = null, xóa items |
| User đổi Price Group | Invalidate cache `pricing:{userId}:*` |
| Admin đổi variant.price (default) | Invalidate cache cho tất cả user (hoặc chỉ xóa cache entries có source=default) |
| Order đã tạo, sau đó giá thay đổi | Không ảnh hưởng — giá đã snapshot vào lineItem.basePrice |
| Resolve variant không tồn tại | Return NotFoundException |
| Customer override có price = 0 | Validate PriceZod.min(0.01) — không cho giá 0 |

---

## 8. Ước lượng khối lượng

| Phase | Số files | Mức độ |
|-------|----------|--------|
| Phase 1: Shared DTOs | 1 create + 1 edit | Nhẹ |
| Phase 2-3: Entities + Repos | 6 create | Nhẹ (boilerplate) |
| Phase 4-5: Service + Controller | 2 create | Trung bình (core logic) |
| Phase 6: Sửa Order + User | 2 edit (thay đổi nhỏ) | Nhẹ |
| Phase 7: FE Service | 1 create + 1 edit | Nhẹ |
| Phase 8: Pricing Page | ~6 create | Trung bình |
| Phase 9: User Tab | 1 create + 1 edit | Nhẹ |
| Phase 10: Product Detail | 1 edit | Nhẹ |
| **Tổng** | **~18 create + ~6 edit** | |
