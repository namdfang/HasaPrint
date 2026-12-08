/* eslint-disable unicorn/no-await-expression-member */
import { BadRequestException, Inject, Injectable, forwardRef } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import mongoose, { FilterQuery } from 'mongoose';
import type {
  GetProductVariantsByCodesDto,
  GetProductVariantsByCodesResDto,
  GetProductVariantsResDto,
  ModifierOverride,
  PageQueryDto,
  ProductModifiers,
  UpdateProductVariantDto,
} from 'shared';

import { parseUrls } from '@/utils';

import type { FileDocument } from '../file/file.entity';
import type { ProductDocument } from '../product/product.entity';
import { ProductRepository } from '../product/product.repository';
import { PricingService } from '../pricing/pricing.service';
import type { ProductVariantDocument } from './product-variant.entity';
import { ProductVariantRepository } from './product-variant.repository';
import { ProductVariantLogRepository } from './product-variant-log.repository';
import { UserDocument } from '../user/user.entity';
import { ProductVariantLogDocument } from './product-variant-log.entity';

@Injectable()
export class ProductVariantService {
  constructor(
    private productVariantRepository: ProductVariantRepository,
    private productRepository: ProductRepository,
    @InjectConnection() private readonly connection: mongoose.Connection,
    private productVariantLogRepository: ProductVariantLogRepository,
    @Inject(forwardRef(() => PricingService)) private readonly pricingService: PricingService,
  ) {}

  async getProductVariants(): Promise<GetProductVariantsResDto> {
    return await this.productVariantRepository.findAllAndCount(
      {},
      {
        sort: { createdAt: -1 },
        select: ['title', 'productId', 'code', 'sku', 'options', 'price'],
      },
    );
  }

  async getProductVariant(variantId: string): Promise<ProductVariantDocument> {
    const productVariant = await this.productVariantRepository.findOneById(variantId);

    if (!productVariant) {
      throw new BadRequestException('Product variant not found');
    }

    return productVariant;
  }

  async updateProductVariant(
    variantId: string,
    updateProductVariantDto: UpdateProductVariantDto,
    user: UserDocument,
  ): Promise<ProductVariantDocument> {
    const productVariant = await this.productVariantRepository.findOneById(variantId);
    console.log('productVariant: ', productVariant);

    if (!productVariant) {
      throw new BadRequestException('Product variant not found');
    }

    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const updatedProductVariant = await this.productVariantRepository.updateOne(
        { _id: variantId },
        { $set: { stockQuantity: updateProductVariantDto.stockQuantity } },
        { session },
      );

      await this.productVariantLogRepository.create(
        {
          productVariantId: variantId,
          after: (updateProductVariantDto.stockQuantity || 0).toString(),
          before: (productVariant.stockQuantity || 0).toString(),
          userId: user._id,
          field: 'stockQuantity',
          type: 'Update',
          note: updateProductVariantDto.note,
        },
        { session },
      );

      console.log('updatedProductVariant: ', updatedProductVariant);

      await session.commitTransaction();

      return updatedProductVariant;
    } catch {
      await session.abortTransaction();

      throw new BadRequestException('Failed to update product variant');
    } finally {
      await session.endSession();
    }
  }

  async getProductVariantLogs(
    pageQueryDto: PageQueryDto,
    variantId: string,
  ): Promise<{ data: ProductVariantLogDocument[]; total: number }> {
    const { page = 1, limit = 20, sort, order } = pageQueryDto;
    const filterQuery: FilterQuery<ProductVariantLogDocument> = {
      productVariantId: variantId,
    };

    return await this.productVariantLogRepository.raw<ProductVariantLogDocument>([
      {
        $match: filterQuery,
      },
      {
        $sort: {
          [sort || 'createdAt']: order === 'asc' ? 1 : -1,
        },
      },
      {
        $skip: limit * (page - 1),
      },
      {
        $limit: limit,
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: '$user',
      },
      {
        $project: {
          _id: 1,
          createdAt: 1,
          user: {
            fullName: 1,
          },
          after: 1,
          before: 1,
          note: 1,
          type: 1,
        },
      },
    ]);
  }

  async getProductVariantsByCodes(
    getProductVariantsByCodesDto: GetProductVariantsByCodesDto,
    userId?: string,
  ): Promise<GetProductVariantsByCodesResDto> {
    const { codes, skus } = getProductVariantsByCodesDto;
    const uniqueCodes = [...new Set(codes ?? [])];
    const uniqueSkus = [...new Set(skus ?? [])];

    const existingProductVariants = await this.productVariantRepository.raw<ProductVariantDocument>([
      {
        $match: {
          deletedAt: {
            $exists: false,
          },
          // match theo code (import cũ), sku public, hoặc legacySku (SKU cũ trước khi đổi)
          $or: [{ code: { $in: uniqueCodes } }, { sku: { $in: uniqueSkus } }, { legacySku: { $in: uniqueSkus } }],
        },
      },
      {
        $lookup: {
          from: 'providers',
          localField: 'providerId',
          foreignField: '_id',
          as: 'provider',
        },
      },
      {
        $unwind: {
          path: '$provider',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          title: 1,
          productId: 1,
          code: 1,
          sku: 1,
          legacySku: 1,
          options: 1,
          price: 1,
          shippingFee: 1,
          extraItemFee: 1,
          provider: {
            code: '$provider.code',
            type: '$provider.type',
          },
        },
      },
    ]);

    const existingCodes = new Set(existingProductVariants.map((variant) => variant.code));
    const existingSkus = new Set(
      existingProductVariants.flatMap((variant) => [variant.sku, variant.legacySku].filter(Boolean)),
    );
    const nonExistingCodes = [
      ...uniqueCodes.filter((id) => !existingCodes.has(id)),
      ...uniqueSkus.filter((sku) => !existingSkus.has(sku)),
    ];

    const uniqueProductIds = new Set(existingProductVariants.map((variant) => variant.productId));

    const uniqueProducts = await this.productRepository.raw<ProductDocument>([
      {
        $match: {
          deletedAt: {
            $exists: false,
          },
          _id: {
            $in: [...uniqueProductIds],
          },
        },
      },
      {
        $project: {
          title: 1,
          _id: 1,
          modifiers: 1,
          imageIds: [{ $arrayElemAt: ['$imageIds', 0] }],
        },
      },
      {
        $lookup: {
          from: 'images',
          localField: 'imageIds',
          foreignField: '_id',
          as: 'images',
        },
      },
      {
        $project: {
          title: 1,
          _id: 1,
          modifiers: 1,
          images: {
            previewUrl: 1,
            thumbUrl: 1,
          },
        },
      },
    ]);

    // Resolve modifier overrides (Print Side / Type Print / Ship By) theo user rồi merge lên default product.modifiers
    let modifierOverrideMap: Record<string, ModifierOverride> = {};
    if (userId && uniqueProductIds.size > 0) {
      try {
        modifierOverrideMap = await this.pricingService.resolveModifiers(userId, [...uniqueProductIds]);
      } catch {
        // Fallback: chỉ dùng default product.modifiers
      }
    }

    const mergeModifiers = (base?: ProductModifiers, override?: ModifierOverride): ProductModifiers => {
      const mergeByName = <T extends { name: string }>(b: T[] = [], o: T[] = []): T[] => {
        const map = new Map<string, T>(b.map((e) => [e.name, e]));
        for (const e of o) map.set(e.name, e);
        return [...map.values()];
      };
      return {
        printSide: mergeByName(base?.printSide, override?.printSide),
        printType: mergeByName(base?.printType, override?.printType),
        shippingMethod: mergeByName(base?.shippingMethod, override?.shippingMethod),
      };
    };

    // Resolve prices for the current user
    let resolvedPriceMap = new Map<string, { price: number; shippingFee?: number; extraItemFee?: number }>();
    if (userId && existingProductVariants.length > 0) {
      try {
        const variantIds = existingProductVariants.map((v) => v._id.toString());
        const resolvedPrices = await this.pricingService.resolvePrices(userId, variantIds);
        for (const rp of resolvedPrices) {
          resolvedPriceMap.set(rp.variantId, rp);
        }
      } catch {
        // Fallback to default prices if resolve fails
      }
    }

    const existing = existingProductVariants
      .map((variant) => {
        // eslint-disable-next-line @typescript-eslint/no-shadow
        const product = uniqueProducts.find((product) => product._id === variant.productId);
        let image = {};

        if (!product) {
          nonExistingCodes.push(variant.code);

          return;
        }

        image = product.images ? product.images[0] : {};

        parseUrls(image as FileDocument);

        const resolved = resolvedPriceMap.get(variant._id.toString());

        return {
          ...variant,
          price: resolved?.price ?? variant.price,
          shippingFee: resolved?.shippingFee ?? variant.shippingFee,
          extraItemFee: resolved?.extraItemFee ?? variant.extraItemFee,
          defaultPrice: variant.price,
          productName: product.title,
          modifiers: mergeModifiers(product.modifiers, modifierOverrideMap[product._id]),
          image,
        };
      })
      .filter(Boolean) as unknown as ProductVariantDocument[];

    return {
      data: {
        existing,
        nonExisting: nonExistingCodes,
      },
    };
  }
}
