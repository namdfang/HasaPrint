import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  BulkDeleteCustomerPricesDto,
  BulkUpsertCustomerPricesDto,
  BulkUpsertModifierPricesDto,
  BulkUpsertPriceGroupItemsDto,
  CreatePriceGroupDto,
  GetCustomerPricesDto,
  GetModifierPricesDto,
  GetPriceGroupItemsDto,
  GetPriceGroupsDto,
  ModifierOverride,
  PriceModifier,
  ResolvedPrice,
  ResolvedPriceRange,
  ShippingModifier,
  UpdatePriceGroupDto,
  UpsertCustomerPriceDto,
  UpsertModifierPriceDto,
} from 'shared';

import { RedisCacheService } from '../redis-cache/redis-cache.service';
import { UserRepository } from '../user/user.repository';
import { ProductRepository } from '../product/product.repository';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { PriceGroupRepository } from './price-group.repository';
import { PriceGroupItemRepository } from './price-group-item.repository';
import { CustomerPriceRepository } from './customer-price.repository';
import { ModifierPriceRepository } from './modifier-price.repository';
import { escapeRegExp } from '@/utils';

@Injectable()
export class PricingService {
  constructor(
    private readonly priceGroupRepo: PriceGroupRepository,
    private readonly priceGroupItemRepo: PriceGroupItemRepository,
    private readonly customerPriceRepo: CustomerPriceRepository,
    private readonly modifierPriceRepo: ModifierPriceRepository,
    private readonly userRepo: UserRepository,
    private readonly productRepo: ProductRepository,
    private readonly variantRepo: ProductVariantRepository,
    private readonly redisCacheService: RedisCacheService,
  ) {}

  // ─── Price Group CRUD ───

  async getPriceGroups(dto: GetPriceGroupsDto) {
    const { page, limit, search, sort, order } = dto;

    let filterQuery = {};

    if (search) {
      const regexSearch = { $regex: escapeRegExp(search), $options: 'i' };
      filterQuery = { $or: [{ name: regexSearch }, { code: regexSearch }] };
    }

    const { data, total } = await this.priceGroupRepo.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
    });

    const groups = await Promise.all(
      data.map(async (group) => {
        const usersCount = await this.userRepo.getTotal({ priceGroupIds: group._id });
        const itemsCount = await this.priceGroupItemRepo.getTotal({ priceGroupId: group._id });
        return { ...group, usersCount, itemsCount };
      }),
    );

    return { data: groups, total };
  }

  async createPriceGroup(dto: CreatePriceGroupDto) {
    const existing = await this.priceGroupRepo.findOne({
      $or: [{ code: dto.code }, { name: dto.name }],
    });

    if (existing) {
      throw new BadRequestException('Price group code or name already exists');
    }

    return this.priceGroupRepo.create(dto);
  }

  async updatePriceGroup(id: string, dto: UpdatePriceGroupDto) {
    const current = await this.priceGroupRepo.findOneById(id);
    if (!current) throw new NotFoundException('Price group not found');

    if (dto.code || dto.name) {
      const existing = await this.priceGroupRepo.findOne({
        _id: { $ne: id },
        $or: [
          ...(dto.code ? [{ code: dto.code }] : []),
          ...(dto.name ? [{ name: dto.name }] : []),
        ],
      });

      if (existing) {
        throw new BadRequestException('Price group code or name already exists');
      }
    }

    const group = await this.priceGroupRepo.findOneByIdAndUpdate(id, dto);
    if (!group) throw new NotFoundException('Price group not found');
    return group;
  }

  async deletePriceGroup(id: string) {
    const usersCount = await this.userRepo.getTotal({ priceGroupIds: id });

    if (usersCount > 0) {
      throw new BadRequestException(`Cannot delete: ${usersCount} users are assigned to this group`);
    }

    const group = await this.priceGroupRepo.softDelete({ _id: id });
    if (!group) throw new NotFoundException('Price group not found');

    return true;
  }

  // ─── User-Group Assignment ───

  async assignUserToGroups(userId: string, groupIds: string[]) {
    const user = await this.userRepo.findOneById(userId);
    if (!user) throw new NotFoundException('User not found');

    for (const gid of groupIds) {
      const group = await this.priceGroupRepo.findOneById(gid);
      if (!group) throw new NotFoundException(`Price group ${gid} not found`);
    }

    await this.userRepo.updateOne({ _id: userId }, { priceGroupIds: groupIds });
    await this.invalidateUserCache(userId);
    return true;
  }

  async getUserGroups(userId: string) {
    const user = await this.userRepo.findOneById(userId);
    if (!user) throw new NotFoundException('User not found');

    const groupIds = user.priceGroupIds || [];
    if (groupIds.length === 0) return [];

    const groups = await this.priceGroupRepo.findAll({ _id: { $in: groupIds } });
    return groups;
  }

  // ─── Price Group Items ───

  async getPriceGroupItems(groupId: string, dto: GetPriceGroupItemsDto) {
    const { page, limit, productId } = dto;

    const filterQuery: Record<string, unknown> = { priceGroupId: groupId };
    if (productId) filterQuery.productId = productId;

    return this.priceGroupItemRepo.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      populate: [
        { path: 'variant', select: ['name', 'sku', 'options', 'price', 'shippingFee', 'extraItemFee'] },
        { path: 'product', select: ['name', 'title', 'sku'] },
        { path: 'provider', select: ['name'] },
      ],
      sort: { createdAt: -1 },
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

    await this.priceGroupItemRepo._repository.bulkWrite(ops);
    await this.invalidateGroupCache(groupId);

    return { count: dto.items.length };
  }

  async deletePriceGroupItem(groupId: string, itemId: string) {
    const item = await this.priceGroupItemRepo.findOne({ _id: itemId, priceGroupId: groupId });
    if (!item) throw new NotFoundException('Price group item not found');

    await this.priceGroupItemRepo.softDelete({ _id: itemId });
    await this.invalidateGroupCache(groupId);
    return true;
  }

  // ─── Customer Price Overrides ───

  async getCustomerPrices(dto: GetCustomerPricesDto) {
    const { page, limit, userId, productId } = dto;

    const filterQuery: Record<string, unknown> = {};
    if (userId) filterQuery.userId = userId;
    if (productId) filterQuery.productId = productId;

    return this.customerPriceRepo.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      populate: [
        { path: 'user', select: ['fullName', 'email'] },
        { path: 'variant', select: ['name', 'sku', 'options', 'price', 'shippingFee', 'extraItemFee'] },
        { path: 'product', select: ['name', 'title', 'sku'] },
        { path: 'provider', select: ['name'] },
      ],
      sort: { createdAt: -1 },
    });
  }

  async upsertCustomerPrice(dto: UpsertCustomerPriceDto) {
    const existing = await this.customerPriceRepo.findOne({
      userId: dto.userId,
      variantId: dto.variantId,
    });

    let result;
    if (existing) {
      result = await this.customerPriceRepo.findOneByIdAndUpdate(existing._id.toString(), { $set: dto });
    } else {
      result = await this.customerPriceRepo.create(dto);
    }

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

    await this.customerPriceRepo._repository.bulkWrite(ops);

    for (const uid of userIds) {
      await this.invalidateUserCache(uid);
    }

    return { count: dto.items.length };
  }

  async deleteCustomerPrice(id: string) {
    const item = await this.customerPriceRepo.findOneById(id);
    if (!item) throw new NotFoundException('Customer price not found');

    await this.customerPriceRepo.softDelete({ _id: id });
    await this.invalidateUserCache(item.userId);
    return true;
  }

  async bulkDeleteCustomerPrices(dto: BulkDeleteCustomerPricesDto) {
    const items = await this.customerPriceRepo.findAll({ _id: { $in: dto.ids } } as any);
    if (items.length === 0) return { count: 0 };

    await this.customerPriceRepo.softDeleteMany({ _id: { $in: dto.ids } } as any);

    const userIds = new Set<string>(items.map((i) => i.userId));
    for (const uid of userIds) {
      await this.invalidateUserCache(uid);
    }

    return { count: items.length };
  }

  // ─── Modifier Price Overrides (per owner × product) ───

  async getModifierPrices(dto: GetModifierPricesDto) {
    const { page, limit, scope, ownerId, productId } = dto;

    const filterQuery: Record<string, unknown> = {};
    if (scope) filterQuery.scope = scope;
    if (ownerId) filterQuery.ownerId = ownerId;
    if (productId) filterQuery.productId = productId;

    return this.modifierPriceRepo.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      populate: [{ path: 'product', select: ['name', 'title', 'code', 'modifiers'] }],
      sort: { createdAt: -1 },
    });
  }

  async upsertModifierPrice(dto: UpsertModifierPriceDto) {
    const existing = await this.modifierPriceRepo.findOne({
      scope: dto.scope,
      ownerId: dto.ownerId,
      productId: dto.productId,
    });

    let result;
    if (existing) {
      result = await this.modifierPriceRepo.findOneByIdAndUpdate(existing._id.toString(), { $set: dto });
    } else {
      result = await this.modifierPriceRepo.create(dto);
    }

    await this.invalidateModifierOwnerCache(dto.scope, dto.ownerId);
    return result;
  }

  async bulkUpsertModifierPrices(dto: BulkUpsertModifierPricesDto) {
    for (const item of dto.items) {
      await this.upsertModifierPrice(item);
    }

    return { count: dto.items.length };
  }

  async deleteModifierPrice(id: string) {
    const item = await this.modifierPriceRepo.findOneById(id);
    if (!item) throw new NotFoundException('Modifier price not found');

    await this.modifierPriceRepo.softDelete({ _id: id });
    await this.invalidateModifierOwnerCache(item.scope, item.ownerId);
    return true;
  }

  // ─── CORE: Price Resolution ───

  /**
   * userId rỗng + guestGroupIds = khách chưa đăng nhập: bỏ qua customer override, dùng price group cấu hình cho guest
   * (system-config `guest_price_group_id`), không có thì giá base. Không cache kết quả của khách (tránh lệch khi đổi group).
   */
  async resolvePrice(userId: string, variantId: string, guestGroupIds?: string[]): Promise<ResolvedPrice> {
    const isGuest = !userId;
    const cacheKey = `pricing:${userId}:${variantId}`;
    const save = async (result: ResolvedPrice) => {
      if (!isGuest) await this.redisCacheService.setKey(cacheKey, JSON.stringify(result), 3600);
      return result;
    };

    if (!isGuest) {
      const cached = await this.redisCacheService.getKey(cacheKey);
      if (cached) return JSON.parse(cached);
    }

    // 1. Check customer override (highest priority)
    const override = isGuest ? null : await this.customerPriceRepo.findOne({ userId, variantId });
    if (override) {
      const result: ResolvedPrice = {
        variantId,
        price: override.price,
        shippingFee: override.shippingFee,
        extraItemFee: override.extraItemFee,
        source: 'customer_override',
      };
      return save(result);
    }

    // 2. Check price groups (user can belong to multiple groups — use lowest price)
    const priceGroupIds = isGuest ? guestGroupIds ?? [] : (await this.userRepo.findOneById(userId))?.priceGroupIds ?? [];
    if (priceGroupIds.length) {
      const groupItems = await this.priceGroupItemRepo.findAll({
        priceGroupId: { $in: priceGroupIds },
        variantId,
      });

      if (groupItems.length > 0) {
        const bestItem = groupItems.reduce((best, item) => (item.price < best.price ? item : best), groupItems[0]);
        const result: ResolvedPrice = {
          variantId,
          price: bestItem.price,
          shippingFee: bestItem.shippingFee,
          extraItemFee: bestItem.extraItemFee,
          source: 'price_group',
        };
        return save(result);
      }
    }

    // 3. Default variant price
    const variant = await this.variantRepo.findOneById(variantId);
    if (!variant) throw new NotFoundException('Variant not found');

    const result: ResolvedPrice = {
      variantId,
      price: variant.price,
      shippingFee: variant.shippingFee,
      extraItemFee: variant.extraItemFee,
      source: 'default',
    };
    return save(result);
  }

  async resolvePrices(userId: string, variantIds: string[], guestGroupIds?: string[]): Promise<ResolvedPrice[]> {
    return Promise.all(variantIds.map((vid) => this.resolvePrice(userId, vid, guestGroupIds)));
  }

  // Khoảng giá min–max (qua các variant) theo user cho list catalog.
  // Chỉ trả product có override chạm tới (customer override / price group item);
  // product không có override → không trả, caller giữ minPrice/maxPrice mặc định của product.
  async resolvePriceRanges(userId: string, productIds: string[], guestGroupIds?: string[]): Promise<ResolvedPriceRange[]> {
    const uniqueProductIds = Array.from(new Set(productIds));
    if (uniqueProductIds.length === 0) return [];

    const isGuest = !userId;
    const customerOverrides = isGuest
      ? []
      : await this.customerPriceRepo.findAll({
          userId,
          productId: { $in: uniqueProductIds },
        });

    const groupIds = isGuest ? guestGroupIds ?? [] : (await this.userRepo.findOneById(userId))?.priceGroupIds ?? [];
    const groupItems = groupIds.length
      ? await this.priceGroupItemRepo.findAll({
          priceGroupId: { $in: groupIds },
          productId: { $in: uniqueProductIds },
        })
      : [];

    if (customerOverrides.length === 0 && groupItems.length === 0) return [];

    const overridePriceByVariant = new Map(customerOverrides.map((o) => [o.variantId, o.price]));
    const groupBestPriceByVariant = new Map<string, number>();
    for (const item of groupItems) {
      const current = groupBestPriceByVariant.get(item.variantId);
      if (current === undefined || item.price < current) groupBestPriceByVariant.set(item.variantId, item.price);
    }

    const affectedProductIds = Array.from(
      new Set([...customerOverrides.map((o) => o.productId), ...groupItems.map((i) => i.productId)]),
    );
    const variants = await this.variantRepo.findAll(
      { productId: { $in: affectedProductIds } },
      { select: ['productId', 'price'] },
    );

    const ranges = new Map<string, { minPrice: number; maxPrice: number }>();
    for (const variant of variants) {
      const variantId = variant._id.toString();
      const price =
        overridePriceByVariant.get(variantId) ?? groupBestPriceByVariant.get(variantId) ?? variant.price;
      const range = ranges.get(variant.productId);
      if (!range) {
        ranges.set(variant.productId, { minPrice: price, maxPrice: price });
      } else {
        range.minPrice = Math.min(range.minPrice, price);
        range.maxPrice = Math.max(range.maxPrice, price);
      }
    }

    return Array.from(ranges, ([productId, range]) => ({ productId, ...range }));
  }

  // Resolve modifier override cho 1 user trên nhiều product.
  // Ưu tiên: customer override > group override (nhiều group → lấy phí/delta thấp nhất) > default (product).
  // Trả về chỉ các name được override; caller merge lên Product.modifiers gốc.
  // Chỉ trả name CÒN TỒN TẠI trong Product.modifiers mặc định — row modifier_prices cũ có thể
  // chứa name đã bị xoá/đổi trên product (vd printSide "front"/"back"), không được lộ ra seller.
  async resolveModifiers(
    userId: string,
    productIds: string[],
    guestGroupIds?: string[],
  ): Promise<Record<string, ModifierOverride>> {
    const result: Record<string, ModifierOverride> = {};
    const uniqueProductIds = Array.from(new Set(productIds));
    if (uniqueProductIds.length === 0) return result;

    const isGuest = !userId;
    const customerOverrides = isGuest
      ? []
      : await this.modifierPriceRepo.findAll({
          scope: 'customer',
          ownerId: userId,
          productId: { $in: uniqueProductIds },
        });

    const groupIds = isGuest ? guestGroupIds ?? [] : (await this.userRepo.findOneById(userId))?.priceGroupIds ?? [];
    const groupOverrides = groupIds.length
      ? await this.modifierPriceRepo.findAll({
          scope: 'group',
          ownerId: { $in: groupIds },
          productId: { $in: uniqueProductIds },
        })
      : [];

    if (customerOverrides.length === 0 && groupOverrides.length === 0) return result;

    const products = await this.productRepo.findAll(
      { _id: { $in: uniqueProductIds } },
      { select: ['modifiers'] },
    );
    const baseModifiersByProduct = new Map(products.map((p) => [p._id.toString(), p.modifiers]));

    for (const pid of uniqueProductIds) {
      const customer = customerOverrides.find((m) => m.productId === pid)?.modifiers;
      const groups = groupOverrides.filter((m) => m.productId === pid).map((m) => m.modifiers);
      const combined = this.restrictToBaseModifiers(
        this.combineModifierOverrides(groups, customer),
        baseModifiersByProduct.get(pid),
      );
      if (combined.printSide?.length || combined.printType?.length || combined.shippingMethod?.length) {
        result[pid] = combined;
      }
    }

    return result;
  }

  private restrictToBaseModifiers(
    override: ModifierOverride,
    base?: { printSide?: PriceModifier[]; printType?: PriceModifier[]; shippingMethod?: ShippingModifier[] } | null,
  ): ModifierOverride {
    const keep = <T extends { name: string }>(ovr?: T[], baseList?: { name: string }[]): T[] | undefined => {
      if (!ovr?.length) return undefined;
      const names = new Set((baseList ?? []).map((b) => b.name));
      const filtered = ovr.filter((o) => names.has(o.name));
      return filtered.length ? filtered : undefined;
    };

    const out: ModifierOverride = {};
    const printSide = keep(override.printSide, base?.printSide);
    const printType = keep(override.printType, base?.printType);
    const shippingMethod = keep(override.shippingMethod, base?.shippingMethod);
    if (printSide) out.printSide = printSide;
    if (printType) out.printType = printType;
    if (shippingMethod) out.shippingMethod = shippingMethod;
    return out;
  }

  private combineModifierOverrides(
    groups: ModifierOverride[],
    customer?: ModifierOverride,
  ): ModifierOverride {
    const mergeDelta = (type: 'printSide' | 'printType'): PriceModifier[] => {
      const map = new Map<string, PriceModifier>();
      for (const g of groups) {
        for (const e of g[type] ?? []) {
          const cur = map.get(e.name);
          if (!cur || e.priceDelta < cur.priceDelta) map.set(e.name, e);
        }
      }
      for (const c of customer?.[type] ?? []) map.set(c.name, c);
      return Array.from(map.values());
    };

    const mergeShipping = (): ShippingModifier[] => {
      const map = new Map<string, ShippingModifier>();
      for (const g of groups) {
        for (const e of g.shippingMethod ?? []) {
          const cur = map.get(e.name);
          if (!cur || e.shippingFee < cur.shippingFee) map.set(e.name, e);
        }
      }
      for (const c of customer?.shippingMethod ?? []) map.set(c.name, c);
      return Array.from(map.values());
    };

    const printSide = mergeDelta('printSide');
    const printType = mergeDelta('printType');
    const shippingMethod = mergeShipping();

    const out: ModifierOverride = {};
    if (printSide.length) out.printSide = printSide;
    if (printType.length) out.printType = printType;
    if (shippingMethod.length) out.shippingMethod = shippingMethod;
    return out;
  }

  // ─── Cache Invalidation ───

  // Modifier override không cache riêng; invalidate cache giá base của các user liên quan
  // (để phòng khi resolvePrice tương lai có gộp modifier). Với 'group' → tất cả user trong group.
  private async invalidateModifierOwnerCache(scope: string, ownerId: string) {
    if (scope === 'group') {
      await this.invalidateGroupCache(ownerId);
    } else {
      await this.invalidateUserCache(ownerId);
    }
  }

  private async invalidateUserCache(userId: string) {
    const keys = await this.redisCacheService.findKeysByPrefix(`pricing:${userId}:`);
    for (const key of keys) {
      await this.redisCacheService.deleteKey(key);
    }
  }

  private async invalidateGroupCache(groupId: string) {
    const users = await this.userRepo.findAll({ priceGroupIds: groupId }, { select: ['_id'] });
    for (const user of users) {
      await this.invalidateUserCache(user._id.toString());
    }
  }
}
