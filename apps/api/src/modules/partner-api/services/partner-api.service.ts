import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { FilterQuery } from 'mongoose';
import type {
  CreatePartnerOrderDto,
  CreatePartnerOrdersBulkDto,
  ListPartnerOrdersQueryDto,
  ListPartnerVariantsQueryDto,
  PartnerOrder,
  PartnerVariant,
} from 'shared';
import {
  ApiKeyEnv,
  CreatePartnerOrderZod,
  FileType,
  ImageType,
  normalizeProductShippingMethod,
  OrderStatus,
  PartnerApiErrorCode,
  ProviderCode,
  ShippingType,
  shippingMethodForLabel,
  Status,
} from 'shared';
import { Logger } from 'winston';

import { getVisibleProductScope, parseUrls } from '@/utils';

import { LineItemRepository } from '../../order-item/order-item.repository';
import type { OrderDocument } from '../../order/order.entity';
import type { OrderEntity } from '../../order/order.entity';
import { OrderRepository } from '../../order/order.repository';
import { OrderService } from '../../order/order.service';
import { ProductRepository } from '../../product/product.repository';
import { ProductVariantRepository } from '../../product-variant/product-variant.repository';
import { ProviderRepository } from '../../provider/provider.repository';
import { ImageRepository } from '../../upload/image.repository';
import { UploadService } from '../../upload/upload.service';
import type { UserDocument } from '../../user/user.entity';
import { UserService } from '../../user/user.service';
import type { ApiUserContext } from '../decorators/api-user.decorator';
import { maskEmail, maskName } from '../helpers/mask.helper';
import { sanitizePartnerResponse } from '../helpers/sanitize-response.helper';
import { resolveImageUrl } from '../helpers/validate-image-url.helper';

interface OrderIssue {
  field: string;
  code: string;
  message: string;
}

interface OrderValidationError {
  index: number;
  externalRef?: string;
  issues: OrderIssue[];
}

interface PartnerSuccess<T> {
  success: true;
  data: T;
  meta?: { requestId?: string };
}

@Injectable()
export class PartnerApiService {
  constructor(
    private readonly userService: UserService,
    private readonly productRepository: ProductRepository,
    private readonly productVariantRepository: ProductVariantRepository,
    private readonly providerRepository: ProviderRepository,
    private readonly orderRepository: OrderRepository,
    private readonly orderService: OrderService,
    private readonly lineItemRepository: LineItemRepository,
    private readonly uploadService: UploadService,
    private readonly imageRepository: ImageRepository,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  // ============ AUTH / PING ============

  async ping(ctx: ApiUserContext) {
    const user = await this.userService.getUserById(ctx.userId);

    return {
      success: true,
      data: {
        name: maskName(user?.fullName) || '',
        email: maskEmail(user?.email) || '',
        env: ctx.env,
        scopes: ctx.scopes,
      },
    };
  }

  // Sản phẩm đang ẩn trên catalog không được lộ / đặt qua partner API (giống web seller).
  private async hiddenProductIds(): Promise<string[]> {
    const hidden = await this.productRepository.findAll({ isHidden: true }, { select: ['_id'] });

    return hidden.map((product: any) => String(product._id));
  }

  // Mặt in của line item: seller truyền printSide thì phải khớp modifier của product; bỏ trống thì
  // tự suy theo số mặt có artwork để cộng đúng phụ phí (vd áo 2 mặt -> '2 side' +delta).
  private resolvePrintSide(
    modifiers: Array<{ name: string }> | undefined,
    li: { printSide?: string; frontArtworkUrl?: string; backArtworkUrl?: string; leftArtworkUrl?: string; rightArtworkUrl?: string },
  ): { value?: string; error?: string } {
    const options = modifiers ?? [];
    const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
    const find = (name: string) => options.find((option) => normalize(option.name) === normalize(name));

    if (li.printSide) {
      if (!options.length) return { value: li.printSide };
      const matched = find(li.printSide);

      return matched
        ? { value: matched.name }
        : { error: `printSide '${li.printSide}' không hợp lệ. Giá trị cho phép: ${options.map((option) => option.name).join(', ')}` };
    }

    if (!options.length) return {};

    const sides = (li.frontArtworkUrl ? 1 : 0) + (li.backArtworkUrl ? 1 : 0);
    const sleeves = !!(li.leftArtworkUrl || li.rightArtworkUrl);
    const candidates = sleeves
      ? [`${sides} side + sleeves`, `${sides + 1} side`, `${sides} side`]
      : [`${sides} side`];

    for (const name of candidates) {
      const matched = find(name);

      if (matched) return { value: matched.name };
    }

    return {};
  }

  // ============ PRODUCT VARIANTS ============

  async listVariants(query: ListPartnerVariantsQueryDto, _ctx: ApiUserContext): Promise<PartnerSuccess<{ items: PartnerVariant[]; total: number; page: number; limit: number }>> {
    const { page = 1, limit = 20, search, productCode } = query;
    const filter: FilterQuery<any> = { status: Status.Active };

    if (productCode) {
      const product = await this.productRepository.findOne({ code: productCode });

      if (product && !(product as any).isHidden) {
        filter.productId = (product as any)._id;
      } else {
        return { success: true, data: { items: [], total: 0, page, limit } };
      }
    } else {
      const hiddenIds = await this.hiddenProductIds();

      if (hiddenIds.length) filter.productId = { $nin: hiddenIds };
    }

    if (search) {
      filter.$or = [{ code: { $regex: search, $options: 'i' } }, { sku: { $regex: search, $options: 'i' } }];
    }

    const { data: variants, total } = await this.productVariantRepository.findAllAndCount(filter, {
      paging: { skip: (page - 1) * limit, limit },
      sort: { createdAt: -1 },
    });

    const productIds = [...new Set(variants.map((v: any) => v.productId))];
    const products = productIds.length
      ? await this.productRepository.findAll(
          { _id: { $in: productIds } },
          { select: ['_id', 'title', 'code', 'optionNames'] },
        )
      : [];
    const productMap = new Map(products.map((p: any) => [p._id, p]));

    const items: PartnerVariant[] = variants.map((v: any) => {
      const p = productMap.get(v.productId);

      return {
        variantCode: v.code,
        variantId: v._id,
        productCode: p?.code || '',
        productTitle: p?.title || '',
        optionNames: p?.optionNames || [],
        options: v.options || [],
        price: v.price,
        shippingFee: v.shippingFee,
      };
    });

    return { success: true, data: { items: sanitizePartnerResponse(items), total, page, limit } };
  }

  async lookupVariants(codes: string[], _ctx: ApiUserContext) {
    // Dedupe input
    const uniqueCodes = [...new Set(codes.map((c) => c.trim()).filter(Boolean))];

    if (uniqueCodes.length === 0) {
      return { success: true, data: { found: [], notFound: [] } };
    }

    const hiddenIds = await this.hiddenProductIds();
    const variants = await this.productVariantRepository.findAll({
      code: { $in: uniqueCodes },
      ...(hiddenIds.length ? { productId: { $nin: hiddenIds } } : {}),
    });

    const productIds = [...new Set(variants.map((v: any) => v.productId).filter(Boolean))];
    const products = productIds.length
      ? await this.productRepository.findAll(
          { _id: { $in: productIds } },
          { select: ['_id', 'title', 'code', 'optionNames'] },
        )
      : [];
    const productById = new Map(products.map((p: any) => [p._id, p]));

    const foundCodes = new Set<string>();
    const found = variants.map((v: any) => {
      const product = productById.get(v.productId);
      foundCodes.add(v.code);

      return {
        variantCode: v.code,
        variantId: v._id,
        productCode: product?.code || '',
        productTitle: product?.title || '',
        optionNames: product?.optionNames || [],
        options: v.options || [],
        price: v.price,
        shippingFee: v.shippingFee,
        available: v.status === Status.Active,
      };
    });

    const notFound = uniqueCodes.filter((c) => !foundCodes.has(c));

    return {
      success: true,
      data: {
        found: sanitizePartnerResponse(found),
        notFound,
      },
    };
  }

  async getVariant(variantCode: string, _ctx: ApiUserContext) {
    const variant = await this.productVariantRepository.findOne({ code: variantCode, status: Status.Active });

    if (!variant) {
      throw new NotFoundException({
        success: false,
        error: { code: PartnerApiErrorCode.VariantNotFound, message: `Variant '${variantCode}' not found` },
      });
    }

    const product = await this.productRepository.findOneById((variant as any).productId, {
      select: ['_id', 'title', 'code', 'optionNames', 'isHidden'],
    });

    if (!product || (product as any).isHidden) {
      throw new NotFoundException({
        success: false,
        error: { code: PartnerApiErrorCode.VariantNotFound, message: `Variant '${variantCode}' not found` },
      });
    }

    const data: PartnerVariant = {
      variantCode: (variant as any).code,
      variantId: (variant as any)._id,
      productCode: (product as any)?.code || '',
      productTitle: (product as any)?.title || '',
      optionNames: (product as any)?.optionNames || [],
      options: (variant as any).options || [],
      price: (variant as any).price,
      shippingFee: (variant as any).shippingFee,
    };

    return { success: true, data: sanitizePartnerResponse(data) };
  }

  // ============ ORDERS ============

  async listOrders(query: ListPartnerOrdersQueryDto, ctx: ApiUserContext) {
    const { page = 1, limit = 20, status, from, to, externalRef } = query;
    const filter: FilterQuery<OrderEntity> = {
      userId: ctx.userId,
      deletedAt: { $exists: false },
      // Live key sees all real orders (manual + live-partner), never test orders.
      // Test key is a sandbox — only sees orders it created.
      ...(ctx.env === ApiKeyEnv.Live
        ? { partnerEnv: { $ne: ApiKeyEnv.Test } }
        : { partnerEnv: ApiKeyEnv.Test }),
    };

    if (status) filter.status = status;
    if (externalRef) {
      // Partner orders store user ref in `partnerExternalRef`; manual orders use `externalId`.
      filter.$or = [{ partnerExternalRef: externalRef }, { externalId: externalRef }];
    }
    if (from || to) {
      filter.createdAt = {};
      if (from) (filter.createdAt as any).$gte = new Date(from);
      if (to) (filter.createdAt as any).$lte = this.normalizeRangeEnd(to);
    }

    const { data, total } = await this.orderRepository.findAllAndCount(filter, {
      paging: { skip: (page - 1) * limit, limit },
      sort: { createdAt: -1 },
    });

    const items = await Promise.all(data.map((o) => this.mapOrderToPartnerShape(o as OrderDocument)));

    return { success: true, data: { items: sanitizePartnerResponse(items), total, page, limit } };
  }

  async getOrder(orderCode: string, ctx: ApiUserContext) {
    const order = await this.orderRepository.findOne({
      code: orderCode,
      userId: ctx.userId,
      deletedAt: { $exists: false },
      ...(ctx.env === ApiKeyEnv.Live
        ? { partnerEnv: { $ne: ApiKeyEnv.Test } }
        : { partnerEnv: ApiKeyEnv.Test }),
    });

    if (!order) {
      throw new NotFoundException({
        success: false,
        error: { code: PartnerApiErrorCode.NotFound, message: `Order '${orderCode}' not found` },
      });
    }

    const shaped = await this.mapOrderToPartnerShape(order as OrderDocument);

    return { success: true, data: sanitizePartnerResponse(shaped) };
  }

  async cancelOrder(orderCode: string, ctx: ApiUserContext) {
    const order = await this.orderRepository.findOne({
      code: orderCode,
      userId: ctx.userId,
      deletedAt: { $exists: false },
      ...(ctx.env === ApiKeyEnv.Live
        ? { partnerEnv: { $ne: ApiKeyEnv.Test } }
        : { partnerEnv: ApiKeyEnv.Test }),
    });

    if (!order) {
      throw new NotFoundException({
        success: false,
        error: { code: PartnerApiErrorCode.NotFound, message: `Order '${orderCode}' not found` },
      });
    }

    const cancelableStatuses = new Set<string>([OrderStatus.Pending, OrderStatus.OnHold, OrderStatus.Processing]);

    if (!cancelableStatuses.has((order as any).status)) {
      throw new ForbiddenException({
        success: false,
        error: {
          code: PartnerApiErrorCode.OrderImmutable,
          message: `Order in status '${(order as any).status}' cannot be cancelled via API`,
        },
      });
    }

    await this.orderRepository.findOneByIdAndUpdate((order as any)._id, {
      status: OrderStatus.Canceled,
    });

    const data: { orderCode: string; status: OrderStatus; isTest?: true } = {
      orderCode,
      status: OrderStatus.Canceled as OrderStatus,
    };

    if (ctx.env === ApiKeyEnv.Test) data.isTest = true;

    return { success: true, data };
  }

  // ============ CREATE ORDERS (bulk + validate-first) ============

  async createOrders(
    dto: CreatePartnerOrdersBulkDto,
    ctx: ApiUserContext,
    user: UserDocument,
  ): Promise<
    | PartnerSuccess<{ created: Array<{ index: number; externalRef: string; orderCode: string; status: string }> }>
    | never
  > {
    const orders = dto.orders;

    // ============ PHASE 1: VALIDATE ALL ============
    const validationErrors: OrderValidationError[] = [];

    // 1.1 Duplicate externalRef trong batch?
    const seenRefs = new Map<string, number>();

    orders.forEach((o, idx) => {
      const prev = seenRefs.get(o.externalRef);

      if (prev !== undefined) {
        this.pushIssue(validationErrors, idx, o.externalRef, {
          field: 'externalRef',
          code: 'DUPLICATE_IN_BATCH',
          message: `externalRef '${o.externalRef}' bị trùng với order index ${prev} trong cùng batch`,
        });
      } else {
        seenRefs.set(o.externalRef, idx);
      }
    });

    // 1.2 Check externalRef có trùng order đã tạo trước đây trong DB.
    // Khớp pattern với unique index { externalId + userId } — global per user (không phân theo partnerEnv).
    const existingOrders = await this.orderRepository.findAll(
      {
        userId: ctx.userId,
        externalId: { $in: orders.map((o) => o.externalRef) },
        deletedAt: { $exists: false },
      },
      { select: ['externalId'] },
    );

    const existingRefs = new Set(existingOrders.map((o: any) => o.externalId));

    orders.forEach((o, idx) => {
      if (existingRefs.has(o.externalRef)) {
        this.pushIssue(validationErrors, idx, o.externalRef, {
          field: 'externalRef',
          code: 'DUPLICATE_EXTERNAL_REF',
          message: `Order với externalRef '${o.externalRef}' đã tồn tại trong hệ thống.`,
        });
      }
    });

    // 1.2b Check trackingNumber trùng — unique constraint { tracking.trackingNumber, cancelCode } global.
    const trackingNumbers = orders.map((o) => o.trackingNumber).filter((tracking): tracking is string => !!tracking);

    if (trackingNumbers.length > 0) {
      // Duplicate trong batch
      const trackingSeen = new Map<string, number>();

      orders.forEach((o, idx) => {
        if (!o.trackingNumber) return;

        const prev = trackingSeen.get(o.trackingNumber);

        if (prev !== undefined) {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: 'trackingNumber',
            code: 'DUPLICATE_TRACKING_IN_BATCH',
            message: `trackingNumber '${o.trackingNumber}' bị trùng với order index ${prev} trong cùng batch`,
          });
        } else {
          trackingSeen.set(o.trackingNumber, idx);
        }
      });

      // Trùng với DB
      const existingTracking = await this.orderRepository.findAll(
        {
          'tracking.trackingNumber': { $in: trackingNumbers },
          deletedAt: { $exists: false },
        },
        { select: ['tracking'] },
      );

      const usedTrackings = new Set(
        existingTracking.map((o: any) => o.tracking?.trackingNumber).filter(Boolean),
      );

      orders.forEach((o, idx) => {
        if (o.trackingNumber && usedTrackings.has(o.trackingNumber)) {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: 'trackingNumber',
            code: 'DUPLICATE_TRACKING_NUMBER',
            message: `trackingNumber '${o.trackingNumber}' đã được dùng cho 1 order khác. Mỗi tracking number chỉ dùng cho 1 đơn duy nhất.`,
          });
        }
      });
    }

    // 1.3 Resolve variant codes (batch query)
    const allVariantCodes = [...new Set(orders.flatMap((o) => o.lineItems.map((li) => li.variantCode)))];
    const hiddenIds = allVariantCodes.length ? await this.hiddenProductIds() : [];
    const variants = allVariantCodes.length
      ? await this.productVariantRepository.findAll({
          code: { $in: allVariantCodes },
          status: Status.Active,
          ...(hiddenIds.length ? { productId: { $nin: hiddenIds } } : {}),
        })
      : [];

    const variantByCode = new Map(variants.map((v: any) => [v.code, v]));

    orders.forEach((o, idx) => {
      o.lineItems.forEach((li, liIdx) => {
        if (!variantByCode.has(li.variantCode)) {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: `lineItems[${liIdx}].variantCode`,
            code: 'VARIANT_NOT_FOUND',
            message: `Variant '${li.variantCode}' không tồn tại hoặc inactive`,
          });
        }

        if (!li.frontArtworkUrl && !li.backArtworkUrl) {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: `lineItems[${liIdx}]`,
            code: 'ARTWORK_REQUIRED',
            message: 'Line item phải có ít nhất frontArtworkUrl hoặc backArtworkUrl',
          });
        }
      });
    });

    // 1.3.b — Provider-specific rules (giống ExcelImportOrderZod logic)
    const providerIds = [...new Set(variants.map((v: any) => v.providerId).filter(Boolean))];
    const providers = providerIds.length
      ? await this.providerRepository.findAll({ _id: { $in: providerIds } }, { select: ['_id', 'code', 'name'] })
      : [];
    const providerById = new Map(providers.map((p: any) => [p._id, p]));

    // Cũng cần product code để check collar artwork
    const productIds = [...new Set(variants.map((v: any) => v.productId).filter(Boolean))];
    const products = productIds.length
      ? await this.productRepository.findAll(
          { _id: { $in: productIds } },
          { select: ['_id', 'code', 'title', 'modifiers'] },
        )
      : [];
    const productById = new Map(products.map((p: any) => [p._id, p]));
    // Seller bị giới hạn catalog (visibleProductIds) → báo ngay ở bước validate thay vì lỗi 409 lúc tạo đơn.
    const visibleProductScope = getVisibleProductScope(user);
    // (orderIdx:liIdx) -> printSide đã chuẩn hoá theo modifier của product
    const printSideMap = new Map<string, string>();

    orders.forEach((o, idx) => {
      o.lineItems.forEach((li, liIdx) => {
        const variant: any = variantByCode.get(li.variantCode);

        if (!variant) return;

        const provider: any = providerById.get(variant.providerId);
        const product: any = productById.get(variant.productId);
        const providerCode = provider?.code;
        const productCode = product?.code;

        if (visibleProductScope && !visibleProductScope.includes(String(variant.productId))) {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: `lineItems[${liIdx}].variantCode`,
            code: 'PRODUCT_NOT_AVAILABLE',
            message: `Sản phẩm '${product?.title ?? li.variantCode}' không mở cho tài khoản này`,
          });

          return;
        }

        const printSide = this.resolvePrintSide(product?.modifiers?.printSide, li);

        if (printSide.error) {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: `lineItems[${liIdx}].printSide`,
            code: 'INVALID_PRINT_SIDE',
            message: printSide.error,
          });
        } else if (printSide.value) {
          printSideMap.set(`${idx}:${liIdx}`, printSide.value);
        }

        const printTypes: Array<{ name: string }> = product?.modifiers?.printType ?? [];

        if (li.printType && printTypes.length) {
          const matched = printTypes.some((option) => option.name.trim().toLowerCase() === li.printType!.trim().toLowerCase());

          if (!matched) {
            this.pushIssue(validationErrors, idx, o.externalRef, {
              field: `lineItems[${liIdx}].printType`,
              code: 'INVALID_PRINT_TYPE',
              message: `printType '${li.printType}' không hợp lệ. Giá trị cho phép: ${printTypes.map((option) => option.name).join(', ')}`,
            });
          }
        }

        const shippingOptions: Array<{ name: string }> = product?.modifiers?.shippingMethod ?? [];
        const shippingType = shippingMethodForLabel(!!o.shippingLabelUrl);

        if (
          shippingOptions.length &&
          !shippingOptions.some((option) => normalizeProductShippingMethod(option.name) === shippingType)
        ) {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: o.shippingLabelUrl ? 'shippingLabelUrl' : `lineItems[${liIdx}].variantCode`,
            code: 'SHIPPING_TYPE_NOT_SUPPORTED',
            message: `Sản phẩm này không hỗ trợ ${shippingType}. Giá trị cho phép: ${shippingOptions.map((option) => option.name).join(', ')}`,
          });
        }

        const hasFront = !!li.frontArtworkUrl;
        const hasBack = !!li.backArtworkUrl;
        const isTwoSide = hasFront && hasBack;
        const mockupCount = li.mockupUrls?.length || 0;

        // Flashship rules
        if (providerCode === ProviderCode.FLASHSHIP) {
          if (isTwoSide && mockupCount < 2) {
            this.pushIssue(validationErrors, idx, o.externalRef, {
              field: `lineItems[${liIdx}].mockupUrls`,
              code: 'MOCKUP_REQUIRED_2_SIDE',
              message: 'Sản phẩm này in 2 mặt yêu cầu 2 mockup URLs',
            });
          } else if (!isTwoSide && mockupCount < 1) {
            this.pushIssue(validationErrors, idx, o.externalRef, {
              field: `lineItems[${liIdx}].mockupUrls`,
              code: 'MOCKUP_REQUIRED',
              message: 'Sản phẩm này yêu cầu ít nhất 1 mockup URL',
            });
          }
        }

        // ONOS rules
        if (providerCode === ProviderCode.ONOS) {
          if (mockupCount === 0) {
            this.pushIssue(validationErrors, idx, o.externalRef, {
              field: `lineItems[${liIdx}].mockupUrls`,
              code: 'MOCKUP_REQUIRED',
              message: 'Sản phẩm này yêu cầu ít nhất 1 mockup URL',
            });
          }

          if (mockupCount > 1) {
            this.pushIssue(validationErrors, idx, o.externalRef, {
              field: `lineItems[${liIdx}].mockupUrls`,
              code: 'MOCKUP_MAX_1',
              message: 'Sản phẩm này chỉ nhận tối đa 1 mockup URL',
            });
          }
        }

        // Left/right artwork chỉ cho ZBear/HongPhuc/Sunshine
        const supportsLeftRight = [ProviderCode.ZBear, ProviderCode.HongPhuc, ProviderCode.Sunshine].includes(
          providerCode as any,
        );

        if (li.leftArtworkUrl && !supportsLeftRight) {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: `lineItems[${liIdx}].leftArtworkUrl`,
            code: 'LEFT_ARTWORK_NOT_SUPPORTED',
            message: 'Sản phẩm này không hỗ trợ left artwork',
          });
        }

        if (li.rightArtworkUrl && !supportsLeftRight) {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: `lineItems[${liIdx}].rightArtworkUrl`,
            code: 'RIGHT_ARTWORK_NOT_SUPPORTED',
            message: 'Sản phẩm này không hỗ trợ right artwork',
          });
        }

        // Collar artwork chỉ product BJ1JJ1002 (giống ExcelImport rule)
        if (li.collarArtworkUrl && productCode !== 'BJ1JJ1002') {
          this.pushIssue(validationErrors, idx, o.externalRef, {
            field: `lineItems[${liIdx}].collarArtworkUrl`,
            code: 'PRODUCT_NO_COLLAR_ARTWORK',
            message: `Product '${productCode}' không hỗ trợ collar artwork`,
          });
        }
      });
    });

    // ============ IF STATIC VALIDATION FAILED → REJECT ALL ============
    if (validationErrors.length > 0) {
      throw new BadRequestException({
        success: false,
        error: {
          code: PartnerApiErrorCode.ValidationError,
          message: `${validationErrors.length} order${validationErrors.length > 1 ? 's' : ''} không hợp lệ. Không có order nào được tạo.`,
          details: {
            errors: validationErrors.sort((a, b) => a.index - b.index),
          },
        },
      });
    }

    // ============ PHASE 2: PRE-DOWNLOAD ALL ARTWORKS (atomic) ============
    // Download HẾT ảnh trước, nếu bất kỳ ảnh nào fail → reject toàn batch
    // → tránh tình trạng tạo 1 nửa đơn rồi fail giữa chừng.
    const artworkRequests: Array<{
      orderIdx: number;
      externalRef: string;
      liIdx: number;
      slot: string;
      field: string;
      url: string;
    }> = [];

    orders.forEach((o, idx) => {
      o.lineItems.forEach((li, liIdx) => {
        const addSlot = (slot: string, url: string | undefined, field: string) => {
          if (!url) return;
          artworkRequests.push({
            orderIdx: idx,
            externalRef: o.externalRef,
            liIdx,
            slot,
            field,
            url: resolveImageUrl(url),
          });
        };

        addSlot('front', li.frontArtworkUrl, `lineItems[${liIdx}].frontArtworkUrl`);
        addSlot('back', li.backArtworkUrl, `lineItems[${liIdx}].backArtworkUrl`);
        addSlot('left', li.leftArtworkUrl, `lineItems[${liIdx}].leftArtworkUrl`);
        addSlot('right', li.rightArtworkUrl, `lineItems[${liIdx}].rightArtworkUrl`);
        addSlot('collar', li.collarArtworkUrl, `lineItems[${liIdx}].collarArtworkUrl`);

        (li.mockupUrls || []).forEach((url, mIdx) => {
          addSlot(`mockup-${mIdx}`, url, `lineItems[${liIdx}].mockupUrls[${mIdx}]`);
        });
      });
    });

    // Dùng pattern Excel import: save URL as-is (NO download), defer image processing đến lúc fulfill.
    // Nhanh hơn ~10x so với downloadAndUploadImage. URL invalid sẽ fail lúc xuống factory chứ không validate ở đây.
    const artworkResults = await Promise.allSettled(
      artworkRequests.map((req) =>
        this.orderService.uploadAnyDriveImage(req.url, ImageType.Artwork, req.externalRef, user),
      ),
    );

    // Map (orderIdx, liIdx, slot) → imageId
    const artworkIdMap = new Map<string, string>();

    artworkResults.forEach((result, i) => {
      const req = artworkRequests[i];

      if (result.status === 'rejected') {
        const reason = (result.reason as Error)?.message || 'Save failed';
        this.pushIssue(validationErrors, req.orderIdx, req.externalRef, {
          field: req.field,
          code: 'ARTWORK_INVALID_URL',
          message: `URL artwork không hợp lệ: "${req.url}". Lý do: ${reason}`,
        });
      } else {
        artworkIdMap.set(`${req.orderIdx}:${req.liIdx}:${req.slot}`, (result.value as any)._id);
      }
    });

    // ============ PHASE 2b: PRE-DOWNLOAD SHIPPING LABELS ============
    // Đơn không có label (Factory Label) bỏ qua bước tải label.
    const labelResults = await Promise.allSettled(
      orders.map((o) =>
        o.shippingLabelUrl
          ? this.uploadService.downloadAndUploadFile(
              resolveImageUrl(o.shippingLabelUrl),
              FileType.LabelFile,
              o.externalRef,
              user,
              '',
            )
          : Promise.resolve(null),
      ),
    );

    const labelIdMap = new Map<number, string>();

    labelResults.forEach((result, idx) => {
      if (result.status === 'fulfilled' && !result.value) return;

      if (result.status === 'rejected') {
        const reason = (result.reason as Error)?.message || 'Download failed';
        this.pushIssue(validationErrors, idx, orders[idx].externalRef, {
          field: 'shippingLabelUrl',
          code: 'LABEL_DOWNLOAD_FAILED',
          message: `Không thể download shipping label từ URL. Lý do: ${reason}. URL phải public-accessible.`,
        });
      } else {
        labelIdMap.set(idx, (result.value as any)._id);
      }
    });

    if (validationErrors.length > 0) {
      throw new BadRequestException({
        success: false,
        error: {
          code: PartnerApiErrorCode.ValidationError,
          message: `${validationErrors.length} order${validationErrors.length > 1 ? 's' : ''} không hợp lệ. Không có order nào được tạo.`,
          details: {
            errors: validationErrors.sort((a, b) => a.index - b.index),
          },
        },
      });
    }

    // ============ PHASE 3: CREATE ALL ORDERS ============
    const created: Array<{ index: number; externalRef: string; orderCode: string; status: string; isTest?: true }> = [];
    const isTestEnv = ctx.env === ApiKeyEnv.Test;

    for (let idx = 0; idx < orders.length; idx++) {
      const o = orders[idx];

      try {
        const internalLineItems = [] as any[];

        o.lineItems.forEach((li, liIdx) => {
          const variant: any = variantByCode.get(li.variantCode);
          const get = (slot: string) => artworkIdMap.get(`${idx}:${liIdx}:${slot}`);
          const mockupIds: string[] = [];

          (li.mockupUrls || []).forEach((_, mIdx) => {
            const id = get(`mockup-${mIdx}`);

            if (id) mockupIds.push(id);
          });

          internalLineItems.push({
            productId: variant.productId,
            variantId: variant._id,
            frontArtworkId: get('front'),
            backArtworkId: get('back'),
            leftArtworkId: get('left'),
            rightArtworkId: get('right'),
            collarArtworkId: get('collar'),
            mockupIds: mockupIds.length ? mockupIds : undefined,
            quantity: li.quantity,
            sellerNote: li.sellerNote,
            printSide: printSideMap.get(`${idx}:${liIdx}`),
            printType: li.printType,
            shippingMethod: shippingMethodForLabel(!!o.shippingLabelUrl),
          });
        });

        const internalDto: any = {
          externalId: o.externalRef,
          sellerNote: o.note,
          shippingType: o.shippingLabelUrl ? ShippingType.Label : ShippingType.Normal,
          shippingMethod: o.shippingMethod,
          shippingAddress: o.shippingAddress,
          lineItems: internalLineItems,
          labelFileId: labelIdMap.get(idx),
          firstName: o.shippingAddress.firstName,
          lastName: o.shippingAddress.lastName,
          phone: o.shippingAddress.phone,
          email: o.shippingAddress.email,
          addressLine1: o.shippingAddress.addressLine1,
          addressLine2: o.shippingAddress.addressLine2,
          city: o.shippingAddress.city,
          zip: o.shippingAddress.zip,
          region: o.shippingAddress.region,
          country: o.shippingAddress.country,
        };

        const partnerContext = {
          apiKeyId: ctx.apiKeyId,
          env: ctx.env,
          externalRef: o.externalRef,
          trackingNumber: o.trackingNumber,
        };

        const newOrder = (await this.orderService.createOrder(
          internalDto,
          user,
          partnerContext,
        )) as unknown as OrderDocument;

        created.push({
          index: idx,
          externalRef: o.externalRef,
          orderCode: (newOrder as any).code,
          status: (newOrder as any).status,
          ...(isTestEnv && { isTest: true as const }),
        });
      } catch (error: any) {
        const errMsg = (error as Error).message || '';

        this.logger.info({
          message: JSON.stringify({
            event: 'partner-api.create-order-failed',
            index: idx,
            externalRef: o.externalRef,
            error: errMsg,
          }),
        });

        // Map known errors → partner-friendly codes
        const isTrackingDup =
          /tracking.*number.*already exists/i.test(errMsg) ||
          /tracking.*trackingNumber/i.test(errMsg);
        const isDuplicate =
          error?.code === 11_000 ||
          /already exists/i.test(errMsg) ||
          /duplicate/i.test(errMsg);

        if (isTrackingDup) {
          throw new ConflictException({
            success: false,
            error: {
              code: 'DUPLICATE_TRACKING_NUMBER',
              message: `trackingNumber '${o.trackingNumber}' đã được dùng cho 1 order khác.`,
              details: {
                failedIndex: idx,
                failedExternalRef: o.externalRef,
                failedTrackingNumber: o.trackingNumber,
                createdSoFar: created,
              },
            },
          });
        }

        if (isDuplicate) {
          throw new ConflictException({
            success: false,
            error: {
              code: PartnerApiErrorCode.DuplicateExternalRef,
              message: `Order với externalRef '${o.externalRef}' đã tồn tại trong hệ thống của bạn.`,
              details: {
                failedIndex: idx,
                failedExternalRef: o.externalRef,
                createdSoFar: created,
              },
            },
          });
        }

        // 1 order trong batch fail giữa chừng (lỗi khác) → 500 với chi tiết
        throw new ConflictException({
          success: false,
          error: {
            code: PartnerApiErrorCode.InternalError,
            message: `Order index ${idx} (externalRef='${o.externalRef}') tạo thất bại sau khi validate. ${created.length} order đã được tạo trước đó. Retry với batch không chứa order đã thành công.`,
            details: {
              failedIndex: idx,
              failedExternalRef: o.externalRef,
              createdSoFar: created,
              underlyingError: errMsg,
            },
          },
        });
      }
    }

    return { success: true, data: { created } };
  }

  /**
   * `to=2026-05-26` parses to UTC midnight, which $lte would treat as start-of-day
   * and exclude the entire 26th. When the value lands exactly on midnight UTC, we
   * interpret it as a date-only input and roll forward to end-of-day so the range
   * is inclusive of the whole day. Explicit timestamps (non-zero time) are honored as-is.
   */
  private normalizeRangeEnd(value: Date | string): Date {
    const date = new Date(value);
    const isMidnightUtc =
      date.getUTCHours() === 0 &&
      date.getUTCMinutes() === 0 &&
      date.getUTCSeconds() === 0 &&
      date.getUTCMilliseconds() === 0;

    if (isMidnightUtc) {
      date.setUTCHours(23, 59, 59, 999);
    }

    return date;
  }

  private pushIssue(errors: OrderValidationError[], index: number, externalRef: string, issue: OrderIssue) {
    let entry = errors.find((e) => e.index === index);

    if (!entry) {
      entry = { index, externalRef, issues: [] };
      errors.push(entry);
    }

    entry.issues.push(issue);
  }

  // ============ HELPERS ============

  private async mapOrderToPartnerShape(order: OrderDocument): Promise<PartnerOrder> {
    const lineItems = await this.lineItemRepository.findAll(
      { orderId: (order as any)._id },
      { select: ['variantId', 'variantCode', 'productTitle', 'quantity', 'frontArtworkId', 'backArtworkId'] },
    );

    const shapedLineItems = await Promise.all(
      lineItems.map(async (li: any) => {
        const front = li.frontArtworkId ? await this.fetchImageUrl(li.frontArtworkId) : undefined;
        const back = li.backArtworkId ? await this.fetchImageUrl(li.backArtworkId) : undefined;

        return {
          variantCode: li.variantCode || '',
          productTitle: li.productTitle || '',
          quantity: li.quantity,
          frontArtworkUrl: front,
          backArtworkUrl: back,
        };
      }),
    );

    const shaped: PartnerOrder = {
      orderCode: (order as any).code,
      // partner-created orders use `partnerExternalRef`; manual orders use `externalId`
      externalRef: (order as any).partnerExternalRef ?? (order as any).externalId,
      status: (order as any).status,
      paymentStatus: (order as any).isPaid ? 'paid' : 'pending',
      total: (order as any).total || 0,
      currency: 'USD',
      shippingType: shippingMethodForLabel((order as any).shippingType !== ShippingType.Normal),
      shippingMethod: (order as any).shippingMethod,
      shippingAddress: (order as any).shippingAddress,
      lineItems: shapedLineItems,
      trackingNumber: (order as any).tracking?.trackingNumber,
      trackingStatus: (order as any).trackingStatus,
      createdAt: (order as any).createdAt,
      updatedAt: (order as any).updatedAt,
    };

    if ((order as any).partnerEnv === ApiKeyEnv.Test) {
      shaped.isTest = true;
    }

    return shaped;
  }

  private async fetchImageUrl(imageId: string): Promise<string | undefined> {
    try {
      const image: any = await this.imageRepository.findOneById(imageId);

      if (!image) return undefined;
      const copy = image.toObject ? image.toObject() : { ...image };
      parseUrls(copy);

      return copy.url;
    } catch {
      return undefined;
    }
  }
}
