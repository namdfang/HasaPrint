/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import crypto from 'crypto';
import type { ClientSession, FilterQuery } from 'mongoose';
import mongoose, { Model } from 'mongoose';
import type {
  CreateProductDto,
  CreateProductProvider,
  FindVariantsByHashDto,
  GetProductCategoryCountsDto,
  GetProductCategoryCountsResDto,
  GetProductsDto,
  GetProductsResDto,
  GetProductStatisticResDto,
  Product,
  UpdateProductDto,
  UpdateProductProvider,
} from 'shared';
import {
  buildPublicSku,
  FACTORY_OPTION_NAME,
  guessProductType,
  ImageType,
  PRODUCT_TYPE_ABBR,
  ProductType,
  ProviderType,
  RoleType,
  Status,
} from 'shared';
import { Logger } from 'winston';
import * as XLSX from 'xlsx';

import { ProductVariantRepository } from '@/modules/product-variant/product-variant.repository';
import type { UserDocument } from '@/modules/user/user.entity';
import { genCode, parseUrls, escapeRegExp, getAdminScope, getVisibleProductScope, isProductInScope } from '@/utils';
import { GUEST_VISIBLE_PRODUCTS_KEY, SystemConfigService } from '../system-config/system-config.service';

import { CategoryRepository } from '../category/category.repository';
import type { ProductVariantEntity } from '../product-variant/product-variant.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import type { ImageDocument } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { type ProductDocument, ProductEntity } from './product.entity';
import { ProductRepository } from './product.repository';
@Injectable()
export class ProductService {
  constructor(
    @InjectModel(ProductEntity.name)
    private productModel: Model<ProductDocument>,
    private productRepository: ProductRepository,
    private productVariantRepository: ProductVariantRepository,
    private imageRepository: ImageRepository,
    private providerRepository: ProviderRepository,
    private redisCacheService: RedisCacheService,
    private categoryRepository: CategoryRepository,
    private systemConfigService: SystemConfigService,
    @InjectConnection() private readonly connection: mongoose.Connection,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  // eslint-disable-next-line sonarjs/cognitive-complexity
  /** Bộ lọc dùng chung cho danh sách sản phẩm và đếm theo category: phạm vi user, category (gồm con/cháu), provider, search, hidden. */
  private async buildProductListFilter(
    params: Pick<GetProductsDto, 'search' | 'categoryId' | 'isHidden' | 'isBestseller' | 'providerId'>,
    user: UserDocument | undefined,
    scopes: { visibleProductScope: string[] | null; adminProductScope: string[] | null; guestProductIds: string[] | null },
  ): Promise<FilterQuery<ProductEntity>> {
    const { search, categoryId, isHidden, isBestseller, providerId } = params;
    const { visibleProductScope, adminProductScope, guestProductIds } = scopes;

    let filterQuery: FilterQuery<ProductEntity> = {
      deletedAt: {
        $exists: false,
      },
    };

    if (visibleProductScope) {
      filterQuery._id = { $in: visibleProductScope };
    }

    if (adminProductScope) {
      filterQuery._id = { $in: adminProductScope };
    }

    if (guestProductIds) {
      filterQuery._id = { $in: guestProductIds };
    }
    const regexSearch = {
      $regex: escapeRegExp(search),
      $options: 'i',
    };

    if (isBestseller) {
      filterQuery.isBestseller = true;
    }

    if (categoryId) {
      const category = await this.categoryRepository.findOne({ _id: categoryId });

      if (category) {
        const descendantIds = await this.categoryRepository.findDescendantIds(categoryId);
        filterQuery = { ...filterQuery, categoryId: { $in: [categoryId, ...descendantIds] } };
      }
    }

    // Provider role can only see their own
    if (user?.providerId) {
      filterQuery = {
        ...filterQuery,
        providers: {
          $elemMatch: {
            providerId: user.providerId,
          },
        },
      };
    }

    if (providerId) {
      filterQuery.$or = [{ $and: [{ providers: { $elemMatch: { providerId } } }] }];

      if (process.env.IS_PROD) {
        const provider = await this.providerRepository.findOneById(providerId);

        if (
          provider?.type === ProviderType.Stock &&
          [RoleType.SellerManager, RoleType.Seller].includes(user?.role?.name)
        ) {
          filterQuery.$or = [{ $and: [{ providers: { $elemMatch: { providerId } } }, { sellerId: user?._id }] }];
        }
      }
    } else if (process.env.IS_PROD && [RoleType.SellerManager, RoleType.Seller].includes(user?.role?.name)) {
      const providersStock = await this.providerRepository.findAll({ type: ProviderType.Stock });
      const providerIdsStock = providersStock.map((provider) => provider._id);
      filterQuery.$or = [
        {
          $and: [{ providers: { $elemMatch: { providerId: { $in: providerIdsStock } } } }, { sellerId: user?._id }],
        },
        {
          $and: [{ providers: { $elemMatch: { providerId: { $not: { $in: providerIdsStock } } } } }],
        },
      ];
    }

    if (search && isHidden !== undefined) {
      filterQuery.$and = [
        {
          $or: [{ title: regexSearch }],
        },
        isHidden
          ? { isHidden: true }
          : {
              $or: [{ isHidden: false }, { isHidden: { $exists: false } }],
            },
      ];
    } else if (search) {
      filterQuery.$or = [...(filterQuery.$or || []), { $and: [{ title: regexSearch }] }];
    } else if (isHidden !== undefined) {
      const isHiddenFilter: FilterQuery<ProductEntity> = isHidden
        ? { isHidden: true }
        : { $or: [{ isHidden: false }, { isHidden: { $exists: false } }] };

      if (filterQuery.$or) {
        filterQuery.$and = [...(filterQuery.$and || []), { $or: filterQuery.$or }, isHiddenFilter];
        delete filterQuery.$or;
      } else {
        filterQuery = isHidden
          ? { ...filterQuery, isHidden: true }
          : {
              ...filterQuery,
              $or: [{ isHidden: false }, { isHidden: { $exists: false } }],
            };
      }
    }

    return filterQuery;
  }

  /** Đếm sản phẩm theo category trong đúng phạm vi user đang xem (cùng bộ lọc với getProducts, trừ category). */
  async getProductCategoryCounts(
    dto: GetProductCategoryCountsDto,
    user?: UserDocument,
  ): Promise<Pick<GetProductCategoryCountsResDto, 'data' | 'bestsellerCount'>> {
    const isHidden = user ? dto.isHidden : false;
    let guestProductIds: string[] | null = null;

    if (!user) {
      const configIds = await this.systemConfigService.get<string[]>(GUEST_VISIBLE_PRODUCTS_KEY, []);
      guestProductIds = configIds?.length ? configIds.map(String) : null;
    }

    const filterQuery = await this.buildProductListFilter(
      { search: dto.search, isHidden, providerId: dto.providerId },
      user,
      {
        visibleProductScope: user ? getVisibleProductScope(user) : null,
        adminProductScope: user ? getAdminScope(user)?.productIds ?? null : null,
        guestProductIds,
      },
    );

    const [data, bestsellerCount] = await Promise.all([
      this.productRepository.countByCategory(filterQuery),
      this.productRepository.getTotal({ ...filterQuery, isBestseller: true }),
    ]);

    return { data, bestsellerCount };
  }

  async getProducts(getProductsDto: GetProductsDto, user?: UserDocument): Promise<GetProductsResDto> {
    const { search, limit, page, categoryId, sort, order, providerId, isBestseller } = getProductsDto;
    // Khách chưa đăng nhập LUÔN bị ép bỏ sản phẩm hidden — không tin query từ client (gọi thẳng API
    // với isHidden=true cũng không lộ hàng ẩn).
    const isHidden = user ? getProductsDto.isHidden : false;

    const keyPrefixes: string[] = ['products'];

    // Admin sẽ có cache key riêng
    if ((user?.role?.name === RoleType.Admin || user?.role?.name === RoleType.SuperAdmin)) {
      keyPrefixes.push('admin');
    }

    // Provider sẽ có cache key riêng vì provider chỉ xem được sản phẩm và variant của provider đó
    if (user?.providerId) {
      keyPrefixes.push('provider:' + user.providerId);
    }

    // Seller bị giới hạn catalog (visibleProductIds) -> cache key riêng theo user, KHÔNG dùng chung cache toàn cục
    const visibleProductScope = user ? getVisibleProductScope(user) : null;

    if (visibleProductScope) {
      keyPrefixes.push('visible:' + user!._id);
    }

    // Admin con / Product Manager được gán managedProductIds -> chỉ thấy đúng các sản phẩm đó trong catalog.
    const adminProductScope = user ? getAdminScope(user)?.productIds ?? null : null;

    if (adminProductScope) {
      keyPrefixes.push('managed:' + user!._id);
    }

    // Khách CHƯA đăng nhập: chỉ thấy các product trong config guest_visible_product_ids (rỗng = thấy tất cả).
    // Cache key riêng 'guest' — PATCH /system-configs/guest-catalog sẽ xóa các key products:guest:* để hiệu lực ngay.
    let guestProductIds: string[] | null = null;

    if (!user) {
      const configIds = await this.systemConfigService.get<string[]>(GUEST_VISIBLE_PRODUCTS_KEY, []);

      guestProductIds = configIds?.length ? configIds.map(String) : null;

      if (guestProductIds) {
        keyPrefixes.push('guest');
      }
    }

    const cachedKey: string =
      keyPrefixes.join(':') +
      ':' +
      // shape: tăng khi đổi các field trả về để cache cũ tự hết hiệu lực
      Object.entries({ shape: 4, search, limit, page, categoryId, sort, order, isHidden, isBestseller, providerId })
        .filter(([_, v]) => v !== undefined && v !== '')
        .map(([k, v]) => `${k}:${v}`)
        .join(':');

    const filterQuery = await this.buildProductListFilter(
      { search, categoryId, isHidden, isBestseller, providerId },
      user,
      { visibleProductScope, adminProductScope, guestProductIds },
    );

    const cachedLastProductsUpdatedAt = await this.redisCacheService.getKey(`${cachedKey}:last-updated-at`);

    console.time('lastProductsUpdatedAt query');
    const lastProductsUpdatedAt = await this.productRepository.findOne(filterQuery, {
      select: ['updatedAt'],
      sort: { updatedAt: -1 },
    });
    console.timeEnd('lastProductsUpdatedAt query');

    if (lastProductsUpdatedAt?.updatedAt?.getTime() === Number(cachedLastProductsUpdatedAt)) {
      const cachedProducts = await this.redisCacheService.getHashAll<GetProductsResDto>(cachedKey);

      if (cachedProducts) {
        return cachedProducts;
      }
    }

    console.log('filterQuery22222222222', JSON.stringify(filterQuery, null, 2));

    console.time('products aggregate query');
    const results = await this.productModel.aggregate([
      {
        $match: filterQuery,
      },
      {
        $facet: {
          products: [
            { $sort: { [sort || 'updatedAt']: order === 'asc' ? 1 : -1 } },
            { $skip: limit * (page - 1) },
            { $limit: limit },
            {
              $project: {
                _id: 1,
                title: 1,
                status: 1,
                minPrice: 1,
                maxPrice: 1,
                imageIds: 1,
                code: 1,
                categoryId: 1,
                providers: 1,
                isHidden: 1,
                isBestseller: 1,
                optionNames: 1,
                sellerId: 1,
                modifiers: 1,
                productType: 1,
                typeCode: 1,
                shippingFee: 1,
                extraItemFee: 1,
                country: 1,
              },
            },
            {
              $lookup: {
                from: 'images',
                // 2 ảnh đầu, đúng thứ tự imageIds: ảnh 1 hiển thị, ảnh 2 hiện khi hover thẻ ở Catalog
                let: { cardImageIds: { $slice: [{ $ifNull: ['$imageIds', []] }, 2] } },
                pipeline: [
                  { $match: { $expr: { $in: ['$_id', '$$cardImageIds'] } } },
                  { $addFields: { cardOrder: { $indexOfArray: ['$$cardImageIds', '$_id'] } } },
                  { $sort: { cardOrder: 1 } },
                  { $project: { url: 1, previewUrl: 1, thumbUrl: 1 } },
                ],
                as: 'images',
              },
            },
            {
              $lookup: {
                from: 'categories',
                localField: 'categoryId',
                foreignField: '_id',
                as: 'category',
                pipeline: [{ $project: { name: 1 } }],
              },
            },
            {
              $unwind: {
                path: '$category',
              },
            },
          ],
          total: [{ $count: 'total' }],
        },
      },
    ]);
    console.timeEnd('products aggregate query');

    const products: Product[] = results[0].products;
    const total = results[0].total[0]?.total || 0;

    // const variantIds: string[] = [];

    // products.map((product) => {
    //   product.providers.map((productProvider) => {
    //     productProvider.variantIds.map((variantId) => {
    //       variantIds.push(variantId);
    //     });
    //   });
    // });

    console.time('variants query');
    // const allVariants = await this.productVariantRepository.findAll(
    //   {
    //     _id: { $in: [...new Set(variantIds)] },
    //   },
    //   {
    //     select: ['providerId', 'productId', 'options'],
    //   },
    // );
    // console.timeEnd('variants query');
    const allVariants = [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const formatProducts: any = [];

    for (const product of products) {
      for (const image of product.images!) {
        parseUrls(image as ImageDocument);
      }

      const options: Record<string, Set<string>> = {};

      product.providers.map((productProvider) => {
        for (const variant of allVariants) {
          if (
            variant.productId === product._id &&
            variant.providerId === productProvider.providerId &&
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            variant.options?.length > 0 &&
            product.optionNames.length > 0
          ) {
            for (let i = 0; i < Math.min(product.optionNames.length, variant.options.length); i++) {
              const optionName = product.optionNames[i];

              if (!(optionName in options)) {
                options[optionName] = new Set();
              }

              options[optionName].add(variant.options[i]);
            }
          }
        }
      });

      // const summary: Record<string, number> = {};

      // for (const [key, value] of Object.entries(options)) {
      //   summary[key] = value.size;
      // }

      // Số variation = tổng variantCount qua các provider (product sau refactor: Color × Size).
      const variantCount = product.providers.reduce(
        (sum, p) => sum + ((p as { variantCount?: number }).variantCount || 0),
        0,
      );
      // Số màu / size = số giá trị khác nhau của option Color / Size (variantSummary xếp theo optionNames), lấy lớn nhất qua các provider
      const optionCount = (pattern: RegExp) => {
        const idx = (product.optionNames ?? []).findIndex((name) => pattern.test(name));

        if (idx < 0) return 0;

        return Math.max(
          0,
          ...product.providers.map((p) => (p as { variantSummary?: number[] }).variantSummary?.[idx] ?? 0),
        );
      };

      formatProducts.push({
        _id: product._id,
        title: product.title,
        status: product.status,
        minPrice: product.minPrice,
        maxPrice: product.maxPrice,
        images: product.images,
        summary: {},
        providers: product.providers.length,
        variantCount,
        colorCount: optionCount(/colou?r/i),
        sizeCount: optionCount(/size/i),
        code: product.code,
        category: product.category,
        isHidden: product.isHidden,
        isBestseller: product.isBestseller,
        modifiers: product.modifiers,
        productType: product.productType,
        typeCode: product.typeCode,
        shippingFee: product.shippingFee,
        extraItemFee: product.extraItemFee,
        country: product.country,
      });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fieldsToCache = [
      {
        field: 'data',
        value: JSON.stringify(formatProducts),
      },
      {
        field: 'total',
        value: total,
      },
    ];

    console.time('cache operations');
    await this.redisCacheService.setKey(
      `${cachedKey}:last-updated-at`,
      String(lastProductsUpdatedAt?.updatedAt?.getTime()),
    );

    await this.redisCacheService.setHashFields(cachedKey, [...fieldsToCache, { field: 'total', value: total }]);
    console.timeEnd('cache operations');

    return {
      data: formatProducts,
      total,
    };
  }

  async getStatistics(
    getProductStatisticsDto: GetProductStatisticResDto,
    user: UserDocument,
  ): Promise<Record<string, number>> {
    let filterQuery = {};

    if (![RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant, RoleType.ProductManager].includes(user.role?.name as RoleType)) {
      filterQuery = {
        ...filterQuery,
        userId: user._id,
      };
    }

    const count = await this.productRepository.getTotal({ ...filterQuery });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const statistic: Record<string, any> = {};
    statistic.total = count;

    return statistic;
  }

  checkDuplicatedVariants(variants: CreateProductProvider['variants']) {
    // const seenSKUs = new Set();
    const seenProviderSKUs = new Set();
    const seenVariantLabels = new Set();

    for (const variant of variants) {
      // if (variant.sku !== undefined) {
      //   if (seenSKUs.has(variant.sku)) {
      //     throw new BadRequestException('Duplicate SKU: ' + variant.sku);
      //   }

      //   seenSKUs.add(variant.sku);
      // }

      if (variant.providerSku !== undefined) {
        if (seenProviderSKUs.has(variant.providerSku)) {
          throw new BadRequestException('Duplicate Provider SKU: ' + variant.providerSku);
        }

        seenProviderSKUs.add(variant.providerSku);
      }

      const variantLabel = variant.options.join(' / ');

      if (seenVariantLabels.has(variantLabel)) {
        throw new BadRequestException('Duplicate variant options: ' + variantLabel);
      }

      seenVariantLabels.add(variantLabel);
    }

    return null;
  }

  // Variant Color × Size (+ Factory nếu sản phẩm nhiều xưởng) → lấy theo tên trục (robust với thứ tự)
  resolveColorSize(options: string[], optionNames: string[]): { color: string; size: string; factory?: string } {
    const indexOf = (name: string) => optionNames.findIndex((n) => n.trim().toLowerCase() === name.toLowerCase());
    const colorIdx = indexOf('color');
    const sizeIdx = indexOf('size');
    const factoryIdx = indexOf(FACTORY_OPTION_NAME);
    return {
      color: options[colorIdx >= 0 ? colorIdx : 0] ?? '',
      size: options[sizeIdx >= 0 ? sizeIdx : 1] ?? '',
      factory: factoryIdx >= 0 ? options[factoryIdx] : undefined,
    };
  }

  // SKU public {TYPECODE}-{COLOR}-{SIZE}[-{FACTORY}] (TEE01-SGREY-2XL, TEE05-BLACK-S-F2), không lộ factory SKU.
  // Trống typeCode → fallback code cũ.
  buildVariantSku(product: ProductDocument, options: string[], fallback: string): string {
    if (!product.typeCode) return fallback;
    const { color, size, factory } = this.resolveColorSize(options, product.optionNames);
    return buildPublicSku(product.typeCode, color, size, factory);
  }

  // typeCode = từ chỉ loại (TEE/HOODIE/TUMBLER...) + số tự tăng, unique per product (TEE01, TEE02...)
  async genTypeCode(productType: ProductType, session: mongoose.ClientSession): Promise<string> {
    const abbr = PRODUCT_TYPE_ABBR[productType];
    if (!abbr) return '';

    const existing = await this.productRepository.findAll({ typeCode: { $regex: `^${abbr}\\d+$` } }, { session });

    let max = 0;
    for (const p of existing) {
      const n = Number.parseInt(String(p.typeCode ?? '').slice(abbr.length), 10);
      if (!Number.isNaN(n)) max = Math.max(max, n);
    }

    return `${abbr}${String(max + 1).padStart(2, '0')}`;
  }

  getVariantSummary(variants: CreateProductProvider['variants'], optionNames: string[]) {
    // calculate summary like 2 style, 3 color, 5 size... based on optionNames and variant options array
    const summary: Record<string, number> = {};

    const uniqueOptionSets: Record<string, Set<string>> = {};

    for (const variant of variants) {
      if (variant.options.length !== optionNames.length) {
        throw new BadRequestException(
          `Invalid variant options ${JSON.stringify(variant.options)}, option names length is not matched`,
        );
      }

      for (const [optionIndex, optionName] of optionNames.entries()) {
        const optionValue = variant.options[optionIndex];

        if (optionName in uniqueOptionSets) {
          uniqueOptionSets[optionName].add(optionValue);
        } else {
          uniqueOptionSets[optionName] = new Set([optionValue]);
        }
      }
    }

    for (const optionName of Object.keys(uniqueOptionSets)) {
      summary[optionName] = uniqueOptionSets[optionName].size || 0;
    }

    return Object.values(summary);
  }

  async createProviderVariants(
    createProductProvider: CreateProductProvider,
    user: UserDocument,
    product: ProductDocument,
    session: mongoose.ClientSession,
  ) {
    this.checkDuplicatedVariants(createProductProvider.variants);

    const provider = await this.providerRepository.findOneById(createProductProvider.providerId);

    if (!provider) {
      throw new NotFoundException(`Provider ${createProductProvider.providerId} not found`);
    }

    // !important
    if (provider.type !== ProviderType.Stock) {
      for (const variant of createProductProvider.variants) {
        delete variant.stockQuantity;
      }
    }

    const newVariantsData: Array<Partial<ProductVariantEntity>> = createProductProvider.variants.map((newVariant) => {
      const code = genCode();
      // factory SKU (ẩn) nhận từ providerSku, hoặc từ sku cũ nếu form chưa đổi
      const factorySku = newVariant.providerSku ?? newVariant.sku;
      // sku public mới (TEE01-BLACK-S) — ẩn hoàn toàn factory SKU
      const sku = this.buildVariantSku(product, newVariant.options, newVariant.sku || code);

      const hash = crypto
        .createHash('sha1')
        .update([...newVariant.options].sort().join('|').toLowerCase())
        .digest('hex');

      return {
        ...newVariant,
        productId: product._id,
        baseCost: newVariant.price,
        code,
        sku,
        providerSku: factorySku,
        hash,
        createdById: user._id,
        updatedById: user._id,
      };
    });

    const newProductVariants = await this.productVariantRepository.createMany(newVariantsData, {
      session,
    });

    const variantIds = newProductVariants.map((variant) => variant._id);

    const variantSummary = this.getVariantSummary(createProductProvider.variants, product.optionNames);

    return {
      providerId: createProductProvider.providerId,
      variantIds,
      variantSummary,
      variantCount: createProductProvider.variants.length,
    };
  }

  // Gắn màu cho từng ảnh (nhóm theo màu → 1 updateMany/màu). color rỗng = ảnh dùng chung mọi màu.
  private async applyImageColors(
    imageColors: Array<{ imageId: string; color: string }> | undefined,
    session: mongoose.ClientSession,
  ) {
    if (!imageColors?.length) return;
    const byColor = new Map<string, string[]>();
    for (const { imageId, color } of imageColors) {
      const key = color || '';
      const list = byColor.get(key) ?? [];
      list.push(imageId);
      byColor.set(key, list);
    }
    for (const [color, ids] of byColor) {
      // eslint-disable-next-line no-await-in-loop
      await this.imageRepository.updateMany({ _id: { $in: ids } }, { color }, { session });
    }
  }

  async createProduct(createProductDto: CreateProductDto, user: UserDocument): Promise<ProductDocument> {
    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      if (createProductDto.imageIds.length < 2) {
        throw new BadRequestException('Product must have at least two images');
      }

      if (new Set(createProductDto.imageIds).size !== createProductDto.imageIds.length) {
        throw new BadRequestException('Duplicate images');
      }

      // Validate images
      const images = await this.imageRepository.findAll(
        {
          _id: { $in: createProductDto.imageIds },
          type: ImageType.ProductImage,
        },
        {
          session,
        },
      );

      if (images.length !== createProductDto.imageIds.length) {
        throw new BadRequestException('Invalid images');
      }

      let minPrice = 10_000;
      let maxPrice = 0;

      for (const provider of createProductDto.providers) {
        for (const variant of provider.variants) {
          minPrice = Math.min(minPrice, (variant as ProductVariantEntity).price);
          maxPrice = Math.max(maxPrice, (variant as ProductVariantEntity).price);
        }
      }

      // typeCode dùng cho SKU public — sinh 1 lần lúc tạo (TEE01, TUMBLER01...).
      // Form không chọn Product type → đoán theo category/title để SKU không rơi về factory SKU.
      let productType = createProductDto.productType;
      if (!productType) {
        const category = await this.categoryRepository.findOneById(createProductDto.categoryId);
        productType = guessProductType(category?.name, createProductDto.title);
      }

      let typeCode = createProductDto.typeCode;
      if (!typeCode && productType) {
        typeCode = await this.genTypeCode(productType, session);
      }

      const productData: ProductEntity = {
        code: createProductDto.code,
        title: createProductDto.title,
        // sku: createProductDto.sku,
        description: createProductDto.description,
        sizeGuide: createProductDto.sizeGuide,
        printGuide: createProductDto.printGuide,
        importantNotes: createProductDto.importantNotes,
        saleMaterials: createProductDto.saleMaterials,
        warehouseInfo: createProductDto.warehouseInfo,
        categoryId: createProductDto.categoryId,
        productionTimeStart: createProductDto.productionTimeStart,
        productionTimeEnd: createProductDto.productionTimeEnd,
        shippingTimeStart: createProductDto.shippingTimeStart,
        shippingTimeEnd: createProductDto.shippingTimeEnd,
        shippingFee: createProductDto.shippingFee,
        extraItemFee: createProductDto.extraItemFee,
        handlingFee: createProductDto.handlingFee,
        labelFee: createProductDto.labelFee,
        optionNames: createProductDto.optionNames,
        country: createProductDto.country,
        productType,
        typeCode,
        modifiers: createProductDto.modifiers,
        factoryInfo: createProductDto.factoryInfo,
        providers: [],
        imageIds: createProductDto.imageIds,
        status: Status.Pending,
        minPrice,
        maxPrice,
        createdById: user._id,
        updatedById: user._id,
        isHidden: false,
        isBestseller: createProductDto.isBestseller ?? false,
      };

      const newProduct = await this.productRepository.create(productData, {
        session,
      });

      // eslint-disable-next-line sonarjs/no-unused-collection
      const promises: Array<Promise<{ providerId: string; variantIds: string[] }>> = [];
      // Create new variants
      createProductDto.providers.map((productProvider) => {
        promises.push(this.createProviderVariants(productProvider, user, newProduct, session));
      });

      const providers = await Promise.all(promises);

      // Activate product images
      await this.imageRepository.updateMany(
        { _id: { $in: createProductDto.imageIds } },
        { status: Status.Active },
        {
          session,
        },
      );

      await this.applyImageColors(createProductDto.imageColors, session);

      await this.productRepository.updateOne(
        { _id: newProduct._id },
        { providers, status: Status.Active },
        {
          session,
        },
      );

      await session.commitTransaction();

      return newProduct;
    } catch (error) {
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      if (
        // @ts-expect-error code is not exist in error
        error.code === 11_000
      ) {
        console.log(error);

        throw new BadRequestException(`Duplicated - ${(error as Error).message.split(': ').at(-1)?.split(' ')[0]}`);
      }

      this.logger.info((error as Error).message);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  async updateProviderVariants(
    updateProductProvider: UpdateProductProvider,
    user: UserDocument,
    product: ProductDocument,
    session: mongoose.ClientSession,
  ) {
    this.checkDuplicatedVariants(updateProductProvider.variants);

    const provider = await this.providerRepository.findOneById(updateProductProvider.providerId, {
      session,
    });

    if (!provider) {
      throw new NotFoundException(`Provider ${updateProductProvider.providerId} not found`);
    }

    // !important
    if (provider.type !== ProviderType.Stock) {
      for (const variant of updateProductProvider.variants) {
        delete variant.stockQuantity;
      }
    }

    const existingVariants = await this.productVariantRepository.findAll(
      {
        productId: product._id,
        providerId: updateProductProvider.providerId,
      },
      {
        session,
      },
    );

    // Create new variants
    const newVariantsData: Array<Partial<ProductVariantEntity> | undefined> = updateProductProvider.variants.map(
      (newVariant) => {
        if (newVariant.id) {
          return;
        }

        const code = genCode();
        const factorySku = newVariant.providerSku ?? newVariant.sku;
        const sku = this.buildVariantSku(product, newVariant.options, newVariant.sku || code);
        const hash = crypto
          .createHash('sha1')
          .update([...newVariant.options].sort().join('|').toLowerCase())
          .digest('hex');

        return {
          ...newVariant,
          productId: product._id,
          baseCost: newVariant.price,
          code,
          sku,
          providerSku: factorySku,
          hash,
          createdById: user._id,
          updatedById: user._id,
        };
      },
    );
    console.log('🚀 ~ ProductService ~ newVariantsData:', newVariantsData.length);

    // @ts-expect-error filter
    const newProductVariants = await this.productVariantRepository.createMany(newVariantsData.filter(Boolean), {
      session,
    });

    const newVariantIds = newProductVariants.map((variant) => variant._id);

    // Update existing variants
    const updatedVariantIds: string[] = [];

    for (const updatingVariant of updateProductProvider.variants) {
      if (!updatingVariant.id || !updatingVariant.isUpdated) {
        continue;
      }

      updatedVariantIds.push(updatingVariant.id);

      const hash = crypto
        .createHash('sha1')
        .update([...updatingVariant.options].sort().join('|').toLowerCase())
        .digest('hex');

      const updateData: Omit<ProductVariantEntity, 'code' | 'providerId' | 'productId' | 'createdById'> = {
        title: updatingVariant.title,
        sku: this.buildVariantSku(product, updatingVariant.options, updatingVariant.sku || ''),
        providerSku: updatingVariant.providerSku,
        description: updatingVariant.description,
        quantity: updatingVariant.quantity,
        stockQuantity: updatingVariant.stockQuantity,
        shippingFee: updatingVariant.shippingFee,
        extraItemFee: updatingVariant.extraItemFee,
        weight: updatingVariant.weight,
        options: updatingVariant.options,
        status: updatingVariant.status,
        price: updatingVariant.price,
        providerPrice: updatingVariant.providerPrice,
        baseCost: updatingVariant.price,
        hash,
        updatedById: user._id,
      };

      // eslint-disable-next-line no-await-in-loop
      await this.productVariantRepository.updateOne(
        { _id: updatingVariant.id },
        { $set: updateData },
        {
          session,
        },
      );
    }

    console.log('🚀 ~ ProductService ~ updatedVariantIds:', updatedVariantIds);

    // Get unchanged variants
    // eslint-disable-next-line sonarjs/no-unused-collection
    const unchangedVariantIds: string[] = [];
    updateProductProvider.variants.map((updatingVariant) => {
      if (!updatingVariant.id || updatingVariant.isUpdated) {
        return;
      }

      unchangedVariantIds.push(updatingVariant.id);
    });
    console.log('🚀 ~ ProductService ~ unchangedVariantIds:', unchangedVariantIds);

    // Get deleted variants
    // eslint-disable-next-line sonarjs/no-unused-collection
    const deletedVariantIds: string[] = [];
    existingVariants
      .filter(
        (existingVariant) =>
          !updateProductProvider.variants.some((updatingVariant) => updatingVariant.id === existingVariant._id),
      )
      .map((deletedVariant) => {
        deletedVariantIds.push(deletedVariant._id);
      });

    console.log('🚀 ~ ProductService ~ deletedVariantIds:', deletedVariantIds);
    await this.productVariantRepository.softDeleteMany(
      {
        _id: { $in: deletedVariantIds },
      },
      {
        session,
      },
    );

    const finalVariantIds = [...newVariantIds, ...updatedVariantIds, ...unchangedVariantIds];

    const variantSummary = this.getVariantSummary(updateProductProvider.variants, product.optionNames);

    return {
      providerId: updateProductProvider.providerId,
      variantIds: finalVariantIds,
      variantSummary,
      variantCount: finalVariantIds.length,
    };
  }

  async updateProduct(
    productId: string,
    updateProductDto: UpdateProductDto,
    user: UserDocument,
  ): Promise<ProductDocument> {
    if (!isProductInScope(getAdminScope(user), productId)) {
      throw new ForbiddenException('Bạn không có quyền sửa sản phẩm này');
    }

    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      if (updateProductDto.imageIds.length < 2) {
        throw new BadRequestException('Product must have at least two images');
      }

      if (new Set(updateProductDto.imageIds).size !== updateProductDto.imageIds.length) {
        throw new BadRequestException('Duplicate images');
      }

      // Validate images
      const images = await this.imageRepository.findAll({
        _id: { $in: updateProductDto.imageIds },
        type: ImageType.ProductImage,
      });

      if (images.length !== updateProductDto.imageIds.length) {
        throw new BadRequestException('Invalid images');
      }

      let minPrice = 10_000;
      let maxPrice = 0;

      for (const provider of updateProductDto.providers) {
        for (const variant of provider.variants) {
          minPrice = Math.min(minPrice, (variant as ProductVariantEntity).price);
          maxPrice = Math.max(maxPrice, (variant as ProductVariantEntity).price);
        }
      }

      const productData: Omit<ProductEntity, 'providers' | 'createdById'> = {
        code: updateProductDto.code,
        title: updateProductDto.title,
        description: updateProductDto.description,
        sizeGuide: updateProductDto.sizeGuide,
        printGuide: updateProductDto.printGuide,
        importantNotes: updateProductDto.importantNotes,
        saleMaterials: updateProductDto.saleMaterials,
        warehouseInfo: updateProductDto.warehouseInfo,
        categoryId: updateProductDto.categoryId,
        productionTimeStart: updateProductDto.productionTimeStart,
        productionTimeEnd: updateProductDto.productionTimeEnd,
        shippingTimeStart: updateProductDto.shippingTimeStart,
        shippingTimeEnd: updateProductDto.shippingTimeEnd,
        shippingFee: updateProductDto.shippingFee,
        extraItemFee: updateProductDto.extraItemFee,
        handlingFee: updateProductDto.handlingFee,
        labelFee: updateProductDto.labelFee,
        optionNames: updateProductDto.optionNames,
        country: updateProductDto.country,
        productType: updateProductDto.productType,
        modifiers: updateProductDto.modifiers,
        factoryInfo: updateProductDto.factoryInfo,
        imageIds: updateProductDto.imageIds,
        status: Status.Pending,
        minPrice,
        maxPrice,
        updatedById: user._id,
        sellerId: updateProductDto.sellerId,
        ...(updateProductDto.isBestseller !== undefined && { isBestseller: updateProductDto.isBestseller }),
      };

      const updatedProduct = await this.productRepository.findOneAndUpdate(
        {
          _id: productId,
        },
        productData,
      );

      if (!updatedProduct) {
        throw new NotFoundException('Product not found');
      }

      // Giữ typeCode ổn định; chỉ sinh nếu product chưa có (SKU public phụ thuộc typeCode)
      let typeForCode = updateProductDto.productType;
      if (!updatedProduct.typeCode && !typeForCode) {
        const category = await this.categoryRepository.findOneById(updatedProduct.categoryId);
        typeForCode = guessProductType(category?.name, updatedProduct.title);
      }
      if (!updatedProduct.typeCode && typeForCode) {
        const newTypeCode = await this.genTypeCode(typeForCode, session);
        updatedProduct.typeCode = newTypeCode;
        await this.productRepository.updateOne({ _id: updatedProduct._id }, { typeCode: newTypeCode }, { session });
      }

      const providers = [];

      for (const provider of updateProductDto.providers) {
        // eslint-disable-next-line no-await-in-loop
        const result = await this.updateProviderVariants(provider, user, updatedProduct, session);
        providers.push(result);
      }

      // Activate product images
      await this.imageRepository.updateMany(
        { _id: { $in: updateProductDto.imageIds } },
        { status: Status.Active },
        {
          session,
        },
      );

      await this.applyImageColors(updateProductDto.imageColors, session);

      await this.productRepository.updateOne(
        { _id: updatedProduct._id },
        { providers, status: Status.Active },
        {
          session,
        },
      );

      const cachedKey = `product:${updatedProduct._id}`;
      await this.redisCacheService.deleteKey(cachedKey);

      const updatedProductResult = await this.getProductDetail(updatedProduct._id, user, session);
      await session.commitTransaction();

      return updatedProductResult;
    } catch (error) {
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      if (
        // @ts-expect-error code is not exist in error
        error.code === 11_000
      ) {
        console.log(error);

        throw new BadRequestException(`Duplicated - ${(error as Error).message.split(': ').at(-1)?.split(' ')[0]}`);
      }

      this.logger.info((error as Error).message);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  async hiddenProduct(productId: string, isHidden: boolean, user: UserDocument): Promise<string> {
    if (!isProductInScope(getAdminScope(user), productId)) {
      throw new ForbiddenException('Bạn không có quyền ẩn/hiện sản phẩm này');
    }

    try {
      await this.productRepository.findOneByIdAndUpdate(productId, { isHidden });

      const cachedKeys = await this.redisCacheService.findKeysByPrefix('product');
      const promises = cachedKeys.map((key) => this.redisCacheService.deleteKey(key));

      await Promise.all(promises);

      return 'success';
    } catch {
      throw new InternalServerErrorException();
    }
  }

  async setProductBestseller(productId: string, isBestseller: boolean, user: UserDocument): Promise<void> {
    if (!isProductInScope(getAdminScope(user), productId)) {
      throw new ForbiddenException('You do not have permission to edit this product');
    }

    const updated = await this.productRepository.findOneByIdAndUpdate(productId, { isBestseller });

    if (!updated) {
      throw new NotFoundException('Product not found');
    }

    const cachedKeys = await this.redisCacheService.findKeysByPrefix('product');
    await Promise.all(cachedKeys.map((key) => this.redisCacheService.deleteKey(key)));
  }

  async getProductDetail(productId: string, user?: UserDocument, session?: ClientSession): Promise<ProductDocument> {
    // Khách chưa đăng nhập chỉ xem được detail của product trong config guest (rỗng = xem tất cả)
    // và KHÔNG BAO GIỜ xem được sản phẩm hidden.
    if (!user) {
      const guestIds = await this.systemConfigService.get<string[]>(GUEST_VISIBLE_PRODUCTS_KEY, []);

      if (guestIds?.length && !guestIds.map(String).includes(String(productId))) {
        throw new NotFoundException('Product not found');
      }

      const visibility = await this.productRepository.findOne({ _id: productId }, { select: ['isHidden'] });

      if (visibility?.isHidden) {
        throw new NotFoundException('Product not found');
      }
    }

    // Admin con / Product Manager bị gán managedProductIds -> chặn luôn truy cập trực tiếp (không chỉ ẩn ở list).
    if (user && !isProductInScope(getAdminScope(user), productId)) {
      throw new ForbiddenException('Bạn không có quyền xem sản phẩm này');
    }

    const keyPrefixes: string[] = ['product:' + productId];
    let isAdmin = false;

    // Admin sẽ có cache key riêng
    if (
      (user?.role?.name === RoleType.Admin || user?.role?.name === RoleType.SuperAdmin) ||
      user?.role?.name === RoleType.ProductManager ||
      user?.role?.name === RoleType.Logistics
    ) {
      keyPrefixes.push('admin');
      isAdmin = true;
    }

    // Provider sẽ có cache key riêng vì provider chỉ xem được variant của provider đó
    if (user?.providerId) {
      keyPrefixes.push('provider:' + user.providerId);
    }

    const cachedKey = keyPrefixes.join(':');

    // const cachedProduct = await this.redisCacheService.getHashAll<ProductDocument>(cachedKey);

    // if (cachedProduct) {
    //   return cachedProduct;
    // }

    let filterQuery: FilterQuery<ProductEntity> = {
      deleted: {
        $exists: false,
      },
      _id: productId,
    };

    // Provider role can only see their own
    if (user?.providerId) {
      filterQuery = {
        ...filterQuery,
        providers: {
          $elemMatch: {
            providerId: user.providerId,
          },
        },
      };
    }

    const result = await this.productModel.aggregate([
      {
        $match: filterQuery,
      },
      {
        $project: {
          _id: 1,
          title: 1,
          status: 1,
          minPrice: 1,
          maxPrice: 1,
          imageIds: 1,
          ...(((user?.role?.name === RoleType.Admin || user?.role?.name === RoleType.SuperAdmin) ||
            user?.role?.name === RoleType.ProductManager ||
            user?.role?.name === RoleType.Manager ||
            user?.role?.name === RoleType.Logistics) && {
            code: 1,
            productionTimeStart: 1,
            productionTimeEnd: 1,
            shippingTimeStart: 1,
            shippingTimeEnd: 1,
            labelFee: 1,
            handlingFee: 1,
            note: 1,
            country: 1,
          }),
          shippingFee: 1,
          extraItemFee: 1,
          categoryId: 1,
          providers: 1,
          isHidden: 1,
          isBestseller: 1,
          optionNames: 1,
          description: 1,
          sizeGuide: 1,
          printGuide: 1,
          importantNotes: 1,
          saleMaterials: 1,
          warehouseInfo: 1,
          sellerId: 1,
          // Trục tách khỏi variant + SKU scheme — cần cho selector giá ở trang chi tiết & form edit
          modifiers: 1,
          factoryInfo: 1,
          productType: 1,
          typeCode: 1,
        },
      },
      {
        $lookup: {
          from: 'images',
          let: { imageIds: '$imageIds' },
          pipeline: [
            { $match: { $expr: { $in: ['$_id', '$$imageIds'] } } },
            {
              $addFields: {
                order: { $indexOfArray: ['$$imageIds', '$_id'] },
              },
            },
            { $sort: { order: 1 } },
            { $project: { url: 1, previewUrl: 1, thumbUrl: 1, color: 1 } },
          ],
          as: 'images',
        },
      },
      {
        $lookup: {
          from: 'categories',
          localField: 'categoryId',
          foreignField: '_id',
          as: 'category',
          pipeline: [{ $project: { name: 1 } }],
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'sellerId',
          foreignField: '_id',
          as: 'seller',
          pipeline: [{ $project: { fullName: 1, email: 1 } }],
        },
      },
      {
        $unwind: {
          path: '$seller',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $unwind: {
          path: '$category',
        },
      },
    ]);

    if (result.length === 0) {
      throw new BadRequestException('Product not found');
    }

    const product: ProductDocument = result[0];

    const providerIds = product.providers.map((provider) => provider.providerId);

    const allProviders = await this.providerRepository.findAll(
      { _id: { $in: providerIds } },
      { select: ['_id', 'name', 'status', 'isHidden', 'type'] }, // session
    );

    // providerSku (factory SKU) chỉ trả cho Admin — tránh lộ SKU nhà máy ở trang chi tiết public
    const moreSelects = ['providerPrice', 'providerSku'];

    const variants = await this.productVariantRepository.findAll(
      { productId },
      {
        select: [
          'title',
          'providerId',
          'productId',
          'code',
          'sku',
          'options',
          'price',
          'stockQuantity',
          'shippingFee',
          'extraItemFee',
          'weight',
          ...(isAdmin ? moreSelects : []),
        ],
        session,
      },
    );

    // Lọc các providers dựa trên vai trò của user
    const activeProviders = isAdmin
      ? allProviders
      : allProviders.filter((provider) => provider.status !== Status.Inactive);

    const activeProviderIds = new Set(activeProviders.map((provider) => provider._id));

    // Lọc các variants chỉ liên quan đến các providers hoạt động
    const filteredVariants = variants.filter((variant) => activeProviderIds.has(variant.providerId));

    for (const image of product.images!) {
      parseUrls(image);
    }

    product.providers = product.providers
      .filter((productProvider) => activeProviderIds.has(productProvider.providerId)) // Chỉ giữ các providers hoạt động
      .map((productProvider) => {
        const providerVariants = filteredVariants.filter(
          (variant) => variant.providerId === productProvider.providerId,
        );

        // for (const variant of providerVariants) {
        //   // @ts-expect-error aliasSku
        //   variant.aliasSku = product.code + '/' + variant.options.map((option) => option.trim()).join('/');
        // }

        const foundProvider = activeProviders.find((p) => p._id === productProvider.providerId);

        return {
          name: foundProvider?.name,
          code: foundProvider?.code,
          status: foundProvider?.status,
          providerId: productProvider.providerId,
          variants: providerVariants,
          variantIds: providerVariants.map((variant) => variant._id),
          variantSummary: productProvider.variantSummary,
          variantCount: productProvider.variantCount,
          type: foundProvider?.type,
        };
      });

    const fieldsToCache = Object.entries(product).map(([key, value]) => ({ field: key, value }));
    await this.redisCacheService.setHashFields(cachedKey, fieldsToCache, 10);

    return product;
  }

  async deleteProduct(productId: string, user: UserDocument): Promise<boolean> {
    if (!isProductInScope(getAdminScope(user), productId)) {
      throw new ForbiddenException('Bạn không có quyền xoá sản phẩm này');
    }

    const product = await this.productRepository.findOneById(productId);

    if (!product) throw new NotFoundException('Product not found');

    await this.productRepository.softDelete({ _id: productId });
    // Mọi variant của sản phẩm (softDelete chỉ xoá 1 bản ghi và lỗi khi không khớp)
    await this.productVariantRepository.softDeleteMany({ productId });

    // Cache danh sách chỉ tự làm mới khi updatedAt mới nhất đổi — xoá sản phẩm cũ hơn không làm đổi mốc đó
    const cachedKeys = await this.redisCacheService.findKeysByPrefix('product');
    await Promise.all(cachedKeys.map((key) => this.redisCacheService.deleteKey(key)));

    return true;
  }

  async getAllProducts(): Promise<ProductDocument[]> {
    const products = await this.productRepository.findAll(
      {
        $or: [{ isHidden: false }, { isHidden: { $exists: false } }],
      },
      {
        populate: [{ path: 'images', select: ['previewUrl', 'thumbUrl'] }],
        select: ['title', 'price', 'images', 'providers', 'createdAt', 'category'],
      },
    );

    // Format image products
    for (const product of products) {
      for (const image of product.images!) {
        parseUrls(image);
      }
    }

    return products;
  }

  getFileBuffer(variants: Array<Record<string, unknown>>, excelFields: string[]) {
    const worksheet = XLSX.utils.json_to_sheet(variants, { header: excelFields });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'All Products');

    const excelBuffer: WithImplicitCoercion<ArrayBuffer | SharedArrayBuffer> = XLSX.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx',
    });

    return Buffer.from(excelBuffer);
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async export(getProductsDto: GetProductsDto): Promise<Buffer> {
    const { search, categoryId, providerId, isHidden } = getProductsDto;

    // const chinaProviderIds = (
    //   await this.providerRepository.findAll({
    //     country: 'China',
    //   })
    // )
    //   // eslint-disable-next-line unicorn/no-await-expression-member
    //   .map((provider) => provider._id);

    let filterQuery: FilterQuery<ProductEntity> = {
      // providerId: {
      //   $in: chinaProviderIds,
      // },
    };
    const regexSearch = {
      $regex: escapeRegExp(search),
      $options: 'i',
    };

    if (search) {
      filterQuery = { ...filterQuery, $or: [{ title: regexSearch }] };
    }

    if (categoryId) {
      filterQuery = { ...filterQuery, categoryId };
    }

    if (providerId) {
      filterQuery = { ...filterQuery, providers: { $elemMatch: { providerId } } };
    }

    if (isHidden !== undefined) {
      filterQuery = isHidden
        ? { ...filterQuery, isHidden: true }
        : {
            ...filterQuery,
            $or: [{ isHidden: false }, { isHidden: { $exists: false } }],
          };
    }

    const excelFields = [
      'title',
      'provider',
      'variantName',
      'category',
      'subCategory',
      'price',
      'imageUrl',
      'variantId',
      'variantsCount',
      'variantName1',
      'variant1',
      'variantName2',
      'variant2',
      'variantName3',
      'variant3',
      'variantName4',
      'variant4',
      'shippingFee',
      'extraItemFee',
      'code',
      'status',
      'productionTime',
      'shippingTime',
      'labelFee',
      'handlingFee',
      'note',
      'country',
      'brand',
      'brandSku',
      'providerPrice',
      'stockQuantity',
      'updatedAt',
    ] as const;

    type ExcelFields = (typeof excelFields)[number];

    const cachedLastProductsUpdatedAt = await this.redisCacheService.getKey('products:last-updated-at');

    const lastProductsExportedAt = await this.productRepository.findOne(
      {},
      {
        select: ['updatedAt'],
        sort: { updatedAt: -1 },
      },
    );

    const cachedKey: string =
      'products:exported:' +
      Object.entries({ search, categoryId, isHidden, providerId })
        .filter(([_, v]) => v)
        .map(([k, v]) => `${k}:${v}`)
        .join(':');

    if (lastProductsExportedAt?.updatedAt?.getTime() === Number(cachedLastProductsUpdatedAt)) {
      const cachedExportedProducts = await this.redisCacheService.getKey(cachedKey);

      if (cachedExportedProducts) {
        // @ts-expect-error excelFields
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        return this.getFileBuffer(JSON.parse(cachedExportedProducts), excelFields);
      }
    }

    const allProducts = await this.productRepository.findAll(filterQuery, {
      select: [
        'providers',
        'title',
        'categoryId',
        'category',
        'minPrice',
        'maxPrice',
        'imageIds',
        'optionNames',
        'shippingFee',
        'extraItemFee',
        'productionTimeStart',
        'productionTimeEnd',
        'shippingTimeStart',
        'shippingTimeEnd',
        'note',
        'country',
        'brand',
        'brandSku',
      ],
      populate: [
        { path: 'images', select: ['url', 'previewUrl', 'thumbUrl'] },
        { path: 'category', select: ['_id', 'name', 'parentId'] },
      ],
      paging: {
        limit: 1000,
        skip: 0,
      },
    });

    const allProductsFormat = await Promise.all(
      allProducts.map(async (product) => {
        let category = await this.categoryRepository.findOneById(product.categoryId);
        const categoryList = [category!.name];

        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        while (category?.parentId && category.parentId !== undefined) {
          // eslint-disable-next-line no-await-in-loop
          category = await this.categoryRepository.findOneById(category.parentId);
          categoryList.push(category!.name);
        }

        return { ...product, category: categoryList };
      }),
    );

    const variantIds: string[] = [];
    const allProviderIds: string[] = [];

    allProductsFormat.map((product: any) => {
      product.providers?.map((productProvider: any) => {
        allProviderIds.push(productProvider.providerId);
        productProvider.variantIds.map((variantId: any) => {
          variantIds.push(variantId);
        });
      });

      if (product.images && product.images.length > 0) {
        parseUrls(product.images[0]);
      }
    });

    const allProviders = await this.providerRepository.findAll(
      {
        _id: { $in: [...new Set(allProviderIds)] },
      },
      {
        select: ['name'],
      },
    );

    const allVariants = await this.productVariantRepository.findAll(
      {
        _id: { $in: [...new Set(variantIds)] },
      },
      {
        select: [
          'providerId',
          'productId',
          'options',
          'price',
          'code',
          'updatedAt',
          'shippingFee',
          'extraItemFee',
          'providerPrice',
          'stockQuantity',
        ],
      },
    );

    const resultVariants: Array<Record<ExcelFields, string | number | undefined | string[]>> = allVariants.map(
      (variant) => {
        const product = allProductsFormat.find((product1: any) => product1._id === variant.productId);
        const provider = allProviders.find((provider1) => provider1._id === variant.providerId);

        return {
          provider: provider?.name,
          variantName: variant.options.join(' / '),
          title: product?.title,
          subCategory: product?.category[0] || '',
          category: product?.category && product.category.length > 1 ? product.category[product.category.length - 1] : '',
          price: variant.price,
          imageUrl: product?.images![0]?.previewUrl || '',
          variantId: variant.code,
          variantsCount: variant.options.length,
          variantName1: product?.optionNames[0] || '',
          variantName2: product?.optionNames[1] || '',
          variantName3: product?.optionNames[2] || '',
          variantName4: product?.optionNames[3] || '',
          variant1: variant.options[0] || '',
          variant2: variant.options[1] || '',
          variant3: variant.options[2] || '',
          variant4: variant.options[3] || '',
          updatedAt: variant.updatedAt?.toLocaleDateString(),
          shippingFee: variant.shippingFee
            ? variant.shippingFee || 0 + ' (Variant)'
            : product?.shippingFee || 0 + ' (Product)',
          extraItemFee: variant.extraItemFee
            ? variant.extraItemFee || 0 + ' (Variant)'
            : product?.extraItemFee || 0 + ' (Product)',
          code: product?.code,
          status: product?.status,
          productionTime: `${product?.productionTimeStart || ''} - ${product?.productionTimeEnd || ''}`,
          shippingTime: `${product?.shippingTimeStart || ''} - ${product?.shippingTimeEnd || ''}`,
          // labelFee: product?.labelFee,
          // handlingFee: product?.handlingFee,
          note: product?.note,
          country: product?.country,
          brand: product?.brand,
          brandSku: product?.brandSku,
          providerPrice: variant.providerPrice || '',
          stockQuantity: variant.stockQuantity || '',
        };
      },
    );

    await this.redisCacheService.setKey(
      'products:last-updated-at',
      String(lastProductsExportedAt?.updatedAt?.getTime()),
    );

    await this.redisCacheService.setKey(cachedKey, JSON.stringify(resultVariants));

    // @ts-expect-error excelFields
    return this.getFileBuffer(resultVariants, excelFields);
  }

  async findVariantsByHash(findVariantsByHashDto: FindVariantsByHashDto) {
    const providers = await this.providerRepository.findAll({
      code: { $in: findVariantsByHashDto.map((item) => item.providerCode) },
    });

    const products = await this.productRepository.findAll({
      title: { $in: findVariantsByHashDto.map((item) => item.productName) },
    });

    const allVariants: Array<Record<string, string>> = [];

    const promises = [];

    for (const item of findVariantsByHashDto) {
      const providerId = providers.find((provider) => provider.code === item.providerCode)?._id;
      const productId = products.find((product) => product.title === item.productName)?._id;
      // @ts-expect-error providerId
      item.providerId = providerId;
      // @ts-expect-error productId
      item.productId = productId;

      promises.push(
        this.productVariantRepository.findOne(
          {
            providerId,
            productId,
            hash: item.hash,
          },
          {
            select: ['_id', 'code', 'hash', 'providerId', 'productId'],
          },
        ),
      );
    }

    const variants = await Promise.all(promises);

    for (const variant of variants) {
      if (variant) {
        const item = findVariantsByHashDto.find(
          // eslint-disable-next-line @typescript-eslint/no-shadow
          (item) =>
            // console.log('🚀 ~ ProductService ~ findVariantsByHash ~ item:', item);

            item.hash === variant.hash &&
            // @ts-expect-error providerId
            item.providerId === variant.providerId &&
            // @ts-expect-error productId
            item.productId === variant.productId,
        );
        allVariants.push({
          variantId: variant.code,
          combinedHash: item!.combinedHash,
        });
      }
    }

    return allVariants;
  }
}
