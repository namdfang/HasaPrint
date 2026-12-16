import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import axios from 'axios';
import * as crypto from 'node:crypto';
import type { IFile } from 'core';
import type {
  ApplySupplierCategories,
  CreateProductDto,
  GetSupplierGroups,
  MergeSupplierGroups,
  PushManySupplierGroups,
  ProductFactoryInfo,
  PushSupplierGroup,
  SplitSupplierGroup,
  SupplierFactory,
  SupplierGroup,
  SupplierGroupDetail,
  SupplierListing,
  SupplierPreview,
  SupplierPushStatus,
  SupplierSyncStatus,
  UpdateProductDto,
  UpdateSupplierGroup,
} from 'shared';
import {
  buildPublicSku,
  FACTORY_OPTION_NAME,
  guessProductType,
  ImageType,
  myNanoid,
  ProductShippingMethod,
  ProductType,
  Status,
  SUPPLIER_CNY_PER_USD,
  SUPPLIER_MARKUP_USD,
  SupplierGroupStatus,
  SupplierListingStatus,
} from 'shared';
import sharp from 'sharp';
import { Logger } from 'winston';

import { CategoryRepository } from '../category/category.repository';
import { ProductRepository } from '../product/product.repository';
import { ProductService } from '../product/product.service';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { ProviderRepository } from '../provider/provider.repository';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import { UploadService } from '../upload/upload.service';
import type { UserDocument } from '../user/user.entity';
import { type CategoryLite, categoryCode, CategorySuggester } from './category-suggest';
import {
  cleanTitle,
  hasCjk,
  isGenericSize,
  mapWithLimit,
  normalizeSize,
  parseDays,
  parseListingName,
  parseNexusDetail,
  isNexusImage,
  NEXUS_SOURCE,
  nexusComboPrice,
  nexusFetchUsList,
  nexusGet,
  nexusShipping,
  tidyOption,
  toEnglish,
  toRate,
} from './nexus.source';
import type {
  SupplierFactoryDocument,
  SupplierGroupDocument,
  SupplierListingDocument,
  SupplierDesignTemplate,
  SupplierListingEntity,
  SupplierPrintSpec,
  SupplierSkuMapEntry,
} from './supplier-catalog.entity';
import { SupplierFactoryRepository, SupplierGroupRepository, SupplierListingRepository } from './supplier-catalog.repository';

const SYNC_STATUS_KEY = 'supplier_sync:status';
const SYNC_STATUS_TTL = 7 * 24 * 3600;
const PUSH_STATUS_KEY = 'supplier_push:status';
const DETAIL_MAX_AGE_MS = 7 * 24 * 3600 * 1000;
const COMBO_PRICE_MAX_AGE_MS = 6 * 3600 * 1000;
const REQUEST_CONCURRENCY = 4;
const MAX_PRODUCT_IMAGES = 10;
const SIDE_ORDER = ['1 side', '1 side + sleeves', '2 side', '2 side + sleeves'];

const roundUsd = (value: number): number => Math.round(value * 100) / 100;
const cnyToUsd = (cny: number): number => roundUsd(cny / SUPPLIER_CNY_PER_USD);
const sellPrice = (cny: number): number => roundUsd(cny / SUPPLIER_CNY_PER_USD + SUPPLIER_MARKUP_USD);

const factoryLabel = (factory: Pick<SupplierFactoryDocument, 'code' | 'state'>): string =>
  factory.state ? `${factory.code} (${factory.state})` : factory.code;

// "110-25 14 Avenue, College Point, NY 11356" — số nhà, thành phố, bang ZIP (không có điện thoại / tên xưởng)
const factoryShipFrom = (factory: Pick<SupplierFactoryDocument, 'street' | 'city' | 'state' | 'zip'>): string =>
  [factory.street, factory.city, [factory.state, factory.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');

interface Combo {
  listing: SupplierListingDocument;
  colorId: number;
  sizeId: number;
  color: string;
  size: string;
  priceCny: number;
  estimated: boolean;
  itemCode?: string;
}

interface BuiltProduct {
  preview: SupplierPreview;
  factories: SupplierFactoryDocument[];
  // Biến thể đẩy lên catalog (mặt in chính của từng xưởng)
  variants: Array<{ options: string[]; price: number; providerPrice: number; providerSku?: string }>;
  // Mọi lựa chọn (kể cả mặt in phụ) → listing nguồn; sku điền sau khi biết typeCode
  map: Array<Omit<SupplierSkuMapEntry, 'sku'> & { color: string; size: string; factory: string }>;
  imageSources: Array<{ url: string; color: string }>;
  productionDays: [number, number];
  shippingDays: [number, number];
  shipBySellerUsd: number | null;
  factoryInfo: ProductFactoryInfo[];
  printSpecs: SupplierPrintSpec[];
}

const MAX_TEMPLATE_PX = 10_000;
const MIN_TEMPLATE_PX = 200;

@Injectable()
export class SupplierCatalogService {
  private syncing = false;
  private pushing = false;

  constructor(
    private readonly factoryRepository: SupplierFactoryRepository,
    private readonly listingRepository: SupplierListingRepository,
    private readonly groupRepository: SupplierGroupRepository,
    private readonly productService: ProductService,
    private readonly productRepository: ProductRepository,
    private readonly productVariantRepository: ProductVariantRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly providerRepository: ProviderRepository,
    private readonly uploadService: UploadService,
    private readonly redisCacheService: RedisCacheService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  // ================= Sync =================

  async getSyncStatus(): Promise<SupplierSyncStatus> {
    const raw = await this.redisCacheService.getKey(SYNC_STATUS_KEY);
    const status = raw ? (JSON.parse(raw) as SupplierSyncStatus) : { running: false, step: 'idle', done: 0, total: 0 };

    // Server khởi động lại giữa chừng → status kẹt running
    return { ...status, running: this.syncing };
  }

  private async setSyncStatus(status: SupplierSyncStatus): Promise<void> {
    await this.redisCacheService.setKey(SYNC_STATUS_KEY, JSON.stringify(status), SYNC_STATUS_TTL);
  }

  async startSync(): Promise<SupplierSyncStatus> {
    if (this.syncing) throw new BadRequestException('Sync is already running');

    this.syncing = true;
    const status: SupplierSyncStatus = {
      running: true,
      step: 'list',
      done: 0,
      total: 0,
      startedAt: new Date().toISOString(),
    };
    await this.setSyncStatus(status);

    void this.runSync(status)
      .catch(async (error: Error) => {
        try {
          await this.setSyncStatus({
            ...status,
            running: false,
            error: error.message,
            finishedAt: new Date().toISOString(),
          });
          this.logger.info({ message: `Supplier sync failed: ${error.stack ?? error.message}` });
        } catch {
          // không để lỗi ghi trạng thái làm sập process
        }
      })
      .finally(() => {
        this.syncing = false;
      });

    return status;
  }

  private async runSync(status: SupplierSyncStatus): Promise<void> {
    const stats: Record<string, number> = {};
    const progress = async (step: string, done: number, total: number) => {
      Object.assign(status, { step, done, total, stats });
      await this.setSyncStatus(status);
    };

    // 1. Danh sách
    const items = await nexusFetchUsList();
    stats.listed = items.length;
    await progress('listings', 0, items.length);

    const existing = await this.listingRepository.findAll({ source: NEXUS_SOURCE }, { withDeleted: false });
    const bySourceId = new Map(existing.map((listing) => [listing.sourceId, listing]));
    const now = new Date();
    let created = 0;
    let changed = 0;

    for (const [index, item] of items.entries()) {
      const parsed = parseListingName(item.name);
      // eslint-disable-next-line no-await-in-loop
      const factory = parsed.factoryKey ? await this.ensureFactory(parsed.factoryKey, parsed.factoryState) : null;
      const listHash = crypto
        .createHash('sha1')
        .update(
          JSON.stringify([
            item.name,
            item.purchase_price,
            item.colors?.map((color) => color.id),
            item.sizes?.map((size) => size.id),
            item.can_sale_sku,
          ]),
        )
        .digest('hex');
      const basic: Partial<SupplierListingEntity> = {
        sourceName: item.name,
        groupKey: parsed.groupKey,
        printSide: parsed.printSide,
        nameSize: parsed.nameSize,
        priceCny: Number(item.purchase_price) || 0,
        saleable: item.can_sale_sku ?? {},
        rate24h: toRate(item.delivery_rate_twenty_four),
        rate48h: toRate(item.delivery_rate_forty_eight),
        productionDays: parseDays(item.deliver_goods_text),
        status: SupplierListingStatus.Active,
        lastSeenAt: now,
        listHash,
        ...(factory ? { factoryId: factory._id } : {}),
      };
      const current = bySourceId.get(item.id);

      if (current) {
        const dirty = current.listHash !== listHash;
        changed += dirty ? 1 : 0;
        // eslint-disable-next-line no-await-in-loop
        await this.listingRepository.updateOne(
          { _id: current._id },
          { $set: { ...basic, ...(dirty ? { detailAt: null } : {}) } },
        );
      } else {
        created++;
        // eslint-disable-next-line no-await-in-loop
        await this.listingRepository.create({
          source: NEXUS_SOURCE,
          sourceId: item.id,
          factoryId: factory?._id ?? '',
          title: '',
          colors: [],
          sizes: [],
          ...basic,
        });
      }

      if (index % 50 === 0) {
        // eslint-disable-next-line no-await-in-loop
        await progress('listings', index + 1, items.length);
      }
    }

    const seenIds = new Set(items.map((item) => item.id));
    const removed = existing.filter(
      (listing) => listing.status === SupplierListingStatus.Active && !seenIds.has(listing.sourceId),
    );

    if (removed.length) {
      await this.listingRepository.updateMany(
        { _id: { $in: removed.map((listing) => listing._id) } },
        { status: SupplierListingStatus.Removed },
      );
    }

    Object.assign(stats, { created, changed, removed: removed.length });

    // 2. Chi tiết (listing mới / đổi / quá 7 ngày)
    const staleBefore = new Date(Date.now() - DETAIL_MAX_AGE_MS);
    const needDetail = await this.listingRepository.findAll({
      source: NEXUS_SOURCE,
      status: SupplierListingStatus.Active,
      $or: [{ detailAt: null }, { detailAt: { $exists: false } }, { detailAt: { $lt: staleBefore } }],
    });
    let detailDone = 0;
    let detailFailed = 0;
    await progress('details', 0, needDetail.length);

    await mapWithLimit(needDetail, REQUEST_CONCURRENCY, async (listing) => {
      try {
        await this.syncDetail(listing);
      } catch (error) {
        detailFailed++;
        this.logger.info({ message: `Supplier detail ${listing.sourceId} failed: ${(error as Error).message}` });
      }

      detailDone++;

      if (detailDone % 10 === 0) await progress('details', detailDone, needDetail.length);
    });
    Object.assign(stats, { details: detailDone - detailFailed, detailFailed });

    // 3. Gộp nhóm cho listing chưa có nhóm
    await progress('groups', 0, 0);
    stats.regrouped = await this.releaseStaleGroups();
    stats.newGroups = await this.assignGroups();
    await this.refreshGroupTitles();

    // 4. Nhóm đã đẩy lên catalog: cập nhật giá từng tổ hợp + ghi nhận thay đổi
    const published = await this.groupRepository.findAll({ status: SupplierGroupStatus.Published });
    await progress('prices', 0, published.length);

    for (const [index, group] of published.entries()) {
      // eslint-disable-next-line no-await-in-loop
      const listings = await this.listingRepository.findAll({ groupId: group._id });
      // eslint-disable-next-line no-await-in-loop
      await this.refreshComboPrices(listings, true);
      // eslint-disable-next-line no-await-in-loop
      const changes = this.detectChanges(group, await this.listingRepository.findAll({ groupId: group._id }));
      // eslint-disable-next-line no-await-in-loop
      await this.groupRepository.updateOne({ _id: group._id }, { changes });
      // eslint-disable-next-line no-await-in-loop
      await progress('prices', index + 1, published.length);
    }

    stats.groupsWithChanges = (
      await this.groupRepository.findAll({ status: SupplierGroupStatus.Published, 'changes.0': { $exists: true } })
    ).length;

    Object.assign(status, { running: false, step: 'done', stats, finishedAt: new Date().toISOString() });
    await this.setSyncStatus(status);
  }

  private async ensureFactory(sourceKey: string, state: string): Promise<SupplierFactoryDocument> {
    const found = await this.factoryRepository.findOne({ source: NEXUS_SOURCE, sourceKey });

    if (found) {
      if (!found.state && state) {
        await this.factoryRepository.updateOne({ _id: found._id }, { state });
        found.state = state;
      }

      return found;
    }

    const all = await this.factoryRepository.findAll({}, { withDeleted: true });
    const next = all.reduce((max, factory) => Math.max(max, Number(factory.code.slice(1)) || 0), 0) + 1;

    return this.factoryRepository.create({ source: NEXUS_SOURCE, sourceKey, code: `F${next}`, state });
  }

  // Địa chỉ kho (bang/thành phố/ZIP) theo địa chỉ chi tiết của listing — chính xác hơn đoán theo tên
  private async updateFactoryAddress(
    factoryId: string,
    detail: { addressState: string; addressStreet: string; addressCity: string; addressZip: string },
  ) {
    const update: Record<string, string> = {};

    if (detail.addressStreet) update.street = detail.addressStreet;
    if (detail.addressState) update.state = detail.addressState;
    if (detail.addressCity) update.city = detail.addressCity;
    if (detail.addressZip) update.zip = detail.addressZip;
    if (Object.keys(update).length) await this.factoryRepository.updateOne({ _id: factoryId }, update);
  }

  private async syncDetail(listing: SupplierListingDocument): Promise<void> {
    const data = await nexusGet<Record<string, any>>(`/${listing.sourceId}`);

    if (!data?.id) throw new Error('detail not found');

    const detail = parseNexusDetail(data);
    let { factoryId } = listing;

    if (!factoryId && detail.contactKey) {
      factoryId = (await this.ensureFactory(detail.contactKey, detail.addressState))._id;
    }
    if (factoryId) await this.updateFactoryAddress(factoryId, detail);

    const firstCombo = Object.entries(detail.saleable).flatMap(([colorId, sizeIds]) =>
      sizeIds.map((sizeId) => ({ colorId: Number(colorId), sizeId })),
    )[0];
    let shipping: { sellerCny: number | null; days?: [number, number] } = { sellerCny: null };

    if (firstCombo) {
      try {
        shipping = await nexusShipping(listing.sourceId, firstCombo.colorId, firstCombo.sizeId);
      } catch {
        // giữ mặc định: chỉ ship bằng label khách
      }
    }

    await this.listingRepository.updateOne(
      { _id: listing._id },
      {
        $set: {
          factoryId,
          title: detail.title,
          description: detail.description,
          material: detail.material,
          technology: detail.technology,
          categoryPath: detail.categoryPath,
          colors: detail.colors,
          sizes: detail.sizes,
          saleable: detail.saleable,
          items: detail.items,
          priceCny: detail.priceCny || listing.priceCny,
          rate24h: detail.rate24h ?? listing.rate24h,
          rate48h: detail.rate48h ?? listing.rate48h,
          productionDays: detail.productionDays ?? listing.productionDays,
          images: detail.images,
          sizeGuide: detail.sizeGuide,
          printSpecs: detail.printSpecs,
          shipBySellerCny: shipping.sellerCny,
          shippingDays: shipping.days,
          issues: detail.issues,
          detailAt: new Date(),
        },
      },
    );
  }

  // Listing chưa có nhóm → nhóm cùng groupKey (không tính nhóm gộp/tách tay), không có thì tạo mới
  // Nhóm nháp tự động (chưa gộp/tách tay, chưa đẩy): listing đổi khoá nhóm (bộ tách tên cải tiến, nguồn đổi tên)
  // → tách ra để xếp lại; nhóm nháp rỗng bị xoá
  private async releaseStaleGroups(): Promise<number> {
    const drafts = await this.groupRepository.findAll({ manual: false, status: SupplierGroupStatus.Draft });
    const draftById = new Map(drafts.map((group) => [group._id, group]));
    const listings = await this.listingRepository.findAll({
      source: NEXUS_SOURCE,
      groupId: { $in: drafts.map((group) => group._id) },
    });
    const stale = listings.filter((listing) => draftById.get(listing.groupId ?? '')?.groupKey !== listing.groupKey);

    if (stale.length) {
      await this.listingRepository.updateMany({ _id: { $in: stale.map((listing) => listing._id) } }, { groupId: '' });
    }

    const used = new Set(
      (await this.listingRepository.findAll({ groupId: { $in: drafts.map((group) => group._id) } })).map(
        (listing) => listing.groupId,
      ),
    );
    const empty = drafts.filter((group) => !used.has(group._id)).map((group) => group._id);

    if (empty.length) await this.groupRepository.softDeleteMany({ _id: { $in: empty } });

    return stale.length;
  }

  // Tên nhóm (chưa sửa tay) lấy từ listing in 1 mặt / mặt trước có tên tiếng Anh
  private async refreshGroupTitles(): Promise<void> {
    const groups = await this.groupRepository.findAll({ titleEdited: { $ne: true } });
    const listings = await this.listingRepository.findAll(
      { groupId: { $in: groups.map((group) => group._id) }, status: SupplierListingStatus.Active },
      { select: { groupId: 1, title: 1, printSide: 1, sourceName: 1 } },
    );
    const rank = (listing: SupplierListingDocument) =>
      (listing.title ? 0 : 100) +
      SIDE_ORDER.indexOf(listing.printSide ?? '1 side') * 10 +
      parseListingName(listing.sourceName).sideRank;

    for (const group of groups) {
      const best = listings.filter((listing) => listing.groupId === group._id).sort((a, b) => rank(a) - rank(b))[0];
      const title = best?.title ? cleanTitle(best.title) : '';

      if (title && title !== group.title) {
        // eslint-disable-next-line no-await-in-loop
        await this.groupRepository.updateOne({ _id: group._id }, { title });
      }
    }
  }

  private async assignGroups(): Promise<number> {
    const loose = await this.listingRepository.findAll({
      source: NEXUS_SOURCE,
      status: SupplierListingStatus.Active,
      $or: [{ groupId: null }, { groupId: { $exists: false } }, { groupId: '' }],
    });
    let createdGroups = 0;

    for (const listing of loose) {
      // eslint-disable-next-line no-await-in-loop
      let group: SupplierGroupDocument | null = await this.groupRepository.findOne({
        groupKey: listing.groupKey,
        manual: false,
      });

      if (!group) {
        createdGroups++;
        // eslint-disable-next-line no-await-in-loop
        group = await this.groupRepository.create<SupplierGroupDocument>({
          groupKey: listing.groupKey,
          title: cleanTitle(listing.title) || 'Untitled product',
          status: SupplierGroupStatus.Draft,
        });
      } else if (!group.titleEdited && listing.title && (!group.title || group.title === 'Untitled product')) {
        // eslint-disable-next-line no-await-in-loop
        await this.groupRepository.updateOne({ _id: group._id }, { title: cleanTitle(listing.title) });
      }

      // eslint-disable-next-line no-await-in-loop
      await this.listingRepository.updateOne({ _id: listing._id }, { groupId: group._id });
    }

    return createdGroups;
  }

  private async refreshComboPrices(listings: SupplierListingDocument[], force = false): Promise<void> {
    const staleBefore = Date.now() - COMBO_PRICE_MAX_AGE_MS;
    const targets = listings.filter(
      (listing) =>
        listing.status === SupplierListingStatus.Active &&
        (force || !listing.comboPricesAt || new Date(listing.comboPricesAt).getTime() < staleBefore),
    );

    for (const listing of targets) {
      const combos = Object.entries(listing.saleable ?? {}).flatMap(([colorId, sizeIds]) =>
        sizeIds.map((sizeId) => ({ colorId: Number(colorId), sizeId })),
      );
      // eslint-disable-next-line no-await-in-loop
      const prices = await mapWithLimit(combos, REQUEST_CONCURRENCY, async (combo) => {
        try {
          return { ...combo, priceCny: (await nexusComboPrice(listing.sourceId, combo.colorId, combo.sizeId)) ?? listing.priceCny };
        } catch {
          return { ...combo, priceCny: listing.priceCny };
        }
      });
      // eslint-disable-next-line no-await-in-loop
      await this.listingRepository.updateOne(
        { _id: listing._id },
        { comboPrices: prices, comboPricesAt: new Date() },
      );
    }
  }

  private detectChanges(group: SupplierGroupDocument, listings: SupplierListingDocument[]): string[] {
    const changes: string[] = [];
    const byId = new Map(listings.map((listing) => [listing._id, listing]));
    const factoryOf = new Map(group.skuMap.map((entry) => [entry.listingId, entry.sku.split('-').pop() ?? '']));

    for (const listingId of new Set(group.skuMap.map((entry) => entry.listingId))) {
      const listing = byId.get(listingId);

      if (!listing || listing.status === SupplierListingStatus.Removed) {
        changes.push(`Factory ${factoryOf.get(listingId)}: source listing removed`);
      }
    }

    let up = 0;
    let down = 0;
    let stopped = 0;

    for (const entry of group.skuMap) {
      const listing = byId.get(entry.listingId);

      if (!listing || listing.status === SupplierListingStatus.Removed) continue;

      if (!(listing.saleable[String(entry.colorId)] ?? []).includes(entry.sizeId)) {
        stopped++;
        continue;
      }

      const before = group.pushedPrices[`${entry.listingId}:${entry.colorId}:${entry.sizeId}`];
      const now = listing.comboPrices.find((p) => p.colorId === entry.colorId && p.sizeId === entry.sizeId)?.priceCny;

      if (before && now && now > before) up++;
      if (before && now && now < before) down++;
    }

    if (up) changes.push(`${up} option(s) cost more at the source`);
    if (down) changes.push(`${down} option(s) cost less at the source`);
    if (stopped) changes.push(`${stopped} option(s) stopped selling`);

    const known = new Set([...(group.pushedListingIds ?? []), ...factoryOf.keys()]);
    const newListings = listings.filter(
      (listing) => listing.status === SupplierListingStatus.Active && !known.has(listing._id),
    );

    if (newListings.length) changes.push(`${newListings.length} new source listing(s) in this group`);

    return changes;
  }

  // ================= Groups =================

  async getFactories(): Promise<SupplierFactory[]> {
    const factories = await this.factoryRepository.findAll({ source: NEXUS_SOURCE }, { sort: { code: 1 } });
    const counts = await this.listingRepository.raw<{ _id: string; count: number }>([
      { $match: { source: NEXUS_SOURCE, status: SupplierListingStatus.Active } },
      { $group: { _id: '$factoryId', count: { $sum: 1 } } },
    ]);
    const countOf = new Map(counts.map((row) => [row._id, row.count]));

    return factories
      .map((factory) => ({
        _id: factory._id,
        code: factory.code,
        state: factory.state,
        label: factoryLabel(factory),
        shipFrom: factoryShipFrom(factory),
        listingCount: countOf.get(factory._id) ?? 0,
      }))
      .sort((a, b) => Number(a.code.slice(1)) - Number(b.code.slice(1)));
  }

  async getGroups(query: GetSupplierGroups): Promise<{ data: SupplierGroup[]; total: number }> {
    const filter: Record<string, unknown> = {};

    if (query.status) filter.status = query.status;
    if (query.hasChanges === 'true') filter['changes.0'] = { $exists: true };
    if (query.search) filter.title = { $regex: query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };

    const { data, total } = await this.groupRepository.findAllAndCount(filter, {
      sort: { updatedAt: -1 },
      paging: { limit: query.limit, skip: (query.page - 1) * query.limit },
    });
    const listings = await this.listingRepository.findAll(
      { groupId: { $in: data.map((group) => group._id) }, status: SupplierListingStatus.Active },
      { select: { groupId: 1, factoryId: 1, priceCny: 1, images: 1, issues: 1, title: 1, categoryPath: 1 } },
    );
    const suggester = await this.loadSuggester();
    const sameTitle = await this.groupRepository.raw<{ _id: string; count: number }>([
      { $match: { deletedAt: { $exists: false }, title: { $in: data.map((group) => group.title) } } },
      { $group: { _id: '$title', count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ]);
    const duplicated = new Set(sameTitle.map((row) => row._id));

    return {
      total,
      data: data.map((group) => {
        const view = this.toGroupView(
          group,
          listings.filter((listing) => listing.groupId === group._id),
          suggester,
        );

        if (duplicated.has(group.title)) view.issues.push('Another group has the same title — rename to tell them apart');

        return view;
      }),
    };
  }

  private async loadSuggester(): Promise<CategorySuggester> {
    const categories = await this.categoryRepository.findAll({}, { select: { name: 1, parentId: 1 } });

    return new CategorySuggester(categories as CategoryLite[]);
  }

  private suggestFor(group: SupplierGroupDocument, listings: SupplierListingDocument[], suggester: CategorySuggester) {
    return suggester.suggest(group.title, [...new Set(listings.flatMap((listing) => listing.categoryPath ?? []))]);
  }

  private toGroupView(
    group: SupplierGroupDocument,
    listings: SupplierListingDocument[],
    suggester: CategorySuggester,
  ): SupplierGroup {
    const prices = listings.map((listing) => sellPrice(listing.priceCny));
    const issues = [...new Set(listings.flatMap((listing) => listing.issues ?? []))];

    if (hasCjk(group.title)) issues.unshift('Title has Chinese text');
    if (!listings.length) issues.unshift('No active source listing');

    return {
      _id: group._id,
      title: group.title,
      status: group.status,
      categoryId: group.categoryId,
      suggestedCategory: this.suggestFor(group, listings, suggester),
      providerId: group.providerId,
      productId: group.productId,
      listingCount: listings.length,
      factoryCount: new Set(listings.map((listing) => listing.factoryId)).size,
      minPriceUsd: prices.length ? Math.min(...prices) : 0,
      maxPriceUsd: prices.length ? Math.max(...prices) : 0,
      image: listings.find((listing) => listing.images?.length)?.images[0]?.url,
      issues,
      changes: group.changes ?? [],
      manual: group.manual,
      lastPushedAt: group.lastPushedAt,
      updatedAt: group.updatedAt,
    };
  }

  async getGroup(id: string): Promise<SupplierGroupDetail> {
    const group = await this.groupRepository.findOneById(id);

    if (!group) throw new NotFoundException('Group not found');

    const listings = await this.listingRepository.findAll({ groupId: id });
    const built = await this.buildProduct(group, listings);
    const factoryById = new Map(built.factories.map((factory) => [factory._id, factory]));
    const allFactories = await this.factoryRepository.findAll({
      _id: { $in: [...new Set(listings.map((listing) => listing.factoryId))] },
    });
    allFactories.forEach((factory) => factoryById.set(factory._id, factory));

    const listingViews: SupplierListing[] = listings.map((listing) => {
      const factory = factoryById.get(listing.factoryId);

      return {
        _id: listing._id,
        factoryId: listing.factoryId,
        factoryLabel: factory ? factoryLabel(factory) : '?',
        title: listing.title || '(no English title yet)',
        printSide: listing.printSide,
        colors: listing.colors.map((color) => color.name),
        sizes: listing.sizes.map((size) => this.sizeLabel(listing, size.name)),
        priceCny: listing.priceCny,
        priceUsd: sellPrice(listing.priceCny),
        rate24h: listing.rate24h,
        productionDays: listing.productionDays ?? null,
        status: listing.status,
        image: listing.images?.[0]?.url,
        hasComboPrices: !!listing.comboPricesAt,
        issues: listing.issues ?? [],
      };
    });

    return {
      ...this.toGroupView(
        group,
        listings.filter((listing) => listing.status === SupplierListingStatus.Active),
        await this.loadSuggester(),
      ),
      listings: listingViews,
      preview: built.preview,
    };
  }

  async refreshGroupPrices(id: string): Promise<SupplierGroupDetail> {
    const listings = await this.listingRepository.findAll({ groupId: id });
    await this.refreshComboPrices(listings, true);

    return this.getGroup(id);
  }

  async updateGroup(id: string, dto: UpdateSupplierGroup): Promise<SupplierGroup> {
    const group = await this.groupRepository.findOneById(id);

    if (!group) throw new NotFoundException('Group not found');

    if (dto.title && hasCjk(dto.title)) throw new BadRequestException('Title must be in English');

    const update: Record<string, unknown> = {};

    if (dto.title) Object.assign(update, { title: dto.title, titleEdited: true });
    if (dto.categoryId) update.categoryId = dto.categoryId;
    if (dto.providerId) update.providerId = dto.providerId;
    if (dto.status) update.status = dto.status;

    await this.groupRepository.updateOne({ _id: id }, update);

    return this.toGroupView(
      { ...group, ...update } as SupplierGroupDocument,
      await this.listingRepository.findAll({ groupId: id, status: SupplierListingStatus.Active }),
      await this.loadSuggester(),
    );
  }

  // Áp category gợi ý cho nhiều nhóm; category gợi ý chưa có thì tạo mới (một lần cho mỗi tên)
  async applyCategories(
    dto: ApplySupplierCategories,
  ): Promise<{ updated: number; skipped: number; createdCategories: string[] }> {
    const filter: Record<string, unknown> = dto.groupIds?.length
      ? { _id: { $in: dto.groupIds } }
      : { status: SupplierGroupStatus.Draft, productId: { $in: [null, ''] } };

    if (!dto.overwrite) filter.categoryId = { $in: [null, ''] };

    const groups = await this.groupRepository.findAll(filter);
    const listings = await this.listingRepository.findAll(
      { groupId: { $in: groups.map((group) => group._id) }, status: SupplierListingStatus.Active },
      { select: { groupId: 1, categoryPath: 1 } },
    );
    const suggester = await this.loadSuggester();
    const createdIds = new Map<string, string>();
    const createdCategories: string[] = [];
    let updated = 0;

    for (const group of groups) {
      const suggestion = this.suggestFor(
        group,
        listings.filter((listing) => listing.groupId === group._id),
        suggester,
      );

      if (!suggestion) continue;

      let categoryId = suggestion.categoryId ?? createdIds.get(suggestion.name.toLowerCase());

      if (!categoryId) {
        const existing = await this.categoryRepository.findOne({ name: suggestion.name });
        const category =
          existing ??
          (await this.categoryRepository.create({
            name: suggestion.name,
            code: await this.uniqueCategoryCode(suggestion.name),
            ...(suggestion.parentId ? { parentId: suggestion.parentId } : {}),
          }));

        if (!category) continue;
        if (!existing) createdCategories.push(suggestion.path);
        categoryId = category._id;
        createdIds.set(suggestion.name.toLowerCase(), categoryId);
      }

      if (categoryId === group.categoryId) continue;

      await this.groupRepository.updateOne({ _id: group._id }, { categoryId });
      updated += 1;
    }

    this.logger.info({
      message: JSON.stringify({ action: 'supplierApplyCategories', updated, createdCategories }),
    });

    return { updated, skipped: groups.length - updated, createdCategories };
  }

  private async uniqueCategoryCode(name: string): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const code = categoryCode(name);

      if (!(await this.categoryRepository.findOne({ code }))) return code;
    }

    throw new BadRequestException('Could not generate a unique category code');
  }

  async mergeGroups(dto: MergeSupplierGroups): Promise<SupplierGroup> {
    const groups = await this.groupRepository.findAll({ _id: { $in: dto.groupIds } });

    if (groups.length !== dto.groupIds.length) throw new NotFoundException('Group not found');

    // Giữ nhóm đã đẩy lên catalog (nếu có) làm nhóm đích để không mất liên kết sản phẩm
    const target = groups.find((group) => group.productId) ?? groups[0];

    if (groups.filter((group) => group.productId).length > 1) {
      throw new BadRequestException('Cannot merge two groups that are both on the catalog');
    }

    const others = groups.filter((group) => group._id !== target._id);
    await this.listingRepository.updateMany(
      { groupId: { $in: others.map((group) => group._id) } },
      { groupId: target._id },
    );
    await this.groupRepository.softDeleteMany({ _id: { $in: others.map((group) => group._id) } });
    await this.groupRepository.updateOne({ _id: target._id }, { manual: true });

    return this.toGroupView(
      { ...target, manual: true } as SupplierGroupDocument,
      await this.listingRepository.findAll({ groupId: target._id, status: SupplierListingStatus.Active }),
      await this.loadSuggester(),
    );
  }

  async splitGroup(id: string, dto: SplitSupplierGroup): Promise<SupplierGroup> {
    const group = await this.groupRepository.findOneById(id);

    if (!group) throw new NotFoundException('Group not found');

    const listings = await this.listingRepository.findAll({ _id: { $in: dto.listingIds }, groupId: id });

    if (listings.length !== dto.listingIds.length) throw new BadRequestException('Listing is not in this group');

    const remaining = await this.listingRepository.getTotal({ groupId: id, _id: { $nin: dto.listingIds } });

    if (!remaining) throw new BadRequestException('Cannot move every listing out of the group');

    const created = await this.groupRepository.create({
      groupKey: `${group.groupKey}#${myNanoid(6)}`,
      title: cleanTitle(listings[0].title) || group.title,
      status: SupplierGroupStatus.Draft,
      manual: true,
    });
    await this.listingRepository.updateMany({ _id: { $in: dto.listingIds } }, { groupId: created._id });
    await this.groupRepository.updateOne({ _id: id }, { manual: true });

    return this.toGroupView(created, listings, await this.loadSuggester());
  }

  // ================= Build product =================

  private sizeLabel(listing: Pick<SupplierListingEntity, 'sizes' | 'nameSize'>, size: string): string {
    return normalizeSize(listing.sizes.length === 1 && isGenericSize(size) && listing.nameSize ? listing.nameSize : size);
  }

  private async buildProduct(group: SupplierGroupDocument, allListings: SupplierListingDocument[]): Promise<BuiltProduct> {
    const listings = allListings.filter(
      (listing) => listing.status === SupplierListingStatus.Active && listing.detailAt && listing.factoryId,
    );
    const warnings: string[] = [];

    if (allListings.some((listing) => listing.status === SupplierListingStatus.Active && !listing.detailAt)) {
      warnings.push('Some listings have no details yet — run Sync again');
    }

    const factoryDocs = await this.factoryRepository.findAll({
      _id: { $in: [...new Set(listings.map((listing) => listing.factoryId))] },
    });
    const bestRate = (factoryId: string) =>
      Math.max(-1, ...listings.filter((l) => l.factoryId === factoryId).map((l) => l.rate24h ?? -1));
    // Xưởng CA đứng đầu (mặc định), rồi theo tỷ lệ giao 24h
    const factories = [...factoryDocs].sort((a, b) => {
      const ca = Number(b.state === 'CA') - Number(a.state === 'CA');

      return ca || bestRate(b._id) - bestRate(a._id) || Number(a.code.slice(1)) - Number(b.code.slice(1));
    });

    const hasSides = listings.some((listing) => listing.printSide);
    const sideOf = (listing: SupplierListingDocument) => listing.printSide ?? (hasSides ? '1 side' : null);
    const sideRank = (listing: SupplierListingDocument) => parseListingName(listing.sourceName).sideRank;

    const combosOf = (listing: SupplierListingDocument): Combo[] =>
      Object.entries(listing.saleable ?? {}).flatMap(([colorId, sizeIds]) =>
        sizeIds.flatMap((sizeId) => {
          const color = listing.colors.find((item) => item.id === Number(colorId));
          const size = listing.sizes.find((item) => item.id === sizeId);

          if (!color || !size) return [];

          const comboPrice = listing.comboPrices?.find((p) => p.colorId === Number(colorId) && p.sizeId === sizeId);

          return [
            {
              listing,
              colorId: Number(colorId),
              sizeId,
              color: color.name,
              size: this.sizeLabel(listing, size.name),
              priceCny: comboPrice?.priceCny || listing.priceCny,
              estimated: !comboPrice,
              itemCode: listing.items.find((item) => item.colorId === Number(colorId) && item.sizeId === sizeId)
                ?.itemCode,
            },
          ];
        }),
      );

    // factoryId → side → "color|size" → combo (giữ listing mặt trước / giá thấp hơn khi trùng)
    const table = new Map<string, Map<string | null, Map<string, Combo>>>();
    const duplicates = new Map<string, number>();

    for (const listing of [...listings].sort((a, b) => sideRank(a) - sideRank(b))) {
      const bySide = table.get(listing.factoryId) ?? new Map<string | null, Map<string, Combo>>();
      const side = sideOf(listing);
      const combos = bySide.get(side) ?? new Map<string, Combo>();

      for (const combo of combosOf(listing)) {
        const key = `${combo.color}|${combo.size}`;
        const current = combos.get(key);

        if (current && current.listing._id !== combo.listing._id) {
          // in mặt trước vs mặt sau (cùng "1 side") là bình thường → giữ mặt trước; trùng thật mới cảnh báo
          if (sideRank(current.listing) === sideRank(combo.listing)) {
            duplicates.set(listing.factoryId, (duplicates.get(listing.factoryId) ?? 0) + 1);
          }

          if (sideRank(combo.listing) > sideRank(current.listing) || combo.priceCny >= current.priceCny) continue;
        }

        combos.set(key, combo);
      }

      bySide.set(side, combos);
      table.set(listing.factoryId, bySide);
    }

    duplicates.forEach((count, factoryId) => {
      const code = factories.find((factory) => factory._id === factoryId)?.code ?? factoryId;
      warnings.push(`${count} duplicate color/size options at ${code} — kept the cheaper listing`);
    });

    const sidesPresent = SIDE_ORDER.filter((side) => [...table.values()].some((bySide) => bySide.has(side)));
    const variants: BuiltProduct['variants'] = [];
    const map: BuiltProduct['map'] = [];
    const deltas = new Map<string, number[]>();
    const factoryInfo: ProductFactoryInfo[] = [];
    const previewFactories: SupplierPreview['factories'] = [];
    const previewVariants: SupplierPreview['variants'] = [];

    for (const factory of factories) {
      const bySide = table.get(factory._id);

      if (!bySide) continue;

      const label = factoryLabel(factory);
      const baseSide = hasSides ? (SIDE_ORDER.find((side) => bySide.has(side)) ?? null) : null;
      const base = bySide.get(baseSide);

      if (!base?.size) continue;

      const factoryListings = listings.filter((listing) => listing.factoryId === factory._id);
      const rate = bestRate(factory._id) >= 0 ? bestRate(factory._id) : null;
      const days = factoryListings.map((listing) => listing.productionDays).filter(Boolean) as Array<[number, number]>;
      const productionDays = days.length
        ? `${Math.min(...days.map((d) => d[0]))}-${Math.max(...days.map((d) => d[1]))}`
        : '';

      const shipFrom = factoryShipFrom(factory);

      factoryInfo.push({ name: label, rate24h: rate, productionDays, ...(shipFrom ? { shipFrom } : {}) });
      previewFactories.push({
        label,
        shipFrom,
        rate24h: rate,
        productionDays,
        sides: hasSides ? SIDE_ORDER.filter((side) => bySide.has(side)) : [],
      });

      if (hasSides && baseSide !== sidesPresent[0]) {
        warnings.push(`${label} has no "${sidesPresent[0]}" option — its cheapest print side is "${baseSide}"`);
      }

      for (const side of sidesPresent) {
        if (hasSides && !bySide.has(side)) warnings.push(`${label} does not offer "${side}"`);
      }

      for (const combo of base.values()) {
        const options = [combo.color, combo.size, label];
        variants.push({
          options,
          price: sellPrice(combo.priceCny),
          providerPrice: cnyToUsd(combo.priceCny),
          providerSku: combo.itemCode,
        });
        previewVariants.push({
          sku: buildPublicSku('{TYPE}', combo.color, combo.size, label),
          options,
          price: sellPrice(combo.priceCny),
          providerPrice: cnyToUsd(combo.priceCny),
          rate24h: rate,
          estimated: combo.estimated,
        });
      }

      for (const [side, combos] of bySide) {
        for (const combo of combos.values()) {
          map.push({
            printSide: side,
            listingId: combo.listing._id,
            sourceId: combo.listing.sourceId,
            colorId: combo.colorId,
            sizeId: combo.sizeId,
            itemCode: combo.itemCode,
            priceCny: combo.priceCny,
            color: combo.color,
            size: combo.size,
            factory: label,
          });

          const baseCombo = base.get(`${combo.color}|${combo.size}`);

          if (side !== baseSide && side && baseCombo) {
            deltas.set(side, [...(deltas.get(side) ?? []), combo.priceCny - baseCombo.priceCny]);
          }
        }
      }
    }

    // Phí thêm theo mặt in = chênh lệch lớn nhất giữa các xưởng (không âm)
    const printSides = hasSides
      ? sidesPresent.map((side, index) => ({
          name: side,
          priceDelta: index === 0 ? 0 : Math.max(0, Math.ceil((Math.max(0, ...(deltas.get(side) ?? [0])) / SUPPLIER_CNY_PER_USD) * 100) / 100),
        }))
      : [];

    // Mặc định = xưởng đầu tiên (CA ưu tiên)
    const defaultFactory = factories.find((factory) => table.has(factory._id));
    const defaultSideMap = defaultFactory ? table.get(defaultFactory._id) : undefined;
    const defaultListings = [
      ...new Map(
        [...(defaultSideMap?.get(hasSides ? (SIDE_ORDER.find((side) => defaultSideMap.has(side)) ?? null) : null)?.values() ?? [])].map(
          (combo) => [combo.listing._id, combo.listing],
        ),
      ).values(),
    ];
    const lead = defaultListings[0] as SupplierListingDocument | undefined;

    const sellerCny = defaultListings.map((listing) => listing.shipBySellerCny).filter((fee): fee is number => fee !== null && fee !== undefined);
    const shipBySellerUsd = sellerCny.length ? cnyToUsd(Math.min(...sellerCny)) : null;
    const shippingMethods = [
      { name: ProductShippingMethod.CustomerLabel, shippingFee: 0 },
      ...(shipBySellerUsd === null ? [] : [{ name: ProductShippingMethod.FactoryLabel, shippingFee: shipBySellerUsd }]),
    ];

    const description = lead
      ? [
          lead.description,
          lead.material ? `<p><strong>Material:</strong> ${toEnglish(lead.material).text}</p>` : '',
          lead.technology ? `<p><strong>Printing:</strong> ${toEnglish(lead.technology).text}</p>` : '',
        ].join('')
      : '';
    // Lấy listing có nhiều vùng in nhất (2 mặt/tay áo) — ưu tiên cùng xưởng với listing chính
    const specSource = [...listings].sort(
      (a, b) =>
        (b.printSpecs?.length ?? 0) - (a.printSpecs?.length ?? 0) ||
        Number(b.factoryId === lead?.factoryId) - Number(a.factoryId === lead?.factoryId),
    )[0];
    const printGuide = specSource?.printSpecs?.length
      ? [
          '<p><strong>Print file size</strong></p>',
          ...specSource.printSpecs.map((spec) => {
            const range = (pair: number[]) => (pair[0] === pair[1] ? `${pair[0]}` : `${pair[0]}–${pair[1]}`);

            return `<p>${spec.view}: ${range(spec.widthPx)} × ${range(spec.heightPx)} px @ ${spec.dpi} DPI</p>`;
          }),
          '<p>PNG with transparent background. Larger sizes use the larger file.</p>',
        ].join('')
      : '';

    // Ảnh: listing mặc định trước, thiếu thì lấy thêm từ xưởng khác
    const imageSources: Array<{ url: string; color: string }> = [];
    const seenImages = new Set<string>();
    const pushImages = (listing: SupplierListingDocument) => {
      for (const image of listing.images ?? []) {
        if (imageSources.length >= MAX_PRODUCT_IMAGES || seenImages.has(image.url)) continue;
        if (!isNexusImage(image.url)) continue;

        seenImages.add(image.url);
        imageSources.push({
          url: image.url,
          color: image.colorId ? (listing.colors.find((color) => color.id === image.colorId)?.name ?? '') : '',
        });
      }
    };
    defaultListings.forEach(pushImages);
    listings.forEach(pushImages);

    const allDays = factoryInfo
      .map((info) => info.productionDays?.split('-').map(Number))
      .filter((pair): pair is number[] => !!pair && pair.length === 2 && pair.every(Number.isFinite));
    const productionDays: [number, number] = allDays.length
      ? [Math.min(...allDays.map((d) => d[0])), Math.max(...allDays.map((d) => d[1]))]
      : [1, 3];
    const shippingDays: [number, number] = lead?.shippingDays ?? [3, 5];

    warnings.push(...new Set(listings.flatMap((listing) => listing.issues ?? [])));

    if (hasCjk(group.title)) warnings.unshift('Title has Chinese text — edit it before pushing');

    return {
      preview: {
        optionNames: ['Color', 'Size', FACTORY_OPTION_NAME],
        variants: previewVariants,
        printSides,
        shippingMethods,
        factories: previewFactories,
        description,
        sizeGuide: lead?.sizeGuide ?? '',
        printGuide,
        images: imageSources,
        warnings: [...new Set(warnings)],
      },
      factories,
      variants,
      map,
      imageSources,
      printSpecs: specSource?.printSpecs ?? [],
      productionDays,
      shippingDays,
      shipBySellerUsd,
      factoryInfo,
    };
  }

  // ================= Push to catalog =================

  async pushGroup(
    id: string,
    dto: PushSupplierGroup,
    user: UserDocument,
  ): Promise<{ productId: string; created: boolean; variantCount: number; warnings: string[] }> {
    const group = await this.groupRepository.findOneById(id);

    if (!group) throw new NotFoundException('Group not found');
    if (group.status === SupplierGroupStatus.Ignored) throw new BadRequestException('Group is ignored');
    if (hasCjk(group.title) || group.title.trim().length < 3) {
      throw new BadRequestException('Give the group an English title first');
    }

    const [category, provider] = await Promise.all([
      this.categoryRepository.findOneById(dto.categoryId),
      this.providerRepository.findOneById(dto.providerId),
    ]);

    if (!category) throw new BadRequestException('Category not found');
    if (!provider) throw new BadRequestException('Provider not found');

    let listings = await this.listingRepository.findAll({ groupId: id });
    await this.refreshComboPrices(listings);
    listings = await this.listingRepository.findAll({ groupId: id });

    const built = await this.buildProduct(group, listings);

    if (!built.variants.length) throw new BadRequestException('No sellable option in this group');

    const designTemplates = await this.ensureDesignTemplates(group, built.printSpecs, user);
    const printGuide = built.preview.printGuide + this.designTemplatesHtml(designTemplates);

    const existing = group.productId ? await this.productRepository.findOneById(group.productId) : null;
    const modifiers = {
      printSide: built.preview.printSides,
      printType: existing?.modifiers?.printType ?? [],
      shippingMethod: built.preview.shippingMethods,
    };
    const variantInput = built.variants.map((variant) => ({
      providerId: dto.providerId,
      options: variant.options,
      price: variant.price,
      providerPrice: variant.providerPrice,
      providerSku: variant.providerSku,
      quantity: null,
      shippingFee: 0,
      extraItemFee: 0,
      status: Status.Active,
    }));
    const shippingFee = built.shipBySellerUsd ?? 0;

    let productId: string;
    let created = false;

    if (existing) {
      // Cập nhật: giữ tên / mô tả / ảnh / category do HasaPrint sửa; đổi biến thể, giá, mặt in, ship, xưởng, size/print guide
      const current = await this.productVariantRepository.findAll({ productId: existing._id, providerId: dto.providerId });
      const byOptions = new Map(current.map((variant) => [variant.options.join('|'), variant]));
      const updateDto: UpdateProductDto = {
        title: existing.title,
        code: existing.code,
        description: existing.description,
        // Size/Print Guide là dữ liệu kỹ thuật của nguồn → làm mới
        sizeGuide: built.preview.sizeGuide || existing.sizeGuide,
        printGuide: printGuide || existing.printGuide,
        importantNotes: existing.importantNotes,
        saleMaterials: existing.saleMaterials,
        warehouseInfo: existing.warehouseInfo,
        categoryId: existing.categoryId,
        imageIds: existing.imageIds,
        productionTimeStart: built.productionDays[0],
        productionTimeEnd: built.productionDays[1],
        shippingTimeStart: existing.shippingTimeStart,
        shippingTimeEnd: existing.shippingTimeEnd,
        shippingFee,
        extraItemFee: existing.extraItemFee,
        labelFee: existing.labelFee,
        handlingFee: existing.handlingFee,
        optionNames: built.preview.optionNames,
        providers: [
          {
            providerId: dto.providerId,
            variants: variantInput.map((variant) => {
              const match = byOptions.get(variant.options.join('|'));

              return match ? { ...variant, id: match._id, isUpdated: true } : variant;
            }),
          },
        ],
        country: existing.country,
        productType: existing.productType,
        modifiers,
        factoryInfo: built.factoryInfo,
      };
      await this.productService.updateProduct(existing._id, updateDto, user);
      productId = existing._id;
    } else {
      const imported = await this.importImages(built.imageSources, user);

      if (imported.length < 2) throw new BadRequestException('Could not import at least 2 product images');

      const createDto: CreateProductDto = {
        title: group.title,
        code: myNanoid(12).toUpperCase(),
        description: built.preview.description || `<p>${group.title}</p>`,
        sizeGuide: built.preview.sizeGuide || undefined,
        printGuide: printGuide || undefined,
        categoryId: dto.categoryId,
        imageIds: imported.map((image) => image.id),
        imageColors: imported.map((image) => ({ imageId: image.id, color: image.color })),
        productionTimeStart: built.productionDays[0],
        productionTimeEnd: built.productionDays[1],
        shippingTimeStart: built.shippingDays[0],
        shippingTimeEnd: built.shippingDays[1],
        shippingFee,
        extraItemFee: 0,
        labelFee: 0.5,
        handlingFee: 0,
        optionNames: built.preview.optionNames,
        providers: [{ providerId: dto.providerId, variants: variantInput }],
        country: 'United States',
        productType:
          guessProductType(category.name, group.title, ...listings.flatMap((listing) => listing.categoryPath)) ??
          ProductType.Other,
        modifiers,
        factoryInfo: built.factoryInfo,
      };
      const product = await this.productService.createProduct(createDto, user);
      productId = product._id;
      created = true;
      // Sản phẩm mới để ẩn — SuperAdmin xem lại rồi tự bật hiển thị ở Product Manager
      await this.productRepository.updateOne({ _id: productId }, { isHidden: true });
      await this.redisCacheService.deleteKey(`product:${productId}`);
    }

    const product = await this.productRepository.findOneById(productId);
    const typeCode = product?.typeCode ?? '';
    const skuMap: SupplierSkuMapEntry[] = built.map.map(({ color, size, factory, ...entry }) => ({
      ...entry,
      sku: typeCode ? buildPublicSku(typeCode, color, size, factory) : '',
    }));
    const pushedPrices = Object.fromEntries(
      built.map.map((entry) => [`${entry.listingId}:${entry.colorId}:${entry.sizeId}`, entry.priceCny]),
    );

    await this.groupRepository.updateOne(
      { _id: id },
      {
        status: SupplierGroupStatus.Published,
        productId,
        categoryId: dto.categoryId,
        providerId: dto.providerId,
        skuMap,
        pushedPrices,
        pushedListingIds: listings.map((listing) => listing._id),
        designTemplates,
        changes: [],
        lastPushedAt: new Date(),
      },
    );

    return { productId, created, variantCount: built.variants.length, warnings: built.preview.warnings };
  }

  // File mẫu thiết kế: PNG nền trong suốt đúng kích thước in lớn nhất của từng mặt, gắn DPI. Không có file nào
  // của nguồn — dựng mới từ thông số px/DPI. Dùng lại file đã tải nếu thông số không đổi.
  private async ensureDesignTemplates(
    group: SupplierGroupDocument,
    specs: SupplierPrintSpec[],
    user: UserDocument,
  ): Promise<SupplierDesignTemplate[]> {
    const templates: SupplierDesignTemplate[] = [];

    for (const spec of specs) {
      const widthPx = spec.widthPx[1];
      const heightPx = spec.heightPx[1];

      if (Math.max(widthPx, heightPx) > MAX_TEMPLATE_PX || Math.min(widthPx, heightPx) < MIN_TEMPLATE_PX) continue;

      const reuse = (group.designTemplates ?? []).find(
        (item) =>
          item.view === spec.view && item.widthPx === widthPx && item.heightPx === heightPx && item.dpi === spec.dpi,
      );

      if (reuse?.guideUrl) {
        templates.push({ view: reuse.view, widthPx, heightPx, dpi: reuse.dpi, guideUrl: reuse.guideUrl });
        continue;
      }

      try {
        const slug = spec.view.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const upload = async (buffer: Buffer, name: string): Promise<string> => {
          const file: IFile = {
            encoding: '7bit',
            buffer,
            fieldname: 'file',
            mimetype: 'image/png',
            originalname: `${name}.png`,
            size: buffer.byteLength,
          };

          return (await this.uploadService.uploadImage(ImageType.Mockup, file, user)).url ?? '';
        };
        const guide = await sharp(Buffer.from(this.templateGuideSvg(spec.view, widthPx, heightPx, spec.dpi)))
          .png()
          .toBuffer();
        const buffer = await sharp({
          create: { width: widthPx, height: heightPx, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
        })
          .composite([{ input: guide }])
          .withMetadata({ density: spec.dpi })
          .png({ compressionLevel: 9 })
          .toBuffer();
        const guideUrl = await upload(buffer, `hs-template-${slug}-${widthPx}x${heightPx}-guide`);

        if (guideUrl) templates.push({ view: spec.view, widthPx, heightPx, dpi: spec.dpi, guideUrl });
      } catch (error) {
        this.logger.info({ message: `Supplier design template failed: ${(error as Error).message}` });
      }
    }

    return templates;
  }

  // Lớp canh hình: viền khổ in, vùng an toàn (5%) nét đứt, đường tâm, nhãn kích thước — nền trong suốt
  private templateGuideSvg(view: string, width: number, height: number, dpi: number): string {
    const unit = Math.max(2, Math.round(Math.min(width, height) / 400));
    const inset = Math.round(Math.min(width, height) * 0.05);
    const font = Math.round(Math.min(width, height) / 32);
    const label = `${view.toUpperCase()} · ${width} × ${height} px · ${dpi} DPI`;
    const note = 'Design inside the dashed line · delete this guide before export';

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">`,
      `<rect x="${unit}" y="${unit}" width="${width - unit * 2}" height="${height - unit * 2}" fill="none" stroke="#0071E3" stroke-width="${unit * 2}"/>`,
      `<rect x="${inset}" y="${inset}" width="${width - inset * 2}" height="${height - inset * 2}" fill="none" stroke="#34C759" stroke-width="${unit * 2}" stroke-dasharray="${unit * 12} ${unit * 8}"/>`,
      `<line x1="${width / 2}" y1="0" x2="${width / 2}" y2="${height}" stroke="#8E8E93" stroke-width="${unit}" stroke-dasharray="${unit * 6} ${unit * 6}"/>`,
      `<line x1="0" y1="${height / 2}" x2="${width}" y2="${height / 2}" stroke="#8E8E93" stroke-width="${unit}" stroke-dasharray="${unit * 6} ${unit * 6}"/>`,
      `<text x="${width / 2}" y="${inset + font * 1.6}" font-family="Arial, Helvetica, sans-serif" font-size="${font}" font-weight="700" fill="#0071E3" text-anchor="middle">${label}</text>`,
      `<text x="${width / 2}" y="${inset + font * 2.9}" font-family="Arial, Helvetica, sans-serif" font-size="${Math.round(font * 0.6)}" fill="#636366" text-anchor="middle">${note}</text>`,
      '</svg>',
    ].join('');
  }

  private designTemplatesHtml(templates: SupplierDesignTemplate[]): string {
    if (!templates.length) return '';

    return [
      '<p><strong>Design templates</strong></p>',
      ...templates.map(
        (item) =>
          `<p><a href="${item.guideUrl}" target="_blank" rel="noopener noreferrer">${item.view} — ${item.widthPx} × ${item.heightPx} px PNG (${item.dpi} DPI)</a></p>`,
      ),
      '<p>Place your artwork inside the dashed safe area, then hide the guide lines and export a transparent PNG at the same size.</p>',
    ].join('');
  }

  // ================= Bulk push =================

  async getPushStatus(): Promise<SupplierPushStatus> {
    const raw = await this.redisCacheService.getKey(PUSH_STATUS_KEY);
    const status = raw ? (JSON.parse(raw) as SupplierPushStatus) : { running: false, done: 0, total: 0, results: [] };

    return { ...status, running: this.pushing };
  }

  private async setPushStatus(status: SupplierPushStatus): Promise<void> {
    await this.redisCacheService.setKey(PUSH_STATUS_KEY, JSON.stringify(status), SYNC_STATUS_TTL);
  }

  async startPushMany(dto: PushManySupplierGroups, user: UserDocument): Promise<SupplierPushStatus> {
    if (this.pushing) throw new BadRequestException('A bulk push is already running');
    if (!(await this.providerRepository.findOneById(dto.providerId))) throw new BadRequestException('Provider not found');

    const groupIds = [...new Set(dto.groupIds)];
    const status: SupplierPushStatus = {
      running: true,
      done: 0,
      total: groupIds.length,
      startedAt: new Date().toISOString(),
      results: [],
    };

    this.pushing = true;
    await this.setPushStatus(status);

    void this.runPushMany(groupIds, dto.providerId, user, status)
      .catch((error: Error) => {
        this.logger.info({ message: `Supplier bulk push failed: ${error.stack ?? error.message}` });
      })
      .finally(() => {
        this.pushing = false;
        void this.setPushStatus({ ...status, running: false, finishedAt: new Date().toISOString() }).catch(() => undefined);
      });

    return status;
  }

  // Lần lượt từng nhóm (ảnh + upload nặng, tránh dồn tải); lỗi của 1 nhóm không dừng cả đợt
  private async runPushMany(
    groupIds: string[],
    providerId: string,
    user: UserDocument,
    status: SupplierPushStatus,
  ): Promise<void> {
    for (const groupId of groupIds) {
      let group = await this.groupRepository.findOneById(groupId);
      const title = group?.title ?? groupId;

      try {
        if (!group) throw new NotFoundException('Group not found');

        if (!group.categoryId) {
          await this.applyCategories({ groupIds: [groupId] });
          group = await this.groupRepository.findOneById(groupId);
        }
        if (!group?.categoryId) throw new BadRequestException('No category — choose one first');

        const result = await this.pushGroup(groupId, { categoryId: group.categoryId, providerId }, user);
        status.results.push({ groupId, title, ok: true, created: result.created, productId: result.productId });
      } catch (error) {
        status.results.push({ groupId, title, ok: false, message: (error as Error).message });
      }

      status.done += 1;
      await this.setPushStatus(status);
    }

    this.logger.info({
      message: JSON.stringify({
        action: 'supplierBulkPushDone',
        total: status.total,
        failed: status.results.filter((result) => !result.ok).length,
      }),
    });
  }

  // Tải ảnh nguồn → vuông nền trắng, bỏ toàn bộ metadata, tên file mới → upload như ảnh sản phẩm thường
  private async importImages(
    sources: Array<{ url: string; color: string }>,
    user: UserDocument,
  ): Promise<Array<{ id: string; color: string }>> {
    const results = await mapWithLimit(sources, 3, async ({ url, color }) => {
      try {
        const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 30_000, maxContentLength: 50 * 1024 * 1024 });
        const { data: pixels, info } = await sharp(Buffer.from(resp.data as ArrayBuffer))
          .flatten({ background: '#ffffff' })
          .raw()
          .toBuffer({ resolveWithObject: true });
        const side = Math.min(3000, Math.max(1000, info.width, info.height));
        const buffer = await sharp(pixels, { raw: { width: info.width, height: info.height, channels: info.channels } })
          .resize({ width: side, height: side, fit: 'contain', background: '#ffffff' })
          .withMetadata({ density: 72 })
          .jpeg({ quality: 92 })
          .toBuffer();
        const file: IFile = {
          encoding: '7bit',
          buffer,
          fieldname: 'file',
          mimetype: 'image/jpeg',
          originalname: `hs-${myNanoid(12)}.jpg`,
          size: buffer.byteLength,
        };
        const image = await this.uploadService.uploadImage(ImageType.ProductImage, file, user);

        return { id: String(image._id), color: tidyOption(color) };
      } catch (error) {
        this.logger.info({ message: `Supplier image import failed: ${(error as Error).message}` });

        return null;
      }
    });

    return results.filter((result): result is { id: string; color: string } => result !== null);
  }
}
