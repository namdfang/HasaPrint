/* eslint-disable sonarjs/cognitive-complexity */
/* eslint-disable @typescript-eslint/no-unnecessary-condition */
/* eslint-disable unicorn/no-thenable */
/* eslint-disable max-len */
/* eslint-disable unicorn/prefer-ternary */
/* eslint-disable unicorn/no-await-expression-member */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable quote-props */
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Logger } from 'winston';
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';
// eslint-disable-next-line import/no-named-as-default
import Big from 'big.js';
import Bottleneck from 'bottleneck';
import type { IFile } from 'core';
import { csvFormat, csvParse } from 'd3-dsv';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(timezone);
import { fromBuffer } from 'file-type';
import { zipSync } from 'fflate';
import type { ClientSession, FilterQuery, MongooseError, PipelineStage, UpdateQuery } from 'mongoose';
import mongoose, { Model } from 'mongoose';
import { customAlphabet, nanoid } from 'nanoid';
import pLimit from 'p-limit';
import type {
  ArchivedOrdersDto,
  CancelOrdersDto,
  CreateLineItemDto,
  CreateOrderDto,
  DeleteOrdersDto,
  DuplicateOrderDto,
  ExcelImportOrder,
  ExcelImportOrderShipOuts,
  ExcelImportOrderTracking,
  GetOrderCountByProviderDto,
  GetOrdersDto,
  GetOrderStatisticsDto,
  OrderStatistics,
  ProductStatistics,
  GetStatisticDashboardDto,
  GetStatisticsDto,
  GetStatsChartRangeDto,
  GetTopSellingProductsDto,
  GetTopSellingProductsResDto,
  GetTotalOrderBeforeDateDto,
  GetTotalPaidOrdersByDayDto,
  IdMessageDto,
  ImportOrderBaseCostDto,
  ImportOrdersDto,
  ImportOrderResult,
  ImportOrderTrackingsDto,
  ManualSendToProviderDto,
  MatchOrderDto,
  ModifierOverride,
  OrderLog,
  OrderReviewView,
  PayOrdersDto,
  ResizeCandidate,
  ReviewDesignSide,
  ReviewImage,
  ReviewMediaSide,
  ReviewLineItemDto,
  ResFileDto,
  SendToProviderDto,
  ShippingAddress,
  StatisticDto,
  TrackingsDto,
  UpdateArtworkErrorDto,
  UpdateLineItemArtworksDto,
  UpdateNoteDto,
  UpdateOrderTrackingDto,
  UpdateRemoteNameBase,
  UpdateShippingAddressDto,
} from 'shared';
import {
  BarcodePrefix,
  BULK_SHIP_OUT_ORDERS_HEADERS,
  BulkImportUpdateOrderType,
  DEFAULT_ORDER_LABEL_FEE,
  DownloadStatus,
  ExcelImportBulkShipOutOrderZod,
  ExcelImportOrderZod,
  FileType,
  getObjectValues,
  ImageType,
  IN_PRODUCTION_ONWARD_STATUSES,
  LabelService,
  LineItemStatus,
  myId,
  myNanoid,
  NEXT_ORDER_STATUS,
  ORDER_CODE_PREFIX,
  WELCOME_DISCOUNT_AMOUNT,
  ORDER_IMPORT_COLUMNS,
  ORDER_IMPORT_HEADERS,
  ORDER_TRACKING_IMPORT_HEADERS,
  OrderReviewStatus,
  OrderStatisticChartGroupBy,
  OrderStatisticChartType,
  OrderStatus,
  normalizeProductShippingMethod,
  OrderType,
  PrintSide,
  ProductionLine,
  ProductShippingMethod,
  ProviderCode,
  ProviderType,
  REVERSED_BULK_SHIP_OUT_ORDERS_HEADERS,
  REVERSED_ORDER_IMPORT_HEADERS,
  REVERSED_ORDER_TRACKING_IMPORT_HEADERS,
  RoleType,
  ShippingMethod,
  ShippingStatus,
  ShippingType,
  shippingMethodForLabel,
  Status,
  STATUS_TIME_RANGES,
  ThirdShippingService,
  TIME_RANGES,
  TrackingStatus,
  TransactionMethod,
  TransactionStatus,
  TransactionType,
} from 'shared';

import { ORBIT_DEFAULT_ACCOUNT, OrbitService } from '@/modules/orbit/orbit.service';
import type { OrbitUploadEntity } from '@/modules/orbit/orbit-upload.entity';
import { OrbitUploadRepository } from '@/modules/orbit/orbit-upload.repository';

import type { FulfillableOrder } from '@/constants';
import { CounterType } from '@/constants';
import { CounterService } from '@/modules/counter/counter.service';
import { ProductRepository } from '@/modules/product/product.repository';
import { ProductVariantRepository } from '@/modules/product-variant/product-variant.repository';
import {
  ApiConfigService,
  BurgerPrintsService,
  CustomCatService,
  FlashshipService,
  PrintCareService,
  PrinteesService,
} from '@/shared/services';
import { DreamshipService } from '@/shared/services/dream-ship.service';
import { GearmentService } from '@/shared/services/gearment.service';
import { HubFulfillService } from '@/shared/services/hub-fulfill.service';
import { MerchizeService } from '@/shared/services/merchize.service';
import { OnosPodService } from '@/shared/services/onospod.service';
import { UsFulfillService } from '@/shared/services/us-fulfill.service';
import {
  applyDateFilters,
  calculateDateMonth,
  calculateDateWeek,
  escapeRegExp,
  getAdminScope,
  getVisibleProductScope,
  isAdminRole,
  isSuperAdmin,
  genBarcode,
  genCode,
  genQRCode,
  getOptionValue,
  getWeekNumber,
  parseUrls,
} from '@/utils';
import { getHash } from '@/utils/get-hash';
import { getTrackingDate } from '@/utils/get-tracking-date';

import { FileRepository } from '../file/file.repository';
import type { LineItemDocument } from '../order-item/order-item.entity';
import { LineItemEntity } from '../order-item/order-item.entity';
import { LineItemRepository } from '../order-item/order-item.repository';
import type { ProductDocument } from '../product/product.entity';
import type { ProductVariantDocument } from '../product-variant/product-variant.entity';
import { ProductVariantEntity } from '../product-variant/product-variant.entity';
import type { ProductWeightDocument } from '../product-weight/product-weight.entity';
import { ProductWeightEntity } from '../product-weight/product-weight.entity';
import type { ProviderDocument } from '../provider/provider.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import { PAID_NOTIFY_PRODUCT_IDS_KEY, SystemConfigService } from '../system-config/system-config.service';
import type { StoreDocument } from '../store/store.entity';
import { StoreRepository } from '../store/store.repository';
import type { TransactionEntity } from '../transaction/transaction.entity';
import { TransactionRepository } from '../transaction/transaction.repository';
import { TransactionService } from '../transaction/transaction.service';
import type { ImageDocument, ImageEntity } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UploadService } from '../upload/upload.service';
import type { UserDocument } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { UserService } from '../user/user.service';
import { PricingService } from '../pricing/pricing.service';
import { getProcessingQuery } from './helpers/get-processing-query';
import { getTrackingMissingQuery } from './helpers/get-tracking-missing-query';
import type { OrderDocument } from './order.entity';
import { OrderEntity } from './order.entity';
import { OrderRepository } from './order.repository';

const ONE_HOUR = 60 * 60 * 1000;
const CONCURRENCY_LIMIT = 50;

const KNOWN_STATUSES = [
  'Tracking created',
  'In transit',
  'Delivered',
  'Out for delivery',
  'Tracking not found',
  'Pick up held',
  'Returned to sender',
  'Tracking error',
  'Additional actions',
];

const TRACKING_STATUS_MAP: Record<(typeof KNOWN_STATUSES)[number], TrackingStatus> = {
  'Tracking created': TrackingStatus.Created,
  'In transit': TrackingStatus.InTransit,
  'Out for delivery': TrackingStatus.OutForDelivery,
  Delivered: TrackingStatus.Delivered,
  'Tracking not found': TrackingStatus.NotFound,
  'Pick up held': TrackingStatus.PickupHeld,
  'Tracking error': TrackingStatus.Error,
  'Returned to sender': TrackingStatus.Returned,
  'Additional actions': TrackingStatus.AdditionalActions,
};

const IGNORE_TRACKING_STATUS = [TrackingStatus.Created, TrackingStatus.InTransit, TrackingStatus.NotFound];

const printeesLimiter = pLimit(1);

@Injectable()
export class OrderService {
  private trackingStatusAxios: AxiosInstance;

  downloadLimiter = new Bottleneck();

  uploadLimiter = new Bottleneck();

  sendToProviderLimiter = new Bottleneck();

  private ocrAxios: AxiosInstance;

  constructor(
    @InjectModel(OrderEntity.name)
    private orderModel: Model<OrderDocument>,
    @InjectModel(LineItemEntity.name)
    private lineItemModel: Model<LineItemDocument>,
    @InjectModel(ProductVariantEntity.name)
    private productVariantModel: Model<ProductVariantDocument>,
    private orderRepository: OrderRepository,
    private lineItemRepository: LineItemRepository,
    private productRepository: ProductRepository,
    private productVariantRepository: ProductVariantRepository,
    private storeRepository: StoreRepository,
    private providerRepository: ProviderRepository,
    private userRepository: UserRepository,
    private userService: UserService,
    private transactionRepository: TransactionRepository,
    @InjectConnection() private readonly connection: mongoose.Connection,
    private readonly counterService: CounterService,
    private readonly configService: ApiConfigService,
    private readonly imageRepository: ImageRepository,
    private readonly fileRepository: FileRepository,
    private readonly uploadService: UploadService,
    private readonly flashshipService: FlashshipService,
    private readonly burgerPrintsService: BurgerPrintsService,
    private readonly printcareService: PrintCareService,
    private readonly onosPodService: OnosPodService,
    private readonly gearmentService: GearmentService,
    private readonly merchizeService: MerchizeService,
    private readonly customCatService: CustomCatService,
    private readonly dreamshipService: DreamshipService,
    private readonly printeesService: PrinteesService,
    private readonly usFulfillService: UsFulfillService,
    private readonly hubFulfillService: HubFulfillService,
    private readonly transactionService: TransactionService,
    private readonly amqpConnection: AmqpConnection,
    private readonly redisCacheService: RedisCacheService,
    private readonly systemConfigService: SystemConfigService,
    private readonly orbitService: OrbitService,
    private readonly orbitUploadRepository: OrbitUploadRepository,
    @Inject('winston') private readonly logger: Logger,
    @InjectModel(ProductWeightEntity.name)
    private productWeightModel: Model<ProductWeightDocument>,
    @Inject(forwardRef(() => PricingService)) private readonly pricingService: PricingService,
  ) {
    this.downloadLimiter.updateSettings({
      maxConcurrent: 80, // Number(this.configService.bottleneck.downloadImagesMaxConcurrent),
    });
    this.downloadLimiter.on('failed', (error, jobInfo) => {
      const id = jobInfo.options.id;
      console.warn(`Job ${id} failed: ${error}`);

      if (jobInfo.retryCount === 10) {
        //  Number(this.configService.bottleneck.downloadImagesMaxRetry)
        // console.log(`Retrying download job ${id} in 500ms!`);

        return 500;
      }
    });

    this.uploadLimiter.updateSettings({
      maxConcurrent: 100, // Number(this.configService.bottleneck.downloadImagesMaxConcurrent),
    });
    this.uploadLimiter.on('failed', (error, jobInfo) => {
      const id = jobInfo.options.id;
      console.warn(`Job ${id} failed: ${error}`);

      if (jobInfo.retryCount === 5) {
        // Number(this.configService.bottleneck.uploadImagesMaxRetry)
        // console.log(`Retrying upload job ${id} in 500ms!`);

        return 500;
      }
    });

    this.sendToProviderLimiter.updateSettings({
      maxConcurrent: Number(10),
    });
    this.trackingStatusAxios = axios.create({
      baseURL: this.configService.trackingStatus.apiUrl,
      timeout: 30_000,
      headers: {
        'User-Agent': 'folinas-be',
      },
    });

    this.ocrAxios = axios.create({
      baseURL: this.configService.Ocr.url,
      timeout: 0,
      maxRedirects: 10,
    });

    this.ocrAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<{ return_message: string; return_code: number }>) => {
        throw error;
      },
    );
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async getStatistics(
    getOrderStatisticsDto: GetOrderStatisticsDto,
    user: UserDocument,
  ): Promise<OrderStatistics> {
    const {
      daily,
      archived,
      status,
      from,
      to,
      storeId,
      email,
      providerId,
      departmentId,
      search,
      externalId,
      productId,
      trackingNumber,
      shippingType,
      providerOrderId,
      trackingStatus,
      externalIds,
      country,
      shippingMethod,
      cacheKey,
      referrerId,
      referrerEmail,
    } = getOrderStatisticsDto;

    const allProviders = await this.providerRepository.findAll(
      {},
      {
        select: ['name', 'country', 'code', 'type'],
      },
    );

    const chinaProviders = allProviders.filter((provider) => provider.country === 'China');
    const nonChinaProviders = allProviders.filter((provider) => provider.country !== 'China');
    const stockProviders = allProviders.filter((provider) => provider.type === ProviderType.Stock);

    let filterQuery: FilterQuery<OrderDocument> = {
      archived: {
        $ne: true,
      },
      deletedAt: {
        $exists: false,
      },
      // Partner test orders never counted in stats
      partnerEnv: { $ne: 'test' },
    };

    if (cacheKey) {
      const ids = await this.redisCacheService.getList(`orders:${cacheKey}`);
      filterQuery._id = {
        $in: ids,
      };
    }

    let userIds: string[] = [];

    // Seller manager can see all orders of users in their department
    if (
      (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin) ||
      user.role?.name === RoleType.Manager ||
      user.role?.name === RoleType.Support
    ) {
      if (departmentId) {
        const userDepartments = await this.userRepository.findAll({
          departmentId,
        });
        userIds = userDepartments.map((userDepartment) => userDepartment._id);
      }
    } else {
      if (user.role?.name === RoleType.SellerManager) {
        if (user.departmentId) {
          const sellers = await this.userRepository.findAll(
            {
              departmentId: user.departmentId,
            },
            {
              select: ['_id'],
            },
          );
          userIds = sellers.map((seller) => seller._id);
        } else {
          userIds = [user._id];
        }
      } else if (
        user.role?.name &&
        ![
          RoleType.Admin,
          RoleType.SuperAdmin,
          RoleType.Shipment,
          RoleType.Logistics,
          RoleType.Provider,
          RoleType.Accountant,
          // ProductManager không bị khoá về userId riêng — phạm vi của họ áp theo sản phẩm (applyAdminScope).
          RoleType.ProductManager,
        ].includes(user.role.name)
      ) {
        userIds = [user._id];
      }
    }

    if (userIds.length > 0 || departmentId) {
      filterQuery.userId = {
        $in: userIds,
      };
    }

    if (search) {
      filterQuery.$or = [
        {
          code: search,
        },
        {
          _id: search,
        },
      ];
    }

    if (user.role?.name === RoleType.Provider) {
      filterQuery.providerId = {
        $eq: user.providerId,
      };

      filterQuery.status = {
        $nin: [OrderStatus.Pending],
        // isPaid: true,
      };
    }

    if (providerOrderId) {
      filterQuery.providerOrderId = providerOrderId;
    }

    if (externalId) {
      filterQuery = {
        ...filterQuery,
        externalId: { $regex: escapeRegExp(externalId), $options: 'i' },
      };
    }

    if (externalIds) {
      filterQuery = {
        ...filterQuery,
        $or: [
          {
            externalId: { $in: externalIds.split(',') },
          },
        ],
      };
    }

    if (productId) {
      const lineItems = await this.lineItemRepository.findAll({
        productId,
      });

      filterQuery.lineItemIds = {
        $in: lineItems.map((lineItem) => lineItem._id),
      };
    }

    if (trackingNumber) {
      filterQuery['tracking.trackingNumber'] = trackingNumber;
    }

    if (shippingType) {
      filterQuery.shippingType = shippingType;
    }

    if (storeId) {
      filterQuery = {
        ...filterQuery,
        storeId,
      };
    }

    if (providerId) {
      filterQuery = {
        ...filterQuery,
        providerId,
      };
    }

    if (referrerId) {
      filterQuery.referrerId = referrerId;
    }

    if (referrerEmail) {
      const referrer = await this.userRepository.findOne(
        {
          email: referrerEmail,
        },
        {
          select: ['_id'],
        },
      );

      filterQuery.referrerId = referrer?._id;
    }

    if (user.role?.name === RoleType.Referrer) {
      filterQuery.referrerId = user._id;
    }

    if (trackingStatus) {
      if (trackingStatus === TrackingStatus.TrackingNumberMissing) {
        filterQuery['tracking.trackingNumber'] = {
          $exists: false,
        };
      } else if (trackingStatus === TrackingStatus.NotDelivered) {
        filterQuery.trackingStatus = {
          $ne: TrackingStatus.Delivered,
        };
      } else {
        filterQuery.trackingStatus = trackingStatus;
      }
    }

    if (shippingMethod) {
      filterQuery.shippingMethod = shippingMethod;
    }

    if (from && to) {
      applyDateFilters(filterQuery, from, to);
    }

    if (country) {
      switch (country) {
        case 'China': {
          filterQuery.providerId = {
            ...filterQuery.providerId,
            $in: chinaProviders.map((provider) => provider._id),
          };

          break;
        }

        case 'Non-China': {
          filterQuery.providerId = {
            $in: nonChinaProviders.map((provider) => provider._id),
          };

          break;
        }

        case 'Stock': {
          filterQuery.providerId = {
            $in: stockProviders.map((provider) => provider._id),
          };

          break;
        }
        // No default
      }
    }

    await this.applyAdminScope(filterQuery, user);

    const emailFilterPipeline = [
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
        $match: {
          'user.email': email,
        },
      },
    ];

    const mainPipeline = [
      {
        $match: filterQuery,
      },
      ...(email ? emailFilterPipeline : []),
      {
        $facet: {
          totalOrder: [
            {
              $count: 'totalOrder',
            },
          ],
          totalMoney: [
            {
              $match: {
                status: {
                  $nin: [OrderStatus.Pending, OrderStatus.Canceled, OrderStatus.Refunded],
                },
                isPaid: true,
              },
            },
            {
              $group: {
                _id: null,
                totalMoney: { $sum: '$total' },
              },
            },
          ],
          statusCounts: [
            {
              $group: {
                _id: '$status',
                count: { $sum: 1 },
              },
            },
          ],
          total: [
            {
              $match: {
                ...(status && { status }),
                ...(archived && { archived }),
              },
            },
            {
              $group: {
                _id: null,
                totalItem: { $sum: { $size: '$lineItemIds' } },
                totalQuantity: { $sum: '$quantity' },
              },
            },
          ],
          // Dashboard: số đơn + tiền (cùng điều kiện với totalMoney) theo ngày UTC
          ...(daily && {
            daily: [
              {
                $group: {
                  _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                  orders: { $sum: 1 },
                  amount: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $eq: ['$isPaid', true] },
                            { $not: [{ $in: ['$status', [OrderStatus.Pending, OrderStatus.Canceled, OrderStatus.Refunded]] }] },
                          ],
                        },
                        '$total',
                        0,
                      ],
                    },
                  },
                },
              },
              { $sort: { _id: 1 } },
            ],
          }),
        },
      },
    ];

    console.time('getStatistics');
    const resultArray: Array<{
      totalOrder: Array<{ totalOrder: number } | undefined>;
      totalMoney: Array<{ totalMoney: number } | undefined>;
      statusCounts: Array<{
        _id: OrderStatus;
        count: number;
      }>;
      total: Array<
        | {
            _id: null;
            totalItem: number;
            totalQuantity: number;
          }
        | undefined
      >;
      daily?: Array<{ _id: string; orders: number; amount: number }>;
    }> = await this.orderRepository.raw(mainPipeline);
    console.timeEnd('getStatistics');
    // console.log('🚀 ~ OrderService ~ resultArray:', resultArray[0]);

    const result = resultArray[0];

    const statistic: Record<string, number> = {};
    // let totalCount = 0;

    // ! for tracking number missing
    let trackingMissingCount = 0;
    let trackingMissingQuery = getTrackingMissingQuery(chinaProviders, providerId);

    if (trackingMissingQuery) {
      trackingMissingQuery = {
        ...filterQuery,
        ...trackingMissingQuery,
      };

      trackingMissingCount = await this.orderRepository.getTotal(trackingMissingQuery);
    }

    for (const countStatus of result.statusCounts) {
      const { _id: statusName, count } = countStatus;
      statistic[statusName] = count;
      // totalCount += count;
    }

    statistic[OrderStatus.TrackingMissing] = trackingMissingCount;

    if (trackingMissingCount > 0) {
      let processingCountQuery = getProcessingQuery(chinaProviders, providerId);

      processingCountQuery = {
        ...filterQuery,
        ...processingCountQuery,
      };

      const processingCount = await this.orderRepository.getTotal(processingCountQuery);

      statistic[OrderStatus.Processing] = processingCount;
    }

    if (process.env.IS_PROD && (user.role?.name === RoleType.Seller || user.role?.name === RoleType.SellerManager)) {
      statistic[OrderStatus.InProduction] =
        (statistic[OrderStatus.InProduction] || 0) +
        (statistic[OrderStatus.ShipOut] || 0) +
        (statistic[OrderStatus.ShipmentReceived] || 0) +
        (statistic[OrderStatus.Manifest] || 0) +
        (statistic[OrderStatus.USArrival] || 0) +
        (statistic[OrderStatus.CarrierReceived] || 0);

      delete statistic[OrderStatus.ShipOut];
      delete statistic[OrderStatus.ShipmentReceived];
      delete statistic[OrderStatus.Manifest];
      delete statistic[OrderStatus.USArrival];
      delete statistic[OrderStatus.CarrierReceived];
    }

    statistic.total = result.totalOrder[0] ? result.totalOrder[0].totalOrder : 0;
    statistic.totalMoney = result.totalMoney[0] ? result.totalMoney[0].totalMoney : 0;

    statistic.totalItem = result.total[0] ? result.total[0]?.totalItem : 0;
    statistic.totalQuantity = result.total[0] ? result.total[0]?.totalQuantity : 0;

    if (daily) {
      return {
        ...statistic,
        daily: (result.daily ?? []).map((d) => ({ date: d._id, orders: d.orders, amount: d.amount })),
      };
    }

    return statistic;
  }

  // Thống kê theo sản phẩm (admin): gom line item theo productCode trong khoảng + toàn bộ filter
  // đang chọn trên trang All Orders. Mọi status được đếm (chỉ lọc status khi người dùng chọn tab status).
  // Tiền tính theo line item: totalCost = Σ item.total, baseCost = Σ item.basePrice × quantity.
  async getProductStatistics(getOrderStatisticsDto: GetOrderStatisticsDto, user: UserDocument): Promise<ProductStatistics> {
    const {
      status,
      from,
      to,
      storeId,
      email,
      providerId,
      departmentId,
      search,
      externalId,
      productId,
      trackingNumber,
      shippingType,
      providerOrderId,
      trackingStatus,
      externalIds,
      country,
      shippingMethod,
      referrerId,
      referrerEmail,
    } = getOrderStatisticsDto;

    const allProviders = await this.providerRepository.findAll({}, { select: ['name', 'country', 'code', 'type'] });
    const chinaProviders = allProviders.filter((provider) => provider.country === 'China');
    const nonChinaProviders = allProviders.filter((provider) => provider.country !== 'China');
    const stockProviders = allProviders.filter((provider) => provider.type === ProviderType.Stock);

    let filterQuery: FilterQuery<OrderDocument> = {
      archived: { $ne: true },
      deletedAt: { $exists: false },
      partnerEnv: { $ne: 'test' },
    };

    // Endpoint chỉ Admin/SuperAdmin gọi → không áp seller self-scope, nhưng admin vẫn lọc được theo department.
    if (departmentId) {
      const userDepartments = await this.userRepository.findAll({ departmentId }, { select: ['_id'] });
      filterQuery.userId = { $in: userDepartments.map((userDepartment) => userDepartment._id) };
    }

    if (search) {
      filterQuery.$or = [{ code: search }, { _id: search }];
    }

    if (providerOrderId) {
      filterQuery.providerOrderId = providerOrderId;
    }

    if (externalId) {
      filterQuery.externalId = { $regex: escapeRegExp(externalId), $options: 'i' };
    }

    if (externalIds) {
      filterQuery.$or = [{ externalId: { $in: externalIds.split(',') } }];
    }

    if (productId) {
      const lineItems = await this.lineItemRepository.findAll({ productId });
      filterQuery.lineItemIds = { $in: lineItems.map((lineItem) => lineItem._id) };
    }

    if (trackingNumber) {
      filterQuery['tracking.trackingNumber'] = trackingNumber;
    }

    if (shippingType) {
      filterQuery.shippingType = shippingType;
    }

    if (storeId) {
      filterQuery.storeId = storeId;
    }

    if (providerId) {
      filterQuery.providerId = providerId;
    }

    if (referrerId) {
      filterQuery.referrerId = referrerId;
    }

    if (referrerEmail) {
      const referrer = await this.userRepository.findOne({ email: referrerEmail }, { select: ['_id'] });
      filterQuery.referrerId = referrer?._id;
    }

    if (trackingStatus) {
      if (trackingStatus === TrackingStatus.TrackingNumberMissing) {
        filterQuery['tracking.trackingNumber'] = { $exists: false };
      } else if (trackingStatus === TrackingStatus.NotDelivered) {
        filterQuery.trackingStatus = { $ne: TrackingStatus.Delivered };
      } else {
        filterQuery.trackingStatus = trackingStatus;
      }
    }

    if (shippingMethod) {
      filterQuery.shippingMethod = shippingMethod;
    }

    if (from && to) {
      applyDateFilters(filterQuery, from, to);
    }

    if (country) {
      switch (country) {
        case 'China': {
          filterQuery.providerId = { ...filterQuery.providerId, $in: chinaProviders.map((provider) => provider._id) };
          break;
        }
        case 'Non-China': {
          filterQuery.providerId = { $in: nonChinaProviders.map((provider) => provider._id) };
          break;
        }
        case 'Stock': {
          filterQuery.providerId = { $in: stockProviders.map((provider) => provider._id) };
          break;
        }
        // No default
      }
    }

    await this.applyAdminScope(filterQuery, user);

    // status lọc Ở TỪNG facet byProduct/byUser/totals (không đưa vào $match gốc) để byStatus luôn
    // hiển thị đầy đủ phân bố trạng thái, làm thanh điều hướng lọc.
    const statusMatch = status ? [{ $match: { status } }] : [];

    const pipeline = [
      { $match: filterQuery },
      { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      ...(email ? [{ $match: { 'user.email': email } }] : []),
      { $lookup: { from: 'lineItems', localField: '_id', foreignField: 'orderId', as: 'items' } },
      { $unwind: '$items' },
      { $addFields: { 'items._groupCode': { $ifNull: ['$items.productCode', 'UNKNOWN'] } } },
      {
        // baseCost (order-level) KHÔNG tính ở đây — unwind item sẽ nhân đôi. Tính riêng ở baseAggPipeline bên dưới.
        $facet: {
          byStatus: [
            {
              $group: {
                _id: '$status',
                orderIds: { $addToSet: '$_id' },
                quantity: { $sum: '$items.quantity' },
                totalCost: { $sum: { $ifNull: ['$items.total', 0] } },
              },
            },
            { $addFields: { orderCount: { $size: '$orderIds' } } },
            { $project: { orderIds: 0 } },
            { $sort: { orderCount: -1 } },
          ],
          byProduct: [
            ...statusMatch,
            {
              $group: {
                _id: '$items._groupCode',
                productTitle: { $first: '$items.productTitle' },
                quantity: { $sum: '$items.quantity' },
                lineCount: { $sum: 1 },
                totalCost: { $sum: { $ifNull: ['$items.total', 0] } },
                orderIds: { $addToSet: '$_id' },
                // Mockup đại diện: id mockup đầu tiên (non-null) của sản phẩm → lookup ảnh thumb.
                mockupId: { $max: { $arrayElemAt: ['$items.mockupIds', 0] } },
              },
            },
            { $lookup: { from: 'images', localField: 'mockupId', foreignField: '_id', as: '_mockup' } },
            {
              $addFields: {
                orderCount: { $size: '$orderIds' },
                mockupThumb: { $ifNull: [{ $arrayElemAt: ['$_mockup.thumbUrl', 0] }, { $arrayElemAt: ['$_mockup.url', 0] }] },
              },
            },
            { $project: { orderIds: 0, mockupId: 0, _mockup: 0 } },
            { $sort: { quantity: -1 } },
          ],
          byUser: [
            ...statusMatch,
            {
              $group: {
                _id: { userId: '$userId', productCode: '$items._groupCode' },
                userName: { $first: '$user.fullName' },
                userEmail: { $first: '$user.email' },
                productTitle: { $first: '$items.productTitle' },
                quantity: { $sum: '$items.quantity' },
                lineCount: { $sum: 1 },
                totalCost: { $sum: { $ifNull: ['$items.total', 0] } },
                orderIds: { $addToSet: '$_id' },
              },
            },
            {
              $group: {
                _id: '$_id.userId',
                userName: { $first: '$userName' },
                userEmail: { $first: '$userEmail' },
                productTypeCount: { $sum: 1 },
                quantity: { $sum: '$quantity' },
                lineCount: { $sum: '$lineCount' },
                totalCost: { $sum: '$totalCost' },
                orderIdGroups: { $push: '$orderIds' },
                products: {
                  $push: {
                    productCode: '$_id.productCode',
                    productTitle: '$productTitle',
                    quantity: '$quantity',
                    lineCount: '$lineCount',
                    orderCount: { $size: '$orderIds' },
                    totalCost: '$totalCost',
                  },
                },
              },
            },
            {
              // Số đơn distinct của user = hợp các tập order id across sản phẩm (tránh đếm trùng đơn nhiều item).
              $addFields: {
                orderCount: {
                  $size: { $reduce: { input: '$orderIdGroups', initialValue: [], in: { $setUnion: ['$$value', '$$this'] } } },
                },
              },
            },
            { $project: { orderIdGroups: 0 } },
            { $sort: { quantity: -1 } },
          ],
          totals: [
            ...statusMatch,
            {
              $group: {
                _id: null,
                quantity: { $sum: '$items.quantity' },
                // lineCount: tổng số line item (SKU) khớp filter — khác quantity (tổng số lượng sản phẩm).
                lineCount: { $sum: 1 },
                totalCost: { $sum: { $ifNull: ['$items.total', 0] } },
                orderIds: { $addToSet: '$_id' },
                userIds: { $addToSet: '$userId' },
              },
            },
            {
              $project: {
                quantity: 1,
                lineCount: 1,
                totalCost: 1,
                orderCount: { $size: '$orderIds' },
                userCount: { $size: '$userIds' },
              },
            },
          ],
        },
      },
    ] as PipelineStage[];

    // Base cost Ở MỨC ĐƠN (order.baseCost) — group KHÔNG unwind item để không nhân đôi. Tôn trọng cùng filter
    // + email + status (status là field order nên match trực tiếp được). Chỉ Admin/SuperAdmin gọi endpoint này.
    const baseAggPipeline = [
      { $match: filterQuery },
      ...(email
        ? [
            { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
            { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
            { $match: { 'user.email': email } },
          ]
        : []),
      ...statusMatch,
      {
        $group: {
          _id: '$userId',
          baseCost: { $sum: { $ifNull: ['$baseCost', 0] } },
          ordersWithBase: { $sum: { $cond: [{ $gt: ['$baseCost', 0] }, 1, 0] } },
        },
      },
    ] as PipelineStage[];

    const emailMatchStages = email
      ? [
          { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
          { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
          { $match: { 'user.email': email } },
        ]
      : [];

    // Tab "Tài chính" — doanh thu/refund/cancel Ở MỨC ĐƠN, tôn trọng cùng filter + email + status chip
    // (cost dùng lại totalBaseCost tính ở baseAggPipeline, cùng tiêu chí nên không cần facet riêng).
    const financialAggPipeline = [
      { $match: filterQuery },
      ...emailMatchStages,
      ...statusMatch,
      {
        $facet: {
          // Doanh thu: mọi đơn đã thu tiền (isPaid=true, khác Pending) — kể cả đơn Cancel/Refund.
          revenue: [
            { $match: { isPaid: true, status: { $ne: OrderStatus.Pending } } },
            { $group: { _id: null, total: { $sum: { $ifNull: ['$total', 0] } } } },
          ],
          refund: [{ $group: { _id: null, total: { $sum: { $ifNull: ['$refundAmount', 0] } } } }],
          // Cancel: chỉ tham khảo (KHÔNG trừ netProfit) — công ty không hoàn tiền khi cancel mà không chọn hoàn.
          cancel: [
            { $match: { status: OrderStatus.Canceled } },
            { $group: { _id: null, total: { $sum: { $ifNull: ['$total', 0] } } } },
          ],
          costByProvider: [
            { $match: { baseCost: { $gt: 0 } } },
            { $group: { _id: '$providerId', totalCost: { $sum: '$baseCost' }, orderCount: { $sum: 1 } } },
            { $sort: { totalCost: -1 } },
          ],
        },
      },
    ] as PipelineStage[];

    // "Đơn thiếu basecost" — tiêu chí riêng giống OrbitBaseCostSyncJob (status IN_PRODUCTION_ONWARD_STATUSES
    // + baseCost null), KHÔNG phụ thuộc status chip vì đây là tiêu chí xác định "thiếu", không phải hiển thị.
    const missingBaseCostAggPipeline = [
      { $match: filterQuery },
      ...emailMatchStages,
      { $match: { status: { $in: [...IN_PRODUCTION_ONWARD_STATUSES] }, baseCost: null } },
      { $group: { _id: '$status', orderCount: { $sum: 1 } } },
    ] as PipelineStage[];

    const resultArray: Array<{
      byStatus: Array<{
        _id: string | null;
        orderCount: number;
        quantity: number;
        totalCost: number;
      }>;
      byProduct: Array<{
        _id: string;
        productTitle?: string;
        quantity: number;
        lineCount: number;
        orderCount: number;
        mockupThumb?: string | null;
        totalCost: number;
      }>;
      byUser: Array<{
        _id: string | null;
        userName?: string;
        userEmail?: string;
        orderCount: number;
        productTypeCount: number;
        quantity: number;
        lineCount: number;
        totalCost: number;
        products: Array<{
          productCode: string;
          productTitle?: string;
          quantity: number;
          lineCount: number;
          orderCount: number;
          totalCost: number;
        }>;
      }>;
      totals: Array<{
        quantity: number;
        lineCount: number;
        totalCost: number;
        orderCount: number;
        userCount: number;
      }>;
    }> = await this.orderRepository.raw(pipeline);

    const baseAgg: Array<{ _id: string | null; baseCost: number; ordersWithBase: number }> =
      await this.orderRepository.raw(baseAggPipeline);

    const financialResultArray: Array<{
      revenue: Array<{ total: number }>;
      refund: Array<{ total: number }>;
      cancel: Array<{ total: number }>;
      costByProvider: Array<{ _id: string | null; totalCost: number; orderCount: number }>;
    }> = await this.orderRepository.raw(financialAggPipeline);

    const missingBaseCostAgg: Array<{ _id: string; orderCount: number }> =
      await this.orderRepository.raw(missingBaseCostAggPipeline);

    const raw = resultArray[0];
    const round2 = (value?: number) => Math.round((value ?? 0) * 100) / 100;

    // baseCost (order-level) theo user + tổng.
    const baseByUser = new Map<string, { baseCost: number; hasBaseCost: boolean }>();
    let totalBaseCost = 0;
    let ordersWithBaseTotal = 0;
    for (const entry of baseAgg) {
      baseByUser.set(String(entry._id), { baseCost: round2(entry.baseCost), hasBaseCost: (entry.ordersWithBase ?? 0) > 0 });
      totalBaseCost += entry.baseCost ?? 0;
      ordersWithBaseTotal += entry.ordersWithBase ?? 0;
    }

    const byStatus = (raw?.byStatus ?? []).map((statusStat) => ({
      status: statusStat._id ?? 'Unknown',
      orderCount: statusStat.orderCount ?? 0,
      quantity: statusStat.quantity ?? 0,
      totalCost: round2(statusStat.totalCost),
    }));

    const byProduct = (raw?.byProduct ?? []).map((product) => ({
      productCode: product._id,
      productTitle: product.productTitle || product._id,
      quantity: product.quantity ?? 0,
      lineCount: product.lineCount ?? 0,
      orderCount: product.orderCount ?? 0,
      mockupThumb: product.mockupThumb || undefined,
      totalCost: round2(product.totalCost),
    }));

    const byUser = (raw?.byUser ?? []).map((userStat) => {
      const base = baseByUser.get(String(userStat._id ?? null));

      return {
        userId: userStat._id ?? null,
        userName: userStat.userName,
        userEmail: userStat.userEmail,
        orderCount: userStat.orderCount ?? 0,
        productTypeCount: userStat.productTypeCount ?? 0,
        quantity: userStat.quantity ?? 0,
        totalCost: round2(userStat.totalCost),
        baseCost: base?.baseCost ?? 0,
        hasBaseCost: base?.hasBaseCost ?? false,
        products: (userStat.products ?? [])
          .map((product) => ({
            productCode: product.productCode,
            productTitle: product.productTitle || product.productCode,
            quantity: product.quantity ?? 0,
            lineCount: product.lineCount ?? 0,
            orderCount: product.orderCount ?? 0,
            totalCost: round2(product.totalCost),
          }))
          .sort((a, b) => b.quantity - a.quantity),
      };
    });

    const totalsDoc = raw?.totals?.[0];

    // ---- Tab "Tài chính" ----
    const financialRaw = financialResultArray[0];
    const revenue = financialRaw?.revenue?.[0]?.total ?? 0;
    const refundAmount = financialRaw?.refund?.[0]?.total ?? 0;
    const cancelAmount = financialRaw?.cancel?.[0]?.total ?? 0;
    const cost = totalBaseCost;
    // Net profit KHÔNG trừ cancelAmount: company giữ tiền đơn cancel không hoàn (quy ước dùng chung Dashboard).
    const netProfit = revenue - refundAmount - cost;
    const providerNameById = new Map(allProviders.map((provider) => [String(provider._id), provider.name]));

    const costByProvider = (financialRaw?.costByProvider ?? []).map((entry) => ({
      providerId: entry._id ?? null,
      providerName: (entry._id && providerNameById.get(String(entry._id))) || 'Unknown',
      totalCost: round2(entry.totalCost),
      orderCount: entry.orderCount ?? 0,
    }));

    const missingBaseCostByStatus = missingBaseCostAgg.map((entry) => ({
      status: entry._id,
      orderCount: entry.orderCount ?? 0,
    }));
    const missingBaseCostCount = missingBaseCostByStatus.reduce((sum, entry) => sum + entry.orderCount, 0);

    return {
      summary: {
        orderCount: totalsDoc?.orderCount ?? 0,
        productTypeCount: byProduct.length,
        userCount: totalsDoc?.userCount ?? 0,
        totalQuantity: totalsDoc?.quantity ?? 0,
        totalCost: round2(totalsDoc?.totalCost),
        totalBaseCost: round2(totalBaseCost),
        hasBaseCost: ordersWithBaseTotal > 0,
      },
      byStatus,
      byProduct,
      byUser,
      financial: {
        totalItem: totalsDoc?.lineCount ?? 0,
        revenue: round2(revenue),
        refundAmount: round2(refundAmount),
        cancelAmount: round2(cancelAmount),
        cost: round2(cost),
        netProfit: round2(netProfit),
        marginPercent: revenue > 0 ? round2((netProfit / revenue) * 100) : 0,
        costRatioPercent: revenue > 0 ? round2((cost / revenue) * 100) : 0,
        missingBaseCostCount,
        missingBaseCostByStatus,
        costByProvider,
      },
    };
  }

  async getStatisticsDepartment(getStatisticDto: GetStatisticsDto, user?: UserDocument) {
    const { from, to } = getStatisticDto;

    const filterQuery: FilterQuery<OrderDocument> = {
      archived: {
        $ne: true,
      },
      deletedAt: {
        $exists: false,
      },
      // Partner test orders never counted in stats
      partnerEnv: { $ne: 'test' },
    };

    if (from && to) {
      applyDateFilters(filterQuery, from, to);
    }

    if (user) {
      await this.applyAdminScope(filterQuery, user);
    }

    const queryArray = [
      {
        $match: filterQuery,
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
        $lookup: {
          from: 'departments',
          localField: 'user.departmentId',
          foreignField: '_id',
          as: 'department',
        },
      },
      {
        $unwind: {
          path: '$department',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $group: {
          _id: '$department.name',
          count: { $sum: 1 },
        },
      },
    ];

    return await this.orderRepository.raw<Array<{ _id: string; count: number }>>(queryArray);
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async getStatisticDashboard(
    getStatisticDashboardDto: GetStatisticDashboardDto,
    user: UserDocument,
  ): Promise<StatisticDto[]> {
    const today = new Date();
    const currentWeek = getWeekNumber(today);
    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();
    const { type, departmentId } = getStatisticDashboardDto;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let statistic: StatisticDto[] = [];
    // Partner test orders never counted in dashboard
    const filterQuery = { partnerEnv: { $ne: 'test' } } as FilterQuery<OrderDocument>;

    let userIds: string[] = [];

    if ((user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin) || user.role?.name === RoleType.Manager) {
      if (departmentId) {
        const userDepartments = await this.userRepository.findAll({
          departmentId,
        });
        userIds = userDepartments.map((userDepartment) => userDepartment._id);
      }
    } else {
      if (!process.env.IS_PROD && user.role?.name === RoleType.SellerManager) {
        if (user.departmentId) {
          const sellers = await this.userRepository.findAll(
            {
              departmentId: user.departmentId,
            },
            {
              select: ['_id'],
            },
          );
          userIds = sellers.map((seller) => seller._id);
        } else {
          userIds = [user._id];
        }
      } else if (
        user.role?.name &&
        ![
          RoleType.Admin,
          RoleType.SuperAdmin,
          RoleType.Shipment,
          RoleType.Logistics,
          RoleType.SellerManager,
          RoleType.Provider,
          RoleType.Accountant,
        ].includes(user.role.name)
      ) {
        userIds = [user._id];
      }
    }

    if (userIds.length > 0 || departmentId) {
      filterQuery.userId = {
        $in: userIds,
      };
    }

    if (user.role?.name === RoleType.Provider) {
      filterQuery.providerId = user.providerId;

      filterQuery.status = {
        $nin: [OrderStatus.Pending],
      };
    }

    await this.applyAdminScope(filterQuery, user);

    switch (type) {
      case OrderStatisticChartType.Week: {
        const last7Days = calculateDateWeek();
        const calculateDateWeeks = last7Days.map(async (date) => {
          const from = structuredClone(date);
          const to = structuredClone(date);
          const subFilter = { ...filterQuery };

          applyDateFilters(subFilter, from, to);

          const count = await this.orderModel.count({ ...subFilter });

          return {
            [date.toLocaleDateString().slice(0, 10)]: count,
          };
        });

        const results = await Promise.all(calculateDateWeeks);

        for (const result of results) {
          const [date, count] = Object.entries(result)[0];
          statistic.push({
            name: date,
            orders: count,
          });
        }

        break;
      }

      case OrderStatisticChartType.Month: {
        const lastMonths = calculateDateMonth();
        const groupByDateMonth = lastMonths.map(async (date) => {
          const from = structuredClone(date);
          const to = structuredClone(date);
          const subFilter = { ...filterQuery };

          applyDateFilters(subFilter, from, to);

          const count = await this.orderModel.count({ ...subFilter });

          return {
            [date.toLocaleDateString().slice(0, 10)]: count,
          };
        });

        const results = await Promise.all(groupByDateMonth);

        for (const result of results) {
          const [date, count] = Object.entries(result)[0];
          statistic.push({
            name: date,
            orders: count,
          });
        }

        break;
      }

      case OrderStatisticChartType.ThreeMonth: {
        let subFilter = { ...filterQuery };
        const quarter = Math.floor(currentMonth / 3) - 1;
        const fromMonth = quarter * 3;
        const toMonth = fromMonth + 2;

        const startWeek = getWeekNumber(new Date(currentYear, fromMonth, 1));
        subFilter = {
          ...subFilter,
          createdAt: {
            $gte: new Date(currentYear, fromMonth, 1),
            $lt: new Date(currentYear, toMonth + 1, 1),
          },
        };

        const results = await this.orderModel.aggregate([
          { $match: subFilter },
          {
            $group: {
              _id: {
                year: { $year: '$createdAt' },
                week: { $week: '$createdAt' },
              },
              count: { $sum: 1 },
            },
          },
          {
            $sort: {
              '_id.year': -1,
              '_id.week': -1,
            },
          },
          {
            $limit: 12,
          },
        ]);

        for (const result of results.reverse()) {
          const {
            _id: { year, week },
            count,
          } = result;

          statistic.push({
            name: `${week}/${year}`,
            orders: count,
          });
        }

        const weekPicked = new Set(statistic.map((item) => item.name));

        for (let week = startWeek; week <= currentWeek; week++) {
          if (!weekPicked.has(`${week}/${currentYear}`)) {
            statistic.push({
              name: `${week}/${currentYear}`,
              orders: 0,
            });
          }
        }

        statistic = statistic.sort((a, b) => {
          const weekA = Number(a.name.split('/')[0]);
          const weekB = Number(b.name.split('/')[0]);

          return weekA - weekB;
        });

        break;
      }

      case OrderStatisticChartType.Year: {
        let subFilter = { ...filterQuery };
        subFilter = {
          ...subFilter,
          createdAt: {
            $gte: new Date(currentYear, 0, 1),
          },
        };
        const results = await this.orderModel.aggregate([
          {
            $match: subFilter,
          },
          {
            $group: {
              _id: {
                year: { $year: '$createdAt' },
                month: { $month: '$createdAt' },
              },
              count: { $sum: 1 },
            },
          },
          {
            $sort: {
              '_id.year': -1,
              '_id.month': -1,
            },
          },
          {
            $limit: 12,
          },
        ]);

        for (const result of results.reverse()) {
          const {
            _id: { year, month },
            count,
          } = result;

          statistic.push({
            name: `${month}/${year}`,
            orders: count,
          });
        }

        const monthPicked = new Set(statistic.map((item) => item.name));

        for (let month = 1; month <= currentMonth; month++) {
          if (!monthPicked.has(`${month}/${currentYear}`)) {
            statistic.push({
              name: `${month}/${currentYear}`,
              orders: 0,
            });
          }
        }

        statistic = statistic.sort((a, b) => {
          const monthA = Number(a.name.split('/')[0]);
          const monthB = Number(b.name.split('/')[0]);

          return monthA - monthB;
        });

        break;
      }

      default: {
        break;
      }
    }

    return statistic;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async getOrders(
    getOrdersDto: GetOrdersDto,
    user: UserDocument,
  ): Promise<{
    total: number;
    data: OrderDocument[];
  }> {
    const {
      limit,
      page,
      status,
      from,
      to,
      singleItem,
      search,
      storeId,
      externalId,
      providerId,
      departmentId,
      trackingNumber,
      trackingNumberIn,
      productId,
      email,
      sort,
      order: sortOrder,
      archived,
      shippingType,
      providerOrderId,
      trackingStatus,
      externalIds,
      country,
      shippingMethod,
      scan,
      cacheKey,
      referrerId,
      referrerEmail,
      isExport,
      reviewStatus,
      missingBaseCost,
      designIncomplete7d,
    } = getOrdersDto;

    const allProviders = await this.providerRepository.findAll(
      {},
      {
        select: ['name', 'country', 'code', 'type'],
      },
    );

    const chinaProviders = allProviders.filter((provider) => provider.country === 'China');
    const nonChinaProviders = allProviders.filter((provider) => provider.country !== 'China');
    const stockProviders = allProviders.filter((provider) => provider.type === ProviderType.Stock);

    let filterQuery: FilterQuery<OrderEntity> = {
      deletedAt: {
        $exists: false,
      },
      // Partner API test orders never appear in admin UI
      partnerEnv: { $ne: 'test' },
    };

    filterQuery = archived
      ? {
          ...filterQuery,
          archived: true,
        }
      : {
          ...filterQuery,
          archived: { $ne: true },
        };

    if (cacheKey) {
      const ids = await this.redisCacheService.getList(`orders:${cacheKey}`);
      filterQuery._id = {
        $in: ids,
      };
    }

    if (status) {
      if (status === OrderStatus.TrackingMissing) {
        const trackingMissingQuery = getTrackingMissingQuery(chinaProviders, providerId);

        if (trackingMissingQuery) {
          filterQuery = {
            ...filterQuery,
            ...trackingMissingQuery,
          };
        }
      } else if (status === OrderStatus.Processing) {
        const processingQuery = getProcessingQuery(chinaProviders, providerId);

        filterQuery = {
          ...filterQuery,
          ...processingQuery,
        };
      } else if (status === OrderStatus.InProduction && process.env.IS_PROD) {
        filterQuery.status = {
          $in: [
            OrderStatus.InProduction,
            OrderStatus.ShipOut,
            OrderStatus.ShipmentReceived,
            OrderStatus.Manifest,
            OrderStatus.USArrival,
            OrderStatus.CarrierReceived,
          ],
        };
      } else {
        filterQuery.status = status;
      }
    }

    if (reviewStatus) {
      filterQuery.reviewStatus = reviewStatus;
    }

    if (providerId) {
      filterQuery.providerId = {
        $eq: providerId,
      };
    }

    if (referrerId) {
      filterQuery.referrerId = referrerId;
    }

    if (referrerEmail) {
      const referrer = await this.userRepository.findOne(
        {
          email: referrerEmail,
        },
        {
          select: ['_id'],
        },
      );

      filterQuery.referrerId = referrer?._id;
    }

    if (user.role?.name === RoleType.Provider) {
      filterQuery.providerId = {
        ...filterQuery.providerId,
        $eq: user.providerId,
      };

      filterQuery.status = {
        // $nin: [OrderStatus.Pending, OrderStatus.Refunded, OrderStatus.Canceled],
        ...(filterQuery.status
          ? { $eq: filterQuery.status }
          : {
              $in: [OrderStatus.Processing],
            }),
      };
    }

    let userIds: string[] = [];

    if (
      (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin) ||
      user.role?.name === RoleType.Manager ||
      user.role?.name === RoleType.Support
    ) {
      if (departmentId) {
        const userDepartments = await this.userRepository.findAll(
          {
            departmentId,
          },
          {
            select: ['_id'],
          },
        );
        userIds = userDepartments.map((userDepartment) => userDepartment._id);
      }
    } else {
      if (user.role?.name === RoleType.SellerManager) {
        if (user.departmentId) {
          const sellers = await this.userRepository.findAll(
            {
              departmentId: user.departmentId,
            },
            {
              select: ['_id'],
            },
          );
          userIds = sellers.map((seller) => seller._id);
        } else {
          userIds = [user._id];
        }
      } else if (
        user.role?.name &&
        ![
          RoleType.Admin,
          RoleType.SuperAdmin,
          RoleType.Shipment,
          RoleType.Logistics,
          RoleType.Provider,
          RoleType.Accountant,
          // ProductManager không bị khoá về userId riêng — phạm vi của họ áp theo sản phẩm (applyAdminScope).
          RoleType.ProductManager,
        ].includes(user.role.name)
      ) {
        userIds = [user._id];
      }
    }

    console.log('🚀 ~ getOrders ~ user._id:', user._id, 'role:', user.role?.name, 'userIds:', userIds);

    if (userIds.length > 0) {
      filterQuery.userId = {
        $in: userIds,
      };
    }

    console.log('🚀 ~ getOrders ~ filterQuery:', JSON.stringify(filterQuery));

    if (externalId) {
      filterQuery = {
        ...filterQuery,
        $or: [
          {
            externalId: { $regex: escapeRegExp(externalId), $options: 'i' },
          },
        ],
      };
    }

    if (externalIds?.length) {
      filterQuery = {
        ...filterQuery,
        $or: [
          {
            externalId: { $in: externalIds.split(',') },
          },
        ],
      };
    }

    applyDateFilters(filterQuery, from, to);

    // Quick-filter "Thiếu basecost" (từ tab Tài chính) — override status: đúng tiêu chí
    // OrbitBaseCostSyncJob dùng để quét (IN_PRODUCTION_ONWARD_STATUSES + baseCost null).
    if (missingBaseCost) {
      filterQuery.status = { $in: [...IN_PRODUCTION_ONWARD_STATUSES] };
      filterQuery.baseCost = null;
    }

    // Quick-filter "Chưa đầy đủ design (7 ngày)": đơn 7 ngày gần nhất có file design/mockup (diện đẩy Orbit)
    // chưa đẩy xong hết hoặc có file lỗi — override date range về đúng 7 ngày, bất kể from/to người dùng chọn.
    if (designIncomplete7d) {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      filterQuery.createdAt = { $gte: sevenDaysAgo };
      filterQuery._id = { $in: await this.findDesignIncompleteOrderIds(sevenDaysAgo) };
    }

    if (singleItem) {
      filterQuery.lineItems = { $size: 1 };
    }

    if (storeId) {
      filterQuery.storeId = storeId;
    }

    if (email) {
      const userOrder = await this.userRepository.findOne({
        email,
      });

      filterQuery.userId = userOrder?._id;
    }

    if (country) {
      switch (country) {
        case 'China': {
          filterQuery.providerId = {
            ...filterQuery.providerId,
            $in: chinaProviders.map((provider) => provider._id),
          };

          break;
        }

        case 'Non-China': {
          filterQuery.providerId = {
            $in: nonChinaProviders.map((provider) => provider._id),
          };

          break;
        }

        case 'Stock': {
          filterQuery.providerId = {
            $in: stockProviders.map((provider) => provider._id),
          };

          break;
        }
        // No default
      }
    }

    if (trackingNumberIn) {
      filterQuery['tracking.trackingNumber'] = {
        $in: trackingNumberIn.split(','),
      };
    } else if (trackingNumber) {
      filterQuery['tracking.trackingNumber'] = trackingNumber;
    }

    if (providerOrderId) {
      filterQuery.providerOrderId = providerOrderId;
    }

    if (productId) {
      const lineItems = await this.lineItemRepository.findAll({
        productId,
      });

      filterQuery.lineItemIds = {
        $in: lineItems.map((lineItem) => lineItem._id),
      };
    }

    if (shippingType) {
      filterQuery.shippingType = shippingType;
    }

    if (search) {
      filterQuery.$or = [
        {
          code: search,
        },
        {
          _id: search,
        },
      ];
    }

    if (trackingStatus) {
      if (trackingStatus === TrackingStatus.TrackingNumberMissing) {
        filterQuery['tracking.trackingNumber'] = {
          $exists: false,
        };

        filterQuery.status = {
          $in: [OrderStatus.Processing, OrderStatus.InProduction],
        };
      } else if (trackingStatus === TrackingStatus.NotDelivered) {
        filterQuery.trackingStatus = {
          $ne: TrackingStatus.Delivered,
        };
      } else {
        filterQuery.trackingStatus = trackingStatus;
      }
    }

    if (user.role?.name === RoleType.Referrer) {
      filterQuery.referrerId = user._id;
    }

    if (shippingMethod) {
      filterQuery.shippingMethod = shippingMethod;
    }

    // For Folinas Accountant
    const moreSelects: Partial<Record<keyof OrderEntity, unknown>> = {};
    const moreLineItemSelects: Partial<Record<keyof LineItemEntity, unknown>> = {};

    if (
      (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin) ||
      user.role?.name === RoleType.Manager ||
      user.role?.name === RoleType.Accountant ||
      user.role?.name === RoleType.Logistics ||
      user.role?.name === RoleType.Fulfillment ||
      user.role?.name === RoleType.Support
    ) {
      moreSelects.shipOutDate = 1;
      moreSelects.shipmentReceivedDate = 1;
      moreSelects.manifestDate = 1;
      moreSelects.usArrivalDate = 1;
      moreSelects.carrierReceiveDate = 1;

      moreSelects.providerOrderStatus = 1;
      moreSelects.lastProviderUpdatedAt = 1;

      moreSelects.shippingFee = 1;
      moreSelects.providerTotal = 1;

      moreSelects.refundNote = 1;

      moreLineItemSelects.providerPrice = 1;
      moreLineItemSelects.variantSku = 1;
      moreLineItemSelects.shippingFee = 1;
      moreLineItemSelects.basePrice = 1;
    }

    await this.applyAdminScope(filterQuery, user);

    const mainPipeline = [
      {
        $match: filterQuery,
      },
      { $sort: { [sort || 'createdAt']: sortOrder === 'asc' ? 1 : -1 } },
      { $skip: limit * (page - 1) },
      { $limit: limit },
      {
        $project: {
          externalId: 1,
          providerOrderId: 1,
          code: 1,
          status: 1,
          reviewStatus: 1,
          designPushStatus: 1,
          designPushAccount: 1,
          createdAt: 1,
          updatedAt: 1,
          tracking: 1,
          labelService: 1,
          shippingStatus: 1,
          shippingAddress: 1,
          priority: 1,
          type: 1,
          sellerNote: 1,
          systemNote: 1,
          subTotal: 1,
          total: 1,
          lineItemIds: 1,
          isPaid: 1,
          labelFileId: 1,
          shippingFee: 1,
          extraItemFee: 1,
          // baseCost: giá gốc nhà máy — chỉ trả cho Admin/SuperAdmin.
          ...(isAdminRole(user) ? { baseCost: 1 } : {}),
          shippingMethod: 1,
          shippingType: 1,
          // providerCode: 1,
          providerId: 1,
          storeId: 1,
          userId: 1,
          ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Accountant, RoleType.Logistics].includes(
            user.role?.name as RoleType,
          )
            ? { logs: 1 }
            : {}),
          trackingStatus: 1,
          refundAmount: 1,
          refundPercentage: 1,
          erpUser: 1,
          erpShopCode: 1,
          carrierReceiveDate: 1,
          erpDepartment: 1,
          partnerEnv: 1,
          partnerExternalRef: 1,
          ...moreSelects,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
          pipeline: [
            { $project: { email: 1, departmentId: 1, fullName: 1, sellerRemark: 1, shopName: 1 } },
            {
              $lookup: {
                from: 'departments',
                localField: 'departmentId',
                foreignField: '_id',
                as: 'department',
                pipeline: [{ $project: { name: 1 } }],
              },
            },
            {
              $unwind: {
                path: '$department',
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: '$user',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'files',
          localField: 'labelFileId',
          foreignField: '_id',
          as: 'labelFile',
          pipeline: [{ $project: { url: 1 } }],
        },
      },
      {
        $unwind: {
          path: '$labelFile',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'lineItems',
          localField: 'lineItemIds',
          foreignField: '_id',
          as: 'lineItems',
          pipeline: [
            {
              $project: {
                variantLabel: 1,
                variantCode: 1,
                optionNames: 1,
                options: 1,
                quantity: 1,
                extraItemFee: 1,
                shippingFee: 1,
                expeditedFee: 1,
                frontArtworkId: 1,
                backArtworkId: 1,
                leftArtworkId: 1,
                rightArtworkId: 1,
                collarArtworkId: 1,
                mockupIds: 1,
                printReadyImageIds: 1,
                frontArtwork: 1,
                backArtwork: 1,
                leftArtwork: 1,
                rightArtwork: 1,
                mockups: 1,
                sellerNote: 1,
                systemNote: 1,
                userId: 1,
                productCode: 1,
                productTitle: 1,
                variantId: 1,
                variantSku: 1,
                providerOptionalSku: 1,
                providerSku: 1,
                printSide: 1,
                printType: 1,
                total: 1,
                baseCost: 1,
                basePrice: 1,
                subTotal: 1,
                productId: 1,
                // ...moreLineItemSelects,
              },
            },
            {
              $lookup: {
                from: 'productVariants',
                localField: 'variantId',
                foreignField: '_id',
                as: 'variant',
                pipeline: [
                  {
                    $project: {
                      sku: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$variant',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $addFields: {
                variantSku: { $ifNull: ['$variantSku', '$variant.sku'] },
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'frontArtworkId',
                foreignField: '_id',
                as: 'frontArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$frontArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'backArtworkId',
                foreignField: '_id',
                as: 'backArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$backArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'leftArtworkId',
                foreignField: '_id',
                as: 'leftArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$leftArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'rightArtworkId',
                foreignField: '_id',
                as: 'rightArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$rightArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'collarArtworkId',
                foreignField: '_id',
                as: 'collarArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$collarArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'mockupIds',
                foreignField: '_id',
                as: 'mockups',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                      isTiktok: 1,
                    },
                  },
                ],
              },
            },
            {
              $lookup: {
                from: 'products',
                localField: 'productId',
                foreignField: '_id',
                as: 'product',
                pipeline: [
                  {
                    $project: {
                      imageIds: [{ $arrayElemAt: ['$imageIds', 0] }],
                      // labelFee: 1,
                      optionNames: 1,
                    },
                  },
                  {
                    $lookup: {
                      from: 'images',
                      localField: 'imageIds',
                      foreignField: '_id',
                      as: 'images',
                      pipeline: [
                        {
                          $project: {
                            previewUrl: 1,
                            thumbUrl: 1,
                          },
                        },
                      ],
                    },
                  },
                  {
                    $project: {
                      imageIds: 0,
                    },
                  },
                ],
              },
            },
            {
              $unwind: '$product',
            },
          ],
        },
      },
      {
        $lookup: {
          from: 'providers',
          localField: 'providerId',
          foreignField: '_id',
          as: 'provider',
          pipeline: [
            {
              $project: {
                name: 1,
                ...((user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin) || user.role?.name === RoleType.Manager ? { code: 1 } : {}),
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: '$provider',
          preserveNullAndEmptyArrays: true,
        },
      },
      // {
      //   $lookup: {
      //     from: 'stores',
      //     localField: 'storeId',
      //     foreignField: '_id',
      //     as: 'store',
      //     pipeline: [{ $project: { name: 1, code: 1 } }],
      //   },
      // },
      // {
      //   $unwind: {
      //     path: '$store',
      //     preserveNullAndEmptyArrays: true,
      //   },
      // },
    ];

    // console.log('🚀 ~ OrderService ~ getOrders ~ mainPipeline:', JSON.stringify(mainPipeline));

    const orderQueryResults = await this.orderModel.aggregate(mainPipeline as PipelineStage[]);

    const orders: OrderDocument[] = orderQueryResults;
    console.log('orders111111', orders);
    const total = await this.orderModel.count(filterQuery);
    console.log('total111111', total);

    if (search && total === 1 && user.role?.name === RoleType.Shipment && scan) {
      await this.orderRepository.updateMany(
        {
          ...filterQuery,
          status: OrderStatus.ShipOut,
        },
        {
          $set: { status: OrderStatus.ShipmentReceived },
          $push: {
            logs: {
              status: OrderStatus.ShipmentReceived,
              date: new Date(),
              updatedById: user._id,
              statusChanged: true,
            },
          },
        },
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    orders.map((order: any) => {
      // Log hidden (chi tiết design/refund/provider/nội bộ) chỉ SuperAdmin thấy
      if (order.logs && !isSuperAdmin(user)) {
        order.logs = order.logs.filter((log: OrderLog) => !log.hidden);
      }

      // eslint-disable-next-line unicorn/no-negated-condition
      if (order.labelFileId !== null) {
        parseUrls(order.labelFile);
      } else {
        if (order.tracking?.shippingLabelUrl) {
          order.labelFile = {
            url: order.tracking.shippingLabelUrl,
          };
        }
      }
    });

    orders.map((order) => {
      if (order.lineItems) {
        order.lineItems.map((lineItem) => {
          if (lineItem.frontArtwork) {
            parseUrls(lineItem.frontArtwork);
          }

          if (lineItem.backArtwork) {
            parseUrls(lineItem.backArtwork);
          }

          if (lineItem.leftArtwork) {
            parseUrls(lineItem.leftArtwork);
          }

          if (lineItem.rightArtwork) {
            parseUrls(lineItem.rightArtwork);
          }

          if (lineItem.mockups) {
            for (const mockup of lineItem.mockups) {
              parseUrls(mockup);
            }
          }

          if (lineItem.product?.images) {
            for (const image of lineItem.product.images) {
              parseUrls(image);
            }
          }
        });
      }

      // ! format lại shipping label url vì bên đó thay đổi
      if (order.tracking?.shippingLabelUrl) {
        order.tracking.shippingLabelUrl = order.tracking.shippingLabelUrl.replace(
          'saigongroups.us',
          'fulfill.saigongroups.us',
        );
      }
    });

    const mappedOrders: OrderDocument[] = orders.map((order) => {
      // @ts-expect-error barCodeUrl
      order.barCodeUrl = genBarcode(order.code);
      // @ts-expect-error qrCodeUrl
      order.qrCodeUrl = genQRCode(order.code);

      return order;
    });

    if (isExport) {
      const uniqueVariantIds = new Set(
        mappedOrders.flatMap((order) => order.lineItems!.map((lineItem) => lineItem.variantId)),
      );
      console.log('🚀 ~ OrderService ~ uniqueVariantIds:', uniqueVariantIds.size);

      const variants = await this.productVariantRepository.findAll(
        {
          _id: {
            $in: [...uniqueVariantIds],
          },
        },
        {
          select: ['price', 'providerPrice'],
        },
      );

      const variantMap = new Map(variants.map((variant: ProductVariantDocument) => [variant._id, variant]));

      // eslint-disable-next-line unicorn/no-array-for-each
      mappedOrders.forEach((order: OrderDocument) => {
        if (order.lineItems) {
          for (const lineItem of order.lineItems) {
            const variant = variantMap.get(lineItem.variantId) as ProductVariantDocument;

            if (variant) {
              // @ts-expect-error variantOriginalPrice
              lineItem.variantOriginalPrice = variant.price;
              lineItem.providerPrice = variant.providerPrice;
            }
          }
        }
      });

      // provider code
    }

    // Bảng orders: gắn trạng thái đẩy orbit theo TỪNG mặt để admin thấy ngay không cần mở màn soát.
    await this.attachPushStatuses(mappedOrders);

    return {
      data: mappedOrders,
      total,
    };
  }

  // Filter record orbitUploads theo tài khoản: record cũ THIẾU field account = tài khoản mặc định 'main'
  // ($in với null match cả doc không có field) — không cần migrate data cũ.
  private static orbitAccountFilter(account: string): Record<string, unknown> {
    return account === ORBIT_DEFAULT_ACCOUNT ? { account: { $in: [ORBIT_DEFAULT_ACCOUNT, null] } } : { account };
  }

  // Gắn `pushStatuses: {Front|Back|Left|Right|Collar|Mockup: 'Uploading'|'Success'|'Failed'}` và
  // `pushNames: {side: remoteName}` (chỉ record Success — tên file trên hệ thống mới, dùng cho export factory)
  // vào từng line item của trang orders — map artworkId -> ImageEntity.url (khóa dedupe orbitUploads) -> record. 2 query cho cả trang.
  // Mọi trạng thái tính theo tài khoản orbit ACTIVE; trạng thái đẩy cấp ĐƠN của tài khoản khác bị ẩn đi.
  // Tiêu chí "Chưa đầy đủ design (7 ngày)": trong các file diện đẩy Orbit của đơn (artwork 5 mặt +
  // mockup đầu tiên, dedupe theo artworkId — giống buildOrbitPushSpecs/attachPushStatuses), phải
  // pushed === total (không file lỗi, không file chưa đẩy) mới coi là "đủ". Đơn không có file nào
  // thuộc diện đẩy (total = 0) được coi là đủ vì không có gì cần đẩy.
  private async findDesignIncompleteOrderIds(since: Date): Promise<string[]> {
    const candidateOrders = await this.orderRepository.findAll(
      { createdAt: { $gte: since }, deletedAt: { $exists: false }, partnerEnv: { $ne: 'test' } },
      { select: ['_id', 'lineItemIds'] },
    );

    if (candidateOrders.length === 0) {
      return [];
    }

    const SIDES: Array<[string, string]> = [
      ['frontArtworkId', 'Front'],
      ['backArtworkId', 'Back'],
      ['leftArtworkId', 'Left'],
      ['rightArtworkId', 'Right'],
      ['collarArtworkId', 'Collar'],
    ];

    const lineItemIds = [...new Set(candidateOrders.flatMap((order) => order.lineItemIds ?? []))];
    const lineItems = await this.lineItemRepository.findAll(
      { _id: { $in: lineItemIds } },
      { select: ['_id', ...SIDES.map(([field]) => field), 'mockupIds'] },
    );
    const lineItemById = new Map(lineItems.map((li) => [String(li._id), li as any]));

    const artworkIds = new Set<string>();

    for (const li of lineItems as any[]) {
      for (const [field] of SIDES) {
        if (li[field]) {
          artworkIds.add(String(li[field]));
        }
      }

      if (li.mockupIds?.[0]) {
        artworkIds.add(String(li.mockupIds[0]));
      }
    }

    const account = await this.orbitService.resolveActiveAccountKey();
    const imageDocs =
      artworkIds.size > 0
        ? await this.imageRepository.findAll({ _id: { $in: [...artworkIds] } }, { select: ['_id', 'url'] })
        : [];
    const urlById = new Map(imageDocs.map((d) => [String(d._id), String(d.url ?? '') || String(d._id)]));
    const urls = [...new Set(urlById.values())];
    const records =
      urls.length > 0
        ? await this.orbitUploadRepository.findAll({
            sourceUrl: { $in: urls },
            ...OrderService.orbitAccountFilter(account),
          })
        : [];
    const statusByUrl = new Map(records.map((r) => [r.sourceUrl, r.status]));
    const statusOf = (id?: string) => (id ? statusByUrl.get(urlById.get(String(id)) ?? '') : undefined);

    const incompleteIds: string[] = [];

    for (const order of candidateOrders) {
      const seenIds = new Set<string>();
      let total = 0;
      let pushed = 0;
      let failed = 0;

      for (const lineItemId of order.lineItemIds ?? []) {
        const li = lineItemById.get(String(lineItemId));

        if (!li) {
          continue;
        }

        const ids = [...SIDES.map(([field]) => li[field]), li.mockupIds?.[0]];

        for (const id of ids) {
          if (!id || seenIds.has(String(id))) {
            continue;
          }

          seenIds.add(String(id));
          total += 1;

          const status = statusOf(id);

          if (status === 'Success') {
            pushed += 1;
          } else if (status === 'Failed') {
            failed += 1;
          }
        }
      }

      if (total > 0 && (pushed < total || failed > 0)) {
        incompleteIds.push(String(order._id));
      }
    }

    return incompleteIds;
  }

  private async attachPushStatuses(orders: any[]): Promise<void> {
    const account = await this.orbitService.resolveActiveAccountKey();

    // Đơn đã đẩy bằng tài khoản KHÁC tài khoản active -> ẩn trạng thái đẩy cấp đơn (coi như chưa đẩy trên
    // tài khoản này); đơn cũ không có designPushAccount = đẩy bằng 'main'.
    for (const order of orders) {
      if (order.designPushStatus && (order.designPushAccount ?? ORBIT_DEFAULT_ACCOUNT) !== account) {
        order.designPushStatus = undefined;
        order.designPushError = undefined;
        order.designPushProgress = undefined;
      }
    }

    const SIDES: Array<[string, string]> = [
      ['frontArtworkId', 'Front'],
      ['backArtworkId', 'Back'],
      ['leftArtworkId', 'Left'],
      ['rightArtworkId', 'Right'],
      ['collarArtworkId', 'Collar'],
    ];
    const items: any[] = orders.flatMap((o) => o.lineItems ?? []);
    const artworkIds = new Set<string>();

    for (const li of items) {
      for (const [field] of SIDES) {
        if (li[field]) artworkIds.add(String(li[field]));
      }

      if (li.mockupIds?.[0]) artworkIds.add(String(li.mockupIds[0]));
    }

    if (artworkIds.size === 0) {
      return;
    }

    const imageDocs = await this.imageRepository.findAll(
      { _id: { $in: [...artworkIds] } },
      { select: ['_id', 'url'] },
    );
    const urlById = new Map(imageDocs.map((d) => [String(d._id), String(d.url ?? '') || String(d._id)]));
    const urls = [...new Set([...urlById.values()])];
    const records = urls.length
      ? await this.orbitUploadRepository.findAll({ sourceUrl: { $in: urls }, ...OrderService.orbitAccountFilter(account) })
      : [];
    const statusByUrl = new Map(records.map((r) => [r.sourceUrl, r.status]));
    const nameByUrl = new Map(
      records.filter((r) => r.status === 'Success' && r.remoteName).map((r) => [r.sourceUrl, r.remoteName]),
    );
    const statusOf = (id?: string) => (id ? statusByUrl.get(urlById.get(String(id)) ?? '') : undefined);
    const nameOf = (id?: string) => (id ? nameByUrl.get(urlById.get(String(id)) ?? '') : undefined);

    for (const li of items) {
      const map: Record<string, string> = {};
      const names: Record<string, string> = {};

      for (const [field, key] of SIDES) {
        const status = statusOf(li[field]);

        if (status) {
          map[key] = status;
        }

        const name = nameOf(li[field]);

        if (name) {
          names[key] = name;
        }
      }

      const mockupStatus = statusOf(li.mockupIds?.[0]);

      if (mockupStatus) {
        map.Mockup = mockupStatus;
      }

      const mockupName = nameOf(li.mockupIds?.[0]);

      if (mockupName) {
        names.Mockup = mockupName;
      }

      li.pushStatuses = map;
      li.pushNames = names;
    }

    // Tổng hợp live cấp đơn (thay cho snapshot designPushStatus vốn không được tính lại khi thay file /
    // switch tài khoản / đơn khác đè record): đếm file diện đẩy, dedupe ảnh trùng giữa các item.
    for (const order of orders) {
      const seenIds = new Set<string>();
      const summary = { total: 0, pushed: 0, uploading: 0, failed: 0 };

      for (const li of order.lineItems ?? []) {
        const ids = [...SIDES.map(([field]) => li[field]), li.mockupIds?.[0]];

        for (const id of ids) {
          if (!id || seenIds.has(String(id))) {
            continue;
          }

          seenIds.add(String(id));
          summary.total += 1;

          switch (statusOf(id)) {
            case 'Success': {
              summary.pushed += 1;
              break;
            }

            case 'Uploading': {
              summary.uploading += 1;
              break;
            }

            case 'Failed': {
              summary.failed += 1;
              break;
            }

            default:
          }
        }
      }

      order.pushSummary = summary;
    }
  }

  // Áp phạm vi Admin con (managedUserIds ∩ managedProductIds) vào filter đơn — gọi SAU KHI filter đã build xong.
  // Giao với điều kiện sẵn có: đơn phải CỦA seller được quản lý VÀ chứa ít nhất 1 line item thuộc product được quản lý.
  private async applyAdminScope(filterQuery: Record<string, any>, user: UserDocument): Promise<void> {
    const scope = getAdminScope(user);

    if (!scope) {
      return;
    }

    if (scope.userIds) {
      const cur = filterQuery.userId;
      const curIds: string[] | null = cur ? (cur.$in ? cur.$in : [cur]).map(String) : null;
      const ids = curIds ? curIds.filter((id) => scope.userIds!.includes(id)) : scope.userIds;
      filterQuery.userId = { $in: ids };
    }

    if (scope.productIds) {
      const lineItems = await this.lineItemRepository.findAll(
        { productId: { $in: scope.productIds } },
        { select: ['_id'] },
      );
      const scopedIds = new Set(lineItems.map((li) => String(li._id)));
      const curIds: string[] | undefined = filterQuery.lineItemIds?.$in?.map(String);
      const ids = curIds ? curIds.filter((id) => scopedIds.has(id)) : [...scopedIds];
      filterQuery.lineItemIds = { $in: ids };
    }
  }

  async getOrdersWithLabelInfo(
    getOrdersDto: GetOrdersDto,
    user: UserDocument,
  ): Promise<{
    total: number;
    data: OrderDocument[];
  }> {
    const { limit, page, trackingNumberIn, order: sortOrder, sort } = getOrdersDto;
    const trackingNumbers = trackingNumberIn?.split(',') || [];

    const filterQuery: FilterQuery<OrderEntity> = {
      deletedAt: {
        $exists: false,
      },
      // Partner API test orders never appear in admin UI
      partnerEnv: { $ne: 'test' },
    };

    if (trackingNumberIn) {
      filterQuery['tracking.trackingNumber'] = {
        $in: trackingNumbers,
      };
    }

    filterQuery.status = {
      $in: [OrderStatus.InProduction, OrderStatus.ShipmentReceived, OrderStatus.Manifest],
    };

    await this.applyAdminScope(filterQuery, user);

    const mainPipeline = [
      {
        $match: filterQuery,
      },
      { $sort: { [sort || 'createdAt']: sortOrder === 'asc' ? 1 : -1 } },
      { $skip: limit * (page - 1) },
      { $limit: limit },
      {
        $project: {
          externalId: 1,
          providerOrderId: 1,
          code: 1,
          status: 1,
          reviewStatus: 1,
          designPushStatus: 1,
          designPushAccount: 1,
          createdAt: 1,
          updatedAt: 1,
          tracking: 1,
          labelService: 1,
          shippingStatus: 1,
          shippingAddress: 1,
          priority: 1,
          type: 1,
          sellerNote: 1,
          systemNote: 1,
          total: 1,
          lineItemIds: 1,
          isPaid: 1,
          labelFileId: 1,
          shippingFee: 1,
          extraItemFee: 1,
          // baseCost: giá gốc nhà máy — chỉ trả cho Admin/SuperAdmin.
          ...(isAdminRole(user) ? { baseCost: 1 } : {}),
          shippingMethod: 1,
          shippingType: 1,
          // providerCode: 1,
          providerId: 1,
          storeId: 1,
          userId: 1,
          ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Accountant, RoleType.Logistics].includes(
            user.role?.name as RoleType,
          )
            ? { logs: 1 }
            : {}),
          trackingStatus: 1,
          refundAmount: 1,
          refundPercentage: 1,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
          pipeline: [
            { $project: { email: 1, departmentId: 1, fullName: 1, sellerRemark: 1, shopName: 1 } },
            {
              $lookup: {
                from: 'departments',
                localField: 'departmentId',
                foreignField: '_id',
                as: 'department',
                pipeline: [{ $project: { name: 1 } }],
              },
            },
            {
              $unwind: {
                path: '$department',
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: '$user',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'lineItems',
          localField: 'lineItemIds',
          foreignField: '_id',
          as: 'lineItems',
          pipeline: [
            {
              $project: {
                variantLabel: 1,
                variantCode: 1,
                quantity: 1,
                extraItemFee: 1,
                shippingFee: 1,
                mockups: 1,
                sellerNote: 1,
                systemNote: 1,
                userId: 1,
                productCode: 1,
                productTitle: 1,
                variantId: 1,
                providerOptionalSku: 1,
                total: 1,
                baseCost: 1,
                basePrice: 1,
                subTotal: 1,
                productId: 1,
                // ...moreLineItemSelects,
              },
            },
            {
              $lookup: {
                from: 'products',
                localField: 'productId',
                foreignField: '_id',
                as: 'product',
                pipeline: [
                  {
                    $project: {
                      imageIds: [{ $arrayElemAt: ['$imageIds', 0] }],
                      // labelFee: 1,
                      optionNames: 1,
                    },
                  },
                  {
                    $lookup: {
                      from: 'images',
                      localField: 'imageIds',
                      foreignField: '_id',
                      as: 'images',
                      pipeline: [
                        {
                          $project: {
                            previewUrl: 1,
                            thumbUrl: 1,
                          },
                        },
                      ],
                    },
                  },
                  {
                    $project: {
                      imageIds: 0,
                    },
                  },
                ],
              },
            },
            {
              $unwind: '$product',
            },
          ],
        },
      },
      {
        $lookup: {
          from: 'files',
          localField: 'labelFileId',
          foreignField: '_id',
          as: 'labelFile',
          pipeline: [{ $project: { url: 1 } }],
        },
      },
      {
        $unwind: {
          path: '$labelFile',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'stores',
          localField: 'storeId',
          foreignField: '_id',
          as: 'store',
          pipeline: [{ $project: { name: 1, code: 1 } }],
        },
      },
      {
        $unwind: {
          path: '$store',
          preserveNullAndEmptyArrays: true,
        },
      },
    ];

    const orderQueryResults = await this.orderModel.aggregate(mainPipeline as PipelineStage[]);

    const orders: OrderDocument[] = orderQueryResults;
    const total = await this.orderModel.count(filterQuery);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    orders.map((order: any) => {
      if (order.labelFile) {
        parseUrls(order.labelFile);
      } else if (order.tracking?.shippingLabelUrl) {
        order.labelFile = {
          url: order.tracking.shippingLabelUrl,
        };
      }
    });

    //@ts-expect-error order
    const mappedOrders: OrderDocument[] = await Promise.allSettled(
      orders.map(async (order) => {
        const promiseProductsData = await Promise.allSettled(
          order.lineItems?.map(async (item) => {
            const productWeight = await this.productWeightModel.findOne({ productId: item.product?._id });

            if (productWeight) {
              return {
                ...item,
                weight: productWeight?.properties?.weight,
              };
            }

            return item;
          }) || [],
        );

        const productData = promiseProductsData
          .map((item) => (item.status === 'fulfilled' ? item.value : null))
          .filter(Boolean);
        let weight = '';
        //@ts-expect-error weight
        const isAllHasWeight = productData.every((item) => item?.weight);

        if (isAllHasWeight) {
          //@ts-expect-error weight
          weight = String(productData.reduce((acc, item) => item.weight * item.quantity + acc, 0));
          weight = `${weight}KG`;
        } else {
          weight = productData?.reduce(
            //@ts-expect-error productTitle
            (acc, item) => item.productTitle + ' - ' + item.variantLabel + '- Qty: ' + item.quantity + '\n' + acc,
            '',
          );
          weight = `----------Order ID: ${order.externalId}----------\n${weight}`;
        }

        return {
          ...order,
          weight,
        };
      }),
    );

    //@ts-expect-error productTitle
    const ordersWeight = mappedOrders.map((item) => item.value);

    const toShipInfo = ordersWeight.map((item) => ({
      fileName: item?.tracking?.trackingNumber,
      labelUrl: item?.labelFile?.url,
    }));

    const ocrData = await Promise.allSettled(
      toShipInfo.map(async (item) => {
        const { fileName, labelUrl } = item;

        if (!labelUrl || !fileName) {
          return null;
        }

        return Promise.all([
          axios.get(labelUrl, {
            responseType: 'arraybuffer',
          }),
          this.uploadService.downloadAndUploadFile(labelUrl, FileType.LabelFile, fileName, user, ''),
        ]).then(async ([resp, file]) => {
          const { data: fileData } = resp;

          const formData = new FormData();
          formData.append('file_name', fileName);
          const buffer = Buffer.from(fileData);

          formData.append('file_content', new Blob([buffer], { type: 'application/pdf' }));

          console.time('Execution time');

          const response = this.ocrAxios
            .post('/ocr/pdf', formData)
            .then((ocrResp) => {
              console.log('\u001B[36m 🚀 INFO: 🔥 .then 🔥 ocrResp 👇\n \u001B[0m', ocrResp.data);

              return {
                ...ocrResp.data.data,
                trackingNumber: fileName,
                label: file.url,
              };
            })
            .catch((error) => {
              console.log('\u001B[36m 🚀 INFO: 🔥 ]).then 🔥 error 👇\n \u001B[0m', error);

              throw new BadRequestException(error);
            });

          console.timeEnd('Execution time');

          return response;
        });
      }),
    );

    const results = ocrData.map((data) => {
      const dataOcr = data.status === 'fulfilled' ? data.value : null;

      if (!dataOcr) {
        return null;
      }

      const tracking = ordersWeight.find((item) => item?.tracking?.trackingNumber === dataOcr?.tracking_id);

      if (!tracking) {
        return null;
      }

      return {
        ...tracking,
        ocrData: dataOcr,
      };
    });
    console.log('results:', results);

    return {
      data: results.filter((item) => item !== null),
      total,
    };
  }

  /**
   * Admin: tải label PDF của các order được chọn, đóng gói 1 file ZIP.
   * Mỗi label lưu tên theo externalId (mã sàn). Order không có label → bỏ qua, trả về danh sách `skipped`.
   */
  async downloadLabelsZip(
    orderIds: string[],
    user: UserDocument,
  ): Promise<{ zip: Buffer; skipped: string[]; total: number }> {
    const orders = await this.orderRepository.findAll<any>(
      { _id: { $in: orderIds } },
      {
        select: ['externalId', 'code', 'labelFileId', 'tracking'],
        populate: [{ path: 'labelFile' }],
      },
    );

    const files: Record<string, Uint8Array> = {};
    const usedNames = new Set<string>();
    const skipped: string[] = [];

    const resolveLabelUrl = (order: any): string | undefined => {
      if (order.labelFileId && order.labelFile) {
        parseUrls(order.labelFile);

        return order.labelFile.url;
      }

      return order.tracking?.shippingLabelUrl || undefined;
    };

    const limit = pLimit(8);
    await Promise.all(
      orders.map((order: any) =>
        limit(async () => {
          const idName: string = order.externalId || order.code || order._id;
          const url = resolveLabelUrl(order);

          if (!url) {
            skipped.push(idName);

            return;
          }

          try {
            const resp = await axios.get<ArrayBuffer>(url, { responseType: 'arraybuffer', timeout: 30_000 });

            let name = `${idName}.pdf`;
            let suffix = 2;
            while (usedNames.has(name)) {
              name = `${idName}_${suffix}.pdf`;
              suffix += 1;
            }
            usedNames.add(name);
            files[name] = new Uint8Array(resp.data);
          } catch (error) {
            this.logger.error({
              message: JSON.stringify({
                action: 'downloadLabelsZip',
                message: 'Fetch label failed',
                orderId: order._id,
                idName,
                error: (error as Error).message,
                userId: user._id,
              }),
            });
            skipped.push(idName);
          }
        }),
      ),
    );

    // level 0 = store (PDF đã nén sẵn, không nén lại cho nhanh)
    const zip = Buffer.from(zipSync(files, { level: 0 }));

    return { zip, skipped, total: Object.keys(files).length };
  }

  private checkUniqueProvider(variants: ProductVariantDocument[]) {
    const providerIdsSet = new Set<string>();

    for (const variant of variants) {
      providerIdsSet.add(variant.providerId);

      if (providerIdsSet.size > 1) {
        throw new BadRequestException('Cannot create order with multiple providers');
      }
    }
  }

  private checkForDuplicateVariants(lineItems: CreateLineItemDto[]): void {
    const variantIdsSet = new Set<string>();

    for (const item of lineItems) {
      if (variantIdsSet.has(item.variantId)) {
        // throw new BadRequestException('Duplicated variants are not allowed');
      } else {
        variantIdsSet.add(item.variantId);
      }
    }
  }

  private async checkForExistingOrder(externalId: string, user: UserDocument): Promise<void> {
    const existingOrder = await this.orderRepository.findOne(
      {
        externalId,
        userId: user._id,
      },
      {
        select: ['_id'],
      },
    );

    if (existingOrder) {
      throw new BadRequestException(`Order with external ID ${externalId} already exists`);
    }
  }

  private async findStore(storeId: string | undefined, user: UserDocument): Promise<StoreDocument | null> {
    if (storeId) {
      return this.storeRepository.findOne({
        _id: storeId,
        userId: user._id,
      });
    }

    return this.storeRepository.findOne(
      {
        userId: user._id,
        status: Status.Active,
      },
      {
        sort: { createdAt: -1 },
      },
    );
  }

  private async findProvider(providerId: string): Promise<ProviderDocument> {
    const provider = await this.providerRepository.findOne(
      { _id: providerId },
      {
        select: ['name', 'code', 'status'],
      },
    );

    if (!provider) {
      throw new BadRequestException('Provider not found');
    }

    return provider;
  }

  private async findProducts(lineItems: CreateLineItemDto[]): Promise<ProductDocument[]> {
    const productIds = lineItems.map((item) => item.productId);

    return this.productRepository.findAll(
      { _id: { $in: productIds } },
      {
        select: [
          '_id',
          'status',
          'variantIds',
          'code',
          'title',
          'optionNames',
          'shippingFee',
          'extraItemFee',
          'modifiers',
        ],
        populate: {
          path: 'images',
          select: ['previewUrl', 'thumbUrl'],
        },
      },
    );
  }

  private async findVariants(variantIds: string[]): Promise<ProductVariantDocument[]> {
    return this.productVariantRepository.findAll({
      $or: [
        {
          _id: { $in: variantIds },
        },
        // {
        //   code: { $in: variantIds },
        // },
      ],
    });
  }

  private async generateOrderCode(user: UserDocument, session: ClientSession): Promise<string> {
    const counterOrderStore = await this.counterService.findAndUpdateCounter(
      user.userCode,
      CounterType.OrderCode,
      session,
    );

    return `${ORDER_CODE_PREFIX}${user.userCode}_${counterOrderStore.seq}`;
  }

  private async processLabelFile(
    labelFileId: string | null,
    orderSubTotal: Big,
  ): Promise<{
    orderTotal: Big;
    trackingInfo: {
      trackingNumber: string;
      carrierCode: string;
    } | null;
    labelShippingAddress: ShippingAddress | null;
  }> {
    if (!labelFileId) {
      return { orderTotal: orderSubTotal, trackingInfo: null, labelShippingAddress: null };
    }

    const labelFile = await this.fileRepository.findOneAndUpdate(
      { _id: labelFileId },
      {
        $set: {
          status: Status.Active,
        },
      },
    );

    if (!labelFile) {
      throw new BadRequestException('Label file not found');
    }

    const trackingInfo = {
      trackingNumber: labelFile.meta?.trackingNumber as string,
      carrierCode: labelFile.meta?.carrier as string,
    };

    const labelShippingAddress = labelFile.meta?.shippingAddress as ShippingAddress;
    const orderTotal = orderSubTotal.add(DEFAULT_ORDER_LABEL_FEE);

    return { orderTotal, trackingInfo, labelShippingAddress };
  }

  // Tìm modifier theo name — KHÔNG phân biệt hoa/thường, gộp khoảng trắng ('1 Side' ≡ '1 side')
  private findModifierByName<T extends { name: string }>(mods: T[] | undefined, name?: string): T | undefined {
    if (!mods || !name) return undefined;
    const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
    const target = normalize(name);
    return mods.find((m) => normalize(m.name) === target);
  }

  // Delta giá của 1 option (Print Side / Type Print) từ modifier cấp product
  private findModifierDelta(mods: Array<{ name: string; priceDelta: number }> | undefined, name?: string): number {
    return this.findModifierByName(mods, name)?.priceDelta ?? 0;
  }

  // Overlay modifier override (customer/group) lên product.modifiers in-memory: thay theo name, giữ name còn lại.
  // Chỉ THAY name đã có trong base — override chứa name lạ (data modifier_prices cũ) không được thêm mới.
  private applyModifierOverride(product: ProductDocument, override: ModifierOverride): void {
    const base = product.modifiers ?? { printSide: [], printType: [], shippingMethod: [] };

    const mergeByName = <T extends { name: string }>(list: T[] | undefined, overrides: T[] | undefined): T[] => {
      if (!overrides?.length) return list ?? [];
      const map = new Map<string, T>((list ?? []).map((m) => [m.name, m]));
      for (const o of overrides) {
        if (map.has(o.name)) map.set(o.name, o);
      }
      return Array.from(map.values());
    };

    product.modifiers = {
      printSide: mergeByName(base.printSide, override.printSide),
      printType: mergeByName(base.printType, override.printType),
      shippingMethod: mergeByName(base.shippingMethod, override.shippingMethod),
    };
  }

  private processLineItems(
    lineItems: CreateLineItemDto[],
    user: UserDocument,
    newOrderId: string,
    orderCode: string,
    provider: ProviderDocument,
    products: ProductDocument[],
    variants: ProductVariantDocument[],
    shippingType: ShippingType,
    shippingMethod: ShippingMethod,
  ): {
    orderSubTotal: Big;
    newLineItems: LineItemEntity[];
    activeArtworkIds: string[];
    activeMockupIds: string[];
    defaultOrderStatus: OrderStatus;
    shippingFee: number;
    orderExtraItemFee: Big;
    totalQuantity: number;
    expeditedFee: Big;
  } {
    let orderSubTotal = new Big(0);
    const activeArtworkIds: string[] = [];
    const activeMockupIds: string[] = [];
    const defaultOrderStatus = OrderStatus.Pending;
    let orderExtraItemFee = new Big(0);
    let orderExpeditedFee = new Big(0);
    let totalQuantity = 0;
    // Dòng của đơn seller shipping (Factory Label) — phí ship + extraItemFee tính sau khi duyệt hết dòng.
    const sellerShippingLines: Array<{
      index: number;
      quantity: number;
      shippingFee: number;
      extraItemFeePerUnit: number;
    }> = [];
    // eslint-disable-next-line sonarjs/cognitive-complexity
    const newLineItems: LineItemEntity[] = lineItems.map((lineItem, index) => {
      const product = products.find((productItem) => productItem._id === lineItem.productId) as ProductDocument;
      const variant = variants.find((variantItem) => variantItem._id === lineItem.variantId) as ProductVariantDocument;

      const defaultLineItemStatus = LineItemStatus.Pending;

      if (lineItem.frontArtworkId) {
        activeArtworkIds.push(lineItem.frontArtworkId);
      }
      // else {
      //   defaultOrderStatus = OrderStatus.NoArtwork;
      //   defaultLineItemStatus = LineItemStatus.NoArtwork;
      // }

      if (lineItem.backArtworkId) {
        activeArtworkIds.push(lineItem.backArtworkId);
      }

      if (lineItem.leftArtworkId) {
        activeArtworkIds.push(lineItem.leftArtworkId);
      }

      if (lineItem.rightArtworkId) {
        activeArtworkIds.push(lineItem.rightArtworkId);
      }

      if (lineItem.collarArtworkId) {
        activeArtworkIds.push(lineItem.collarArtworkId);
      }

      if (lineItem.mockupIds && lineItem.mockupIds.length > 0) {
        activeMockupIds.push(...lineItem.mockupIds);
      }

      totalQuantity += lineItem.quantity;

      // Variant chỉ còn Color × Size → cộng delta modifier (Print Side / Type Print) vào giá base.
      // Match name không phân biệt hoa/thường ('1 Side' từ paste vẫn ăn delta của '1 side').
      const printSideModifier = this.findModifierByName(product.modifiers?.printSide, lineItem.printSide);
      const printTypeModifier = this.findModifierByName(product.modifiers?.printType, lineItem.printType);
      const shippingModifier = this.findModifierByName(
        product.modifiers?.shippingMethod,
        normalizeProductShippingMethod(lineItem.shippingMethod) ?? lineItem.shippingMethod,
      );

      if (lineItem.shippingMethod && product.modifiers?.shippingMethod?.length && !shippingModifier) {
        throw new BadRequestException(
          `Product ${product.title} does not support ${lineItem.shippingMethod}. Available: ${product.modifiers.shippingMethod
            .map((modifier) => modifier.name)
            .join(', ')}`,
        );
      }
      const printSideDelta = printSideModifier?.priceDelta ?? 0;
      const printTypeDelta = printTypeModifier?.priceDelta ?? 0;

      const isSellerShipping = shippingType === ShippingType.Normal;
      // Đơn không có label luôn đi Factory Label — dòng không ghi shippingMethod (đơn tạo tay) vẫn lấy phí Factory Label.
      const sellerShippingModifier = isSellerShipping
        ? shippingModifier ??
          this.findModifierByName(product.modifiers?.shippingMethod, ProductShippingMethod.FactoryLabel)
        : undefined;
      const variantShippingFee =
        (isSellerShipping ? sellerShippingModifier : shippingModifier)?.shippingFee ??
        (variant.shippingFee || product.shippingFee || 0);
      const variantPrice = new Big(variant.price).add(printSideDelta).add(printTypeDelta).toNumber();
      const extraItemFee = 0;

      if (isSellerShipping) {
        // Fallback option 'SHIPPING TYPE' cũ cho data cũ.
        const variantShippingType =
          lineItem.shippingMethod ?? getOptionValue(variant.options, product.optionNames, 'SHIPPING TYPE');

        if (variantShippingType?.toUpperCase().includes('TIKTOK')) {
          throw new BadRequestException('Ship by seller is not supported for this variant - only ship by Tiktok');
        }

        // extraItemFee/món: modifier Factory Label (kể cả override theo user/group, 0 = miễn) > variant > product.
        // Ở variant/product, 0 nghĩa là chưa cấu hình (mặc định của form) nên đi tiếp xuống cấp dưới.
        sellerShippingLines.push({
          index,
          quantity: lineItem.quantity,
          shippingFee: variantShippingFee,
          extraItemFeePerUnit:
            sellerShippingModifier?.extraItemFee ?? (variant.extraItemFee || product.extraItemFee || 0),
        });
      }

      let variantExpeditedFee = 0;

      if (shippingMethod === ShippingMethod.FlashShipLine3) {
        variantExpeditedFee = Number(lineItem.quantity);
      }

      const lineItemSubTotal = new Big(variantPrice).mul(lineItem.quantity);
      orderSubTotal = orderSubTotal.add(lineItemSubTotal);

      const lineItemTotal = lineItemSubTotal.add(extraItemFee).add(variantExpeditedFee);
      orderExpeditedFee = orderExpeditedFee.add(variantExpeditedFee);

      return {
        userId: user._id,
        orderId: newOrderId,
        barcode: `${BarcodePrefix.Order}${orderCode}-${index + 1}`,
        status: defaultLineItemStatus,
        ...this.matchProduct(
          provider,
          product,
          variant,
          lineItem,
          lineItemSubTotal.toNumber(),
          lineItemTotal.toNumber(),
          variantPrice,
          variantShippingFee,
          variant.providerPrice,
          variantExpeditedFee,
        ),
        extraItemFee, // !important
        sellerNote: lineItem.sellerNote,
        providerOptionalSku: lineItem.providerOptionalSku,
        // Trục tách khỏi variant + snapshot delta — lưu theo name chuẩn trên product.modifiers
        // (paste '1 Side'/'dtf'/'customer label' → lưu '1 side'/'DTF'/'Customer Label')
        printSide: (printSideModifier?.name ?? lineItem.printSide) as LineItemEntity['printSide'],
        printType: (printTypeModifier?.name ?? lineItem.printType) as LineItemEntity['printType'],
        shippingMethod: (shippingModifier?.name ??
          normalizeProductShippingMethod(lineItem.shippingMethod) ??
          sellerShippingModifier?.name) as LineItemEntity['shippingMethod'],
        printSideDelta,
        printTypeDelta,
        // index: lineItem.index,
      };
    });

    // Seller shipping: tiền hàng giữ nguyên giá base; đơn cộng phí ship của món đầu (món có phí ship cao nhất)
    // + extraItemFee cho mỗi món còn lại, kể cả món thứ 2 trở đi trong cùng dòng. Customer Label không cộng gì.
    let shippingFee = 0;

    if (sellerShippingLines.length > 0) {
      let firstLine = sellerShippingLines[0];

      for (const line of sellerShippingLines) {
        if (line.shippingFee > firstLine.shippingFee) {
          firstLine = line;
        }
      }

      shippingFee = firstLine.shippingFee;

      for (const line of sellerShippingLines) {
        const chargeableUnits = line === firstLine ? line.quantity - 1 : line.quantity;
        const lineExtraItemFee = new Big(line.extraItemFeePerUnit).mul(chargeableUnits).toNumber();
        const newLineItem = newLineItems[line.index];

        newLineItem.extraItemFee = lineExtraItemFee;
        newLineItem.total = new Big(newLineItem.total).add(lineExtraItemFee).toNumber();
        orderExtraItemFee = orderExtraItemFee.add(lineExtraItemFee);
      }
    }

    return {
      orderSubTotal,
      newLineItems,
      activeArtworkIds,
      activeMockupIds,
      defaultOrderStatus,
      shippingFee,
      orderExtraItemFee,
      totalQuantity,
      expeditedFee: orderExpeditedFee,
    };
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async createOrder(
    createOrderDto: CreateOrderDto,
    user: UserDocument,
    partnerContextOrType?:
      | OrderType
      | { apiKeyId?: string; env?: 'test' | 'live'; externalRef?: string; trackingNumber?: string },
  ): Promise<OrderDocument> {
    const type: OrderType =
      typeof partnerContextOrType === 'string' ? (partnerContextOrType as OrderType) : OrderType.Manual;
    const partnerContext =
      typeof partnerContextOrType === 'object' && partnerContextOrType !== null ? partnerContextOrType : undefined;
    const session = await this.connection.startSession();
    session.startTransaction();

    const {
      lineItems,
      shippingAddress,
      externalId,
      sellerNote,
      labelFileId,
      storeId,
      shippingType,
      shippingMethod,
      isCombined,
      erpUserId,
      erpUser,
      erpDepartment,
      erpShopCode,
      marketplaceOrderIds,
    } = createOrderDto;
    console.log('🚀 ~ OrderService ~ erpUserId:', erpUserId);
    let productionLine = createOrderDto.productionLine;

    let trackingInfo:
      | {
          trackingNumber: string;
          carrierCode: string;
        }
      | undefined;

    try {
      this.checkForDuplicateVariants(lineItems);

      await this.checkForExistingOrder(externalId, user);

      // const store = await this.findStore(storeId, user);

      // if (!store) {
      //   throw new BadRequestException('Store not found');
      // }

      const products = await this.findProducts(lineItems);

      // Seller bị giới hạn catalog (visibleProductIds): chặn đặt đơn chứa product ngoài danh sách
      // (áp cho mọi đường tạo đơn: manual, import/paste, partner API).
      const visibleProductScope = getVisibleProductScope(user);

      if (visibleProductScope) {
        const blockedProducts = products.filter((product) => !visibleProductScope.includes(String(product._id)));

        if (blockedProducts.length > 0) {
          throw new BadRequestException(
            `Products not available for this account: ${blockedProducts.map((product) => product.title).join(', ')}`,
          );
        }
      }

      const variantIds = lineItems.map((item) => item.variantId);
      const variants = await this.findVariants(variantIds);

      // Resolve pricing: apply price group / customer override prices
      try {
        const resolvedPrices = await this.pricingService.resolvePrices(user._id.toString(), variantIds);
        for (const rp of resolvedPrices) {
          const variant = variants.find((v) => v._id.toString() === rp.variantId || v._id === rp.variantId);
          if (variant && rp.source !== 'default') {
            variant.price = rp.price;
            if (rp.shippingFee !== undefined) variant.shippingFee = rp.shippingFee;
            if (rp.extraItemFee !== undefined) variant.extraItemFee = rp.extraItemFee;
          }
        }
      } catch {
        // Fallback to default prices if pricing service fails
      }

      // Resolve modifier overrides (Print Side / Type / Shipping) theo user → overlay lên product.modifiers
      try {
        const productIds = Array.from(new Set(products.map((p) => p._id)));
        const resolvedMods = await this.pricingService.resolveModifiers(user._id.toString(), productIds);
        for (const product of products) {
          const override = resolvedMods[product._id];
          if (override) this.applyModifierOverride(product, override);
        }
      } catch {
        // Fallback to default product modifiers if resolution fails
      }

      this.checkUniqueProvider(variants);

      const provider = await this.findProvider(variants[0].providerId);

      if (provider.code !== ProviderCode.FLASHSHIP) {
        productionLine = ProductionLine.Standard;
      }

      if (provider.status !== Status.Active) {
        throw new BadRequestException('Provider is inactive!');
      }

      const orderCode = await this.generateOrderCode(user, session);
      const newOrderId = myId();

      const {
        orderSubTotal,
        newLineItems,
        activeArtworkIds,
        activeMockupIds,
        defaultOrderStatus,
        shippingFee,
        orderExtraItemFee,
        totalQuantity,
        expeditedFee,
      } = this.processLineItems(
        lineItems,
        user,
        newOrderId,
        orderCode,
        provider,
        products,
        variants,
        shippingType,
        shippingMethod,
      );

      const {
        orderTotal,
        trackingInfo: labelTrackingInfo,
        labelShippingAddress,
      } = await this.processLabelFile(labelFileId, orderSubTotal);

      if (labelTrackingInfo) {
        trackingInfo = labelTrackingInfo;
      }

      let finalOrderTotal = orderTotal;

      if (shippingType === ShippingType.Normal) {
        finalOrderTotal = orderTotal.add(shippingFee);
        finalOrderTotal = finalOrderTotal.add(orderExtraItemFee);
      }

      if (shippingMethod === ShippingMethod.FlashShipLine3) {
        finalOrderTotal = finalOrderTotal.add(expeditedFee);
      }

      const createdLineItems = [];

      for (const lineItem of newLineItems) {
        if (partnerContext?.env) {
          (lineItem as any).partnerEnv = partnerContext.env;
        }

        // eslint-disable-next-line no-await-in-loop
        const createdLineItem = await this.lineItemRepository.create(lineItem, { session });
        createdLineItems.push(createdLineItem);
      }

      const createdLineItemIds = createdLineItems.map((item) => item._id);

      console.log('🚀 ~ OrderService ~ createdLineItemIds:', createdLineItemIds);

      if (createdLineItemIds.length !== lineItems.length) {
        throw new BadRequestException('Some line items are not created successfully, Please try importing again');
      }

      const orderData = {
        _id: newOrderId,
        externalId,
        shippingAddress: labelShippingAddress || shippingAddress,
        storeId: '',
        code: orderCode,
        shippingMethod,
        type,
        userId: user._id,
        status: defaultOrderStatus,
        priority: 0,
        shippingStatus: ShippingStatus.Pending,
        providerId: provider._id,
        tracking: partnerContext?.trackingNumber
          ? { trackingNumber: partnerContext.trackingNumber, carrierCode: labelTrackingInfo?.carrierCode || '' }
          : labelTrackingInfo || undefined,
        logs: [
          {
            status: defaultOrderStatus,
            date: new Date(),
            statusChanged: true,
            updatedById: user._id,
          },
        ],
        sellerNote,
        lineItemIds: createdLineItemIds,
        quantity: totalQuantity,
        isPaid: false,
        total: finalOrderTotal.toNumber(),
        subTotal: orderSubTotal.toNumber(),
        shippingFee,
        extraItemFee: orderExtraItemFee.toNumber(),
        labelFee: labelFileId ? DEFAULT_ORDER_LABEL_FEE : 0,
        labelFileId,
        labelService: labelFileId ? LabelService.Tiktok : LabelService.None,
        shippingType,
        productionLine,
        thirdShippingService: ThirdShippingService.None,
        downloadStatus: DownloadStatus.Pending,
        downloadErrors: null,
        referrerId: user.referrerId || undefined,

        isCombined,
        erpUserId,
        erpUser,
        erpDepartment,
        erpShopCode,
        marketplaceOrderIds,

        // Partner API tagging
        apiKeyId: partnerContext?.apiKeyId,
        partnerEnv: partnerContext?.env,
        partnerExternalRef: partnerContext?.externalRef,
      } satisfies OrderEntity;
      // console.log(orderData);
      const createdOrder = await this.orderRepository.create(orderData, { session });

      const activeImageIds = [...activeArtworkIds, ...activeMockupIds];

      await this.imageRepository.updateMany({ _id: { $in: activeImageIds } }, { status: Status.Active }, { session });

      await this.lineItemRepository.updateMany(
        { _id: { $in: createdLineItemIds } },
        { orderId: createdOrder._id },
        { session },
      );

      // throw new BadRequestException('stop');

      await session.commitTransaction();

      return createdOrder;
    } catch (error) {
      console.log('🚀 ~ OrderService ~ error:', error as Error);
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      // @ts-expect-error code is not exist in error
      if (error.code === 11_000) {
        console.log(error);

        if ((error as MongooseError).message.includes('index: trackingNumber_cancelCode')) {
          throw new BadRequestException(`Tracking number ${trackingInfo?.trackingNumber} already exists`);
        }

        throw new BadRequestException(`Order with external ID \`${externalId}\` already exists`);
      }

      // this.logger.info((error as Error).message);
      console.log((error as Error).message);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  private renameOrder(order: ExcelImportOrder) {
    const renamedOrder = {};

    for (const key in order) {
      if (key in REVERSED_ORDER_IMPORT_HEADERS) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[REVERSED_ORDER_IMPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrder;
  }

  private reverseRenameOrder(order: ExcelImportOrder) {
    const renamedOrder = {};

    for (const key in order) {
      if (key in ORDER_IMPORT_HEADERS) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[ORDER_IMPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrder;
  }

  private async downloadFile(url: string, type: ImageType | FileType, externalId: string): Promise<IFile> {
    const response = await axios.get(url, {
      responseType: 'arraybuffer',
    });

    const { headers, data, status } = response;

    // if (!(headers['content-type'] as string).startsWith('image/')) {
    //   throw new BadRequestException('Invalid image link');
    // }

    if (status !== 200) {
      throw new BadRequestException('Link Response return status code: ' + status);
    }

    const file: IFile = {
      encoding: 'base64',
      buffer: data,
      fieldname: 'file',
      mimetype: headers['content-type'],
      originalname: externalId + `${type === FileType.LabelFile ? '.pdf' : 'png'}`,
      size: Buffer.byteLength(data as Buffer), // Number.parseInt(headers['content-length'] as string, 10),
    };

    return file;
  }

  private async downloadAndUploadImage(url: string, type: ImageType, externalId: string, user: UserDocument) {
    const file = await this.downloadLimiter.schedule(() => this.downloadFile(url, type, externalId));

    return await this.uploadService.uploadImage(type, file, user);
  }

  private async uploadDriveImage(url: string, type: ImageType, externalId: string, user: UserDocument) {
    const imageId = UploadService.getGDriveFileId(url);

    if (!imageId) {
      throw new BadRequestException('Invalid drive image link');
    }

    if (imageId.length !== 33) {
      throw new BadRequestException('Invalid drive image link');
    }

    let data;

    try {
      // eslint-disable-next-line unicorn/no-await-expression-member
      data = (await axios.get(this.configService.GDriveCDNUrl + '/metadata/' + imageId)).data;
    } catch {
      throw new BadRequestException('Drive link error ' + imageId);
    }

    const metadata = data.imageMediaMetadata;

    const key = myNanoid() + '_' + myNanoid(10);

    const imageData: ImageEntity = {
      type,
      userId: user._id,
      key,
      mimetype: 'image/png',
      region: 'gdrive',
      objectId: externalId,
      bucket: 'thamvo-gdrive',
      fileSize: data.size,
      sha1: key,
      status: Status.Inactive,
      fileName: data.name,
      // folderId: folderId,
      width: metadata.width,
      height: metadata.height,
      dpi: 0,
      url: imageId,

      previewObjectId: imageId,
      previewKey: imageId,
      previewQuality: 100,
      previewWidth: 500,
      previewHeight: 500,
      previewUrl: imageId,
      previewFileSize: data.size,

      thumbObjectId: imageId,
      thumbKey: imageId,
      thumbQuality: 100,
      thumbWidth: 220,
      thumbHeight: 220,
      thumbUrl: imageId,
      thumbFileSize: data.size,
      isGoogleDrive: true,
    };

    return await this.imageRepository.create(imageData);
  }

  async uploadAnyDriveImage(url: string, type: ImageType, externalId: string, user: UserDocument) {
    if (url.includes('google.')) {
      const imageId = UploadService.getGDriveFileId(url);

      if (!imageId) {
        throw new BadRequestException('Invalid drive image link');
      }

      if (imageId.length !== 33) {
        throw new BadRequestException('Invalid drive image link');
      }

      // let data;

      // try {
      //   // eslint-disable-next-line unicorn/no-await-expression-member
      //   data = (await axios.get(this.configService.GDriveCDNUrl + '/metadata/' + imageId)).data;
      // } catch {
      //   throw new BadRequestException('Drive link error ' + imageId);
      // }

      // const metadata = data.imageMediaMetadata;

      const key = myNanoid() + '_' + myNanoid(10);

      const imageData: ImageEntity = {
        type,
        userId: user._id,
        key,
        mimetype: 'image/png',
        region: 'gdrive',
        objectId: externalId,
        bucket: 'any-gdrive',
        fileSize: 0,
        sha1: key,
        status: Status.Inactive,
        fileName: imageId,
        // folderId: folderId,
        width: 1024,
        height: 1024,
        dpi: 0,
        url,

        previewObjectId: imageId,
        previewKey: imageId,
        previewQuality: 100,
        previewWidth: 500,
        previewHeight: 500,
        previewUrl: url,
        previewFileSize: 0,

        thumbObjectId: imageId,
        thumbKey: imageId,
        thumbQuality: 100,
        thumbWidth: 220,
        thumbHeight: 220,
        thumbUrl: url,
        thumbFileSize: 0,
        isGoogleDrive: true,
      };

      return await this.imageRepository.create(imageData);
    }

    if (!process.env.IS_PROD) {
      throw new BadRequestException('Invalid drive image link');
    }

    const imageId = getHash(url);

    // let data;

    // try {
    //   // eslint-disable-next-line unicorn/no-await-expression-member
    //   data = (await axios.get(this.configService.GDriveCDNUrl + '/metadata/' + imageId)).data;
    // } catch {
    //   throw new BadRequestException('Drive link error ' + imageId);
    // }

    // const metadata = data.imageMediaMetadata;

    const key = myNanoid() + '_' + myNanoid(10);

    const imageData: ImageEntity = {
      type,
      userId: user._id,
      key,
      mimetype: 'image/png',
      region: 'any',
      objectId: externalId,
      bucket: 'any',
      fileSize: 0,
      sha1: key,
      status: Status.Inactive,
      fileName: imageId,
      // folderId: folderId,
      width: 1024,
      height: 1024,
      dpi: 0,
      url,

      previewObjectId: imageId,
      previewKey: imageId,
      previewQuality: 100,
      previewWidth: 500,
      previewHeight: 500,
      previewUrl: url,
      previewFileSize: 0,

      thumbObjectId: imageId,
      thumbKey: imageId,
      thumbQuality: 100,
      thumbWidth: 220,
      thumbHeight: 220,
      thumbUrl: url,
      thumbFileSize: 0,
      isGoogleDrive: true,
    };

    return await this.imageRepository.create(imageData);
  }

  async uploadTiktokMockupImage(url: string, type: ImageType, externalId: string, user: UserDocument) {
    // if (!url.includes('tiktokcdn-us.com')) {
    //   throw new BadRequestException('Invalid tiktok image link');
    // }

    // const imageId = url.split('tiktokcdn-us.com/')[1].split('?')[0];

    // if (!imageId) {
    //   throw new BadRequestException('Invalid tiktok image link');
    // }

    // const imageFormat = imageId.split('.')[1];

    // if (imageFormat !== 'png' && imageFormat !== 'jpeg') {
    //   throw new BadRequestException('Invalid tiktok image link');
    // }

    const imageId = nanoid(21);

    const imageFormat = 'png';

    const metadata = {
      width: 1080,
      height: 1080,
    };

    const key = myNanoid() + '_' + myNanoid(10);

    const imageData: ImageEntity = {
      type,
      userId: user._id,
      key,
      mimetype: `image/${imageFormat}`,
      region: 'tiktok',
      objectId: externalId,
      bucket: 'tiktok',
      fileSize: 0,
      sha1: key,
      status: Status.Inactive,
      fileName: imageId,
      // folderId: folderId,
      width: metadata.width,
      height: metadata.height,
      dpi: 0,
      url,

      previewObjectId: imageId,
      previewKey: imageId,
      previewQuality: 100,
      previewWidth: 500,
      previewHeight: 500,
      previewUrl: url,
      previewFileSize: 0,

      thumbObjectId: imageId,
      thumbKey: imageId,
      thumbQuality: 100,
      thumbWidth: 220,
      thumbHeight: 220,
      thumbUrl: url,
      thumbFileSize: 0,

      isTiktok: true,
    };

    return await this.imageRepository.create(imageData);
  }

  private async downloadAndUploadFile(
    url: string,
    type: FileType,
    externalId: string,
    user: UserDocument,
    order: ExcelImportOrder,
  ) {
    const file = await this.downloadLimiter.schedule(() => this.downloadFile(url, type, externalId));
    console.log('🚀 ~ OrderService ~ file:', file);

    // Only accept pdf files

    const fileType = await fromBuffer(file.buffer);

    if (!fileType) {
      throw new BadRequestException('File type is not recognized');
    }

    if (fileType.mime !== 'application/pdf') {
      throw new BadRequestException('File type is not pdf');
    }

    let result: ResFileDto;

    try {
      result = await this.uploadLimiter.schedule(() =>
        this.uploadService.uploadFile(
          type,
          file,
          user,
          {
            firstName: order.firstName!,
            lastName: order.lastName,
            email: order.email,
            phone: order.phone,
            addressLine1: order.addressLine1!,
            addressLine2: order.addressLine2,
            city: order.city!,
            region: order.region!,
            country: order.country!,
            zip: order.zip!,
          },
          order.trackingNumber ? order.trackingNumber.replaceAll(/\s/g, '') : '',
          order.shippingLabelUrl || url,
        ),
      );
    } catch (error) {
      console.log('🚀 ~ OrderService ~ error:', error);

      throw new BadRequestException('Upload file error');
    }

    return result;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private async formatSingleOrder(
    formattedOrders: CreateOrderDto[],
    importOrder: ExcelImportOrder,
    variants: ProductVariantDocument[],
    stores: StoreDocument[],
    user: UserDocument,
    // erpResults: Array<{
    //   orderId: string;
    //   erpUser: string;
    //   erpDepartment: string;
    //   erpUserId: string;
    //   erpShopCode: string;
    // }>,
  ) {
    // console.log('🚀 ~ OrderService ~ erpResults:', erpResults);
    const parseResult = ExcelImportOrderZod.safeParse(importOrder);

    if (!parseResult.success) {
      // eslint-disable-next-line no-console
      console.log('Invalid import data:', parseResult.error);

      // Lỗi tự viết đã đủ nghĩa → chỉ hiện câu lỗi; lỗi mặc định của zod kèm tên cột seller thấy (không lộ tên field nội bộ).
      throw new Error(
        parseResult.error.errors
          .map((error) => {
            if (error.code === 'custom') {
              return error.message;
            }

            const column = ORDER_IMPORT_COLUMNS.find((item) => item.key === error.path[0])?.header;

            return column ? `${column}: ${error.message}` : error.message;
          })
          .join('; '),
      );
    }

    let marketplaceOrderIds = parseResult.data?.marketplaceOrderIds?.split(';').map((id) => id.trim());

    marketplaceOrderIds = marketplaceOrderIds?.filter((item) => item !== '');

    console.log('🚀 ~ OrderService ~ marketplaceOrderIds:', marketplaceOrderIds);
    let isCombined = false;

    if (marketplaceOrderIds && marketplaceOrderIds.length > 1) {
      isCombined = true;
    }

    let erpUserId: string | undefined;
    let erpUser: string | undefined;
    let erpDepartment: string | undefined;
    let erpShopCode: string | undefined;

    // if (
    //   !process.env.IS_PROD &&
    //   marketplaceOrderIds &&
    //   marketplaceOrderIds.length > 0
    // ) {
    //   for (const orderId of marketplaceOrderIds) {
    //     const erpResult = erpResults.find((result: any) => result.orderId === orderId);

    //     if (erpResult) {
    //       if (erpUserId && erpUserId !== erpResult.erpUserId) {
    //         throw new BadRequestException('ERP user is not same ' + orderId);
    //       }

    //       if (erpShopCode && erpShopCode !== erpResult.erpShopCode) {
    //         throw new BadRequestException('ERP shop code is not same ' + orderId);
    //       }

    //       erpUserId = erpResult.erpUserId;
    //       console.log('🚀 ~ OrderService ~ erpUserId:', erpUserId);
    //       erpUser = erpResult.erpUser;
    //       erpDepartment = erpResult.erpDepartment;
    //       erpShopCode = erpResult.erpShopCode;
    //     } else {
    //       throw new BadRequestException('ERP order not found ' + orderId);
    //     }
    //   }
    // }

    const variantId = variants.find(
      (variant) =>
        (importOrder.sku && (variant.sku === importOrder.sku || variant.legacySku === importOrder.sku)) ||
        variant.code === importOrder.variantId,
    )?._id;

    if (!variantId) {
      throw new Error('Variant ID not found');
    }

    let frontArtwork: ImageDocument | undefined;
    let backArtwork: ImageDocument | undefined;
    let leftArtwork: ImageDocument | undefined;
    let rightArtwork: ImageDocument | undefined;
    let collarArtwork: ImageDocument | undefined;
    let mockup1: ImageDocument | undefined;
    let mockup2: ImageDocument | undefined;
    const mockups: string[] = [];

    // // eslint-disable-next-line no-await-in-loop
    // if (order.frontArtworkUrl) {
    //   // eslint-disable-next-line no-await-in-loop
    //   frontArtwork = await this.downloadAndUploadImage(
    //     order.frontArtworkUrl,
    //     ImageType.Artwork,
    //     order.externalId,
    //     user,
    //   );
    // } else {
    //   throw new Error('Front artwork not found');
    // }

    if (importOrder.frontArtworkUrl) {
      // eslint-disable-next-line no-await-in-loop
      frontArtwork = await this.uploadAnyDriveImage(
        importOrder.frontArtworkUrl,
        ImageType.Artwork,
        importOrder.externalId,
        user,
      );
    }

    // console.log(importOrder.backArtworkUrl, importOrder.printArea);

    if (importOrder.backArtworkUrl) {
      // if (importOrder.frontArtworkUrl && importOrder.printArea !== PrintArea.TwoSide) {
      //   throw new BadRequestException('Print area is not `2 side`');
      // }

      // eslint-disable-next-line no-await-in-loop
      backArtwork = await this.uploadAnyDriveImage(
        importOrder.backArtworkUrl,
        ImageType.Artwork,
        importOrder.externalId,
        user,
      );
    }

    if (importOrder.leftArtworkUrl) {
      leftArtwork = await this.uploadAnyDriveImage(
        importOrder.leftArtworkUrl,
        ImageType.Artwork,
        importOrder.externalId,
        user,
      );
    }

    if (importOrder.rightArtworkUrl) {
      rightArtwork = await this.uploadAnyDriveImage(
        importOrder.rightArtworkUrl,
        ImageType.Artwork,
        importOrder.externalId,
        user,
      );
    }

    if (importOrder.collarArtworkUrl) {
      collarArtwork = await this.uploadAnyDriveImage(
        importOrder.collarArtworkUrl,
        ImageType.Artwork,
        importOrder.externalId,
        user,
      );
    }

    if (importOrder.mockupUrl1) {
      mockup1 = await this.uploadTiktokMockupImage(
        importOrder.mockupUrl1,
        ImageType.Mockup,
        importOrder.externalId,
        user,
      );

      mockups.push(mockup1._id);
    }

    if (importOrder.mockupUrl2) {
      mockup2 = await this.uploadTiktokMockupImage(
        importOrder.mockupUrl2,
        ImageType.Mockup,
        importOrder.externalId,
        user,
      );

      mockups.push(mockup2._id);
    }

    // parseUrls(frontArtwork);

    const store = stores.find((myStore) => myStore.name === importOrder.storeName);

    let storeId;

    if (store) {
      storeId = store._id;
    }

    let labelFile;

    if (importOrder.shippingLabelUrl) {
      let newLabelUrl = importOrder.shippingLabelUrl;

      if (importOrder.shippingLabelUrl.includes('google')) {
        const imageId = UploadService.getGDriveFileId(newLabelUrl);

        newLabelUrl = 'https://drive.google.com/uc?export=download&id=' + imageId;
      }

      importOrder.shippingType = ShippingType.Label;

      try {
        // eslint-disable-next-line no-await-in-loop
        labelFile = await this.downloadAndUploadFile(
          newLabelUrl,
          FileType.LabelFile,
          importOrder.externalId,
          user,
          importOrder,
        );
      } catch (error) {
        throw new BadRequestException('Shipping label url is invalid - ' + (error as Error).message);
      }
    } else {
      // throw new BadRequestException('Shipping label not found');
      importOrder.shippingType = ShippingType.Normal;
    }

    const existedOrder = formattedOrders.find((o) => o.externalId === importOrder.externalId);
    // console.log('🚀 ~ OrderService ~ existedOrder:', existedOrder);

    // eslint-disable-next-line @typescript-eslint/no-shadow
    const variant = variants.find(
      (variant) =>
        (importOrder.sku && (variant.sku === importOrder.sku || variant.legacySku === importOrder.sku)) ||
        variant.code === importOrder.variantId,
    );

    if (!variant) {
      throw new BadRequestException('Variant not found');
    }

    // Chuẩn hoá printSide về enum theo số mặt ('2 Side' -> '2 side', 'Front'/'Back' -> '1 side').
    const printSide = OrderService.normalizePrintSide(importOrder.printSide);
    // Có label → Customer Label, không có label → Factory Label (giá trị ghi sai đã bị ExcelImportOrderZod chặn).
    const fulfillShipping = shippingMethodForLabel(importOrder.shippingType === ShippingType.Label);

    if (existedOrder) {
      existedOrder.lineItems.push({
        productId: variant.productId,
        variantId: variant._id,
        quantity: Number(importOrder.quantity),
        frontArtworkId: frontArtwork ? frontArtwork._id : undefined,
        backArtworkId: backArtwork ? backArtwork._id : undefined,
        leftArtworkId: leftArtwork ? leftArtwork._id : undefined,
        rightArtworkId: rightArtwork ? rightArtwork._id : undefined,
        collarArtworkId: collarArtwork ? collarArtwork._id : undefined,
        mockupIds: mockups,
        providerOptionalSku: importOrder.providerOptionalSku,
        index: importOrder.index,
        sellerNote: importOrder.sellerNote,
        // Trục tách khỏi variant (Color × Size) — nhập từ cột riêng
        printSide,
        printType: importOrder.printType as CreateLineItemDto['printType'],
        shippingMethod: fulfillShipping,
      });
    } else {
      let shippingMethod: ShippingMethod = ShippingMethod.Standard;

      if (importOrder.shippingMethod === '3') {
        shippingMethod = ShippingMethod.FlashShipLine3;
      } else if (importOrder.shippingMethod === '6') {
        shippingMethod = ShippingMethod.FlashShipLine6;
      }

      const shippingAddress = {
        firstName: importOrder.firstName!,
        lastName: importOrder.lastName,
        email: importOrder.email,
        phone: importOrder.phone,
        addressLine1: importOrder.addressLine1!,
        addressLine2: importOrder.addressLine2,
        city: importOrder.city!,
        region: importOrder.region!,
        zip: importOrder.zip!,
        country: importOrder.country!,
      };

      formattedOrders.push({
        storeId,
        externalId: importOrder.externalId,
        labelFileId: labelFile?._id || null,
        shippingType: importOrder.shippingType,
        labelService: importOrder.shippingType === ShippingType.Label ? LabelService.Tiktok : LabelService.None,
        shippingMethod,
        productionLine: importOrder.productionLine,
        shippingAddress,
        sellerNote: importOrder.sellerNote,
        lineItems: [
          {
            productId: variant.productId,
            variantId: variant._id,
            quantity: Number(importOrder.quantity),
            frontArtworkId: frontArtwork ? frontArtwork._id : undefined,
            backArtworkId: backArtwork ? backArtwork._id : undefined,
            leftArtworkId: leftArtwork ? leftArtwork._id : undefined,
            rightArtworkId: rightArtwork ? rightArtwork._id : undefined,
            collarArtworkId: collarArtwork ? collarArtwork._id : undefined,
            mockupIds: mockups,
            providerOptionalSku: importOrder.providerOptionalSku,
            index: importOrder.index,
            sellerNote: importOrder.sellerNote,
            // Trục tách khỏi variant (Color × Size) — nhập từ cột riêng
            printSide,
            printType: importOrder.printType as CreateLineItemDto['printType'],
            shippingMethod: fulfillShipping,
          },
        ],
        isCombined,
        marketplaceOrderIds,
        erpUserId,
        erpUser,
        erpDepartment,
        erpShopCode,
      });
    }
  }

  // Alias giá trị cũ/không chuẩn (không dấu cách, lowercase) -> enum PrintSide theo số mặt.
  private static readonly PRINT_SIDE_ALIASES: Record<string, PrintSide> = {
    blank: PrintSide.NoPrint,
    none: PrintSide.NoPrint,
    noprint: PrintSide.NoPrint,
    front: PrintSide.OneSide,
    back: PrintSide.OneSide,
    '1side': PrintSide.OneSide,
    '2side': PrintSide.TwoSide,
    '3side': PrintSide.ThreeSide,
  };

  // Chuẩn hoá printSide nhập từ import/API về enum. Case-insensitive; map legacy Front/Back/Blank.
  static normalizePrintSide(value?: string): PrintSide | undefined {
    const raw = String(value ?? '').trim();
    if (!raw) return undefined;
    const lower = raw.toLowerCase();
    const canonical = getObjectValues(PrintSide).find((v) => v.toLowerCase() === lower);
    if (canonical) return canonical;
    return OrderService.PRINT_SIDE_ALIASES[lower.replace(/\s+/g, '')];
  }

  formatMarketplaceOrderIds = (order: ExcelImportOrder) => {
    let marketplaceOrderIds: string[] = [];

    if (order.externalId.length >= 18 && !order.externalId.startsWith('PO')) {
      if (order.externalId.includes('-')) {
        const orderIds = order.externalId.split('-');

        for (const orderId of orderIds) {
          marketplaceOrderIds.push(orderId.trim());
        }
      } else {
        marketplaceOrderIds.push(order.externalId);
      }
    }

    marketplaceOrderIds = marketplaceOrderIds.filter((orderId) => {
      // eslint-disable-next-line sonarjs/prefer-single-boolean-return
      if (orderId.startsWith('57') && orderId.length === 18) {
        return true;
      }

      return false;
    });

    const uniqueMarketplaceOrderIds = [...new Set(marketplaceOrderIds)];
    console.log('🚀 ~ formatMarketplaceOrderIds ~ uniqueMarketplaceOrderIds:', uniqueMarketplaceOrderIds);

    // return uniqueMarketplaceOrderIds.join(';');
    order.marketplaceOrderIds = uniqueMarketplaceOrderIds.join(';');
  };

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private async formatOrders(importOrderRows: ExcelImportOrder[], user: UserDocument): Promise<CreateOrderDto[]> {
    // Match variant theo SKU public (ưu tiên) hoặc code — hỗ trợ cả import cũ lẫn mới
    const variantCodes = [...new Set(importOrderRows.map((item) => item.variantId).filter(Boolean))];
    const variantSkus = [...new Set(importOrderRows.map((item) => item.sku).filter(Boolean))];
    const variants = await this.productVariantRepository.findAll(
      { $or: [{ code: { $in: variantCodes } }, { sku: { $in: variantSkus } }, { legacySku: { $in: variantSkus } }] },
      {
        select: ['_id', 'code', 'sku', 'legacySku', 'productId'],
        populate: {
          path: 'product',
          select: ['sellerId'],
        },
      },
    );

    const unresolvedRows = importOrderRows.filter(
      (item) =>
        !variants.some(
          (variant) =>
            (item.sku && (variant.sku === item.sku || variant.legacySku === item.sku)) || variant.code === item.variantId,
        ),
    );

    if (unresolvedRows.length) {
      const nonExistingVariantIds = [...new Set(unresolvedRows.map((item) => item.sku || item.variantId))];

      throw new BadRequestException('Variant count not match: ' + nonExistingVariantIds.join(', '));
    }

    const allStoreNames = importOrderRows.map((item) => item.storeName);
    const uniqueStoreNames = [...new Set(allStoreNames)];
    const stores = await this.storeRepository.findAll({ name: { $in: uniqueStoreNames }, userId: user._id });

    for (const item of importOrderRows) {
      this.formatMarketplaceOrderIds(item);

      console.log('🚀 ~ OrderService ~ formatOrders ~ item:', item.marketplaceOrderIds);
    }

    // let allMarketplaceOrderIds = importOrderRows.flatMap((item) => item.marketplaceOrderIds?.split(';'));
    // allMarketplaceOrderIds = allMarketplaceOrderIds.filter((item) => item !== '');
    // allMarketplaceOrderIds = [...new Set(allMarketplaceOrderIds)];
    // console.log('🚀 ~ OrderService ~ formatOrders ~ allMarketplaceOrderIds:', allMarketplaceOrderIds);

    // let erpResults: any;

    // console.log('test', process.env.IS_PROD, allMarketplaceOrderIds.length);
    // console.log('🚀 ~ OrderService ~ formatOrders ~ process.env.ERP_API_URL:', process.env.ERP_API_URL);

    // if (!process.env.IS_PROD && allMarketplaceOrderIds.length > 0) {
    //   try {
    //     const data = (
    //       await axios.get(`${process.env.ERP_API_URL}/tiktok-orders/check-orders`, {
    //         params: {
    //           orderIds: allMarketplaceOrderIds.join(','),
    //         },
    //       })
    //     ).data;
    //     console.log('🚀 ~ OrderService ~ formatOrders ~ data:', data);

    //     if (data.success !== true) {
    //       throw new BadRequestException('Fail to check ERP orders: ' + data.message);
    //     }

    //     erpResults = data.data;

    //     if (!Array.isArray(erpResults)) {
    //       throw new BadRequestException('Fail to check ERP orders: ' + 'Not an array');
    //     }
    //   } catch (error) {
    //     console.log('🚀 ~ OrderService ~ formatOrders ~ error:', error);

    //     throw new BadRequestException('Fail to check ERP orders: ' + (error as Error).message);
    //   }
    // }

    const promises = [];

    const formattedOrders: CreateOrderDto[] = [];

    // eslint-disable-next-line unicorn/no-for-loop
    for (let i = 0; i < importOrderRows.length; i++) {
      const order = importOrderRows[i];
      order.index = i;

      promises.push(
        // eslint-disable-next-line @typescript-eslint/no-misused-promises, no-async-promise-executor
        new Promise(async (resolve) => {
          try {
            if (process.env.IS_PROD) {
              const variant = variants.find((item) => item.code === order.variantId);

              if (variant?.product?.sellerId && variant?.product?.sellerId !== user._id) {
                order.result = 'Seller Variant not found';
                resolve(true);

                return;
              }
            }

            await this.formatSingleOrder(formattedOrders, order, variants, stores, user);
            resolve(true);
          } catch (error) {
            order.result = (error as Error).message;
            resolve((error as Error).message);
          }
        }),
      );
    }

    const result = await Promise.all(promises);
    console.log('🚀 ~ OrderService ~ formatOrders ~ result:', result);

    for (const order of formattedOrders) {
      order.lineItems.sort((a, b) => a.index! - b.index!);
    }

    return formattedOrders;
  }

  async importOrders(importOrdersDto: ImportOrdersDto, user: UserDocument): Promise<ImportOrderResult[]> {
    const { fileContent, targetUserId, orderDate } = importOrdersDto;

    // "Nhập hộ": chỉ SuperAdmin được chọn user khác + ngày khác để đơn coi như do user đó tự lên vào ngày đó.
    if ((targetUserId || orderDate) && !isSuperAdmin(user)) {
      throw new BadRequestException('Only SuperAdmin can import orders on behalf of another user/date');
    }

    let attributedUser = user;

    if (targetUserId) {
      const foundTargetUser = await this.userRepository.findOneById(targetUserId, {
        populate: { path: 'role', select: 'name' },
      });

      if (!foundTargetUser) {
        throw new BadRequestException('Target user not found');
      }

      attributedUser = foundTargetUser;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const d3Object = csvParse(fileContent.trim());
    console.log('🚀 ~ OrderService ~ importOrders ~ d3Object:', d3Object);

    // eslint-disable-next-line sonarjs/no-unused-collection
    let orders: ExcelImportOrder[] = [];

    for (const order of d3Object) {
      const renamedOrder = this.renameOrder(order as unknown as ExcelImportOrder);

      for (const key in renamedOrder) {
        // @ts-expect-error key
        if (!renamedOrder[key]) {
          // @ts-expect-error key
          renamedOrder[key] = undefined;
        }
      }

      orders.push(renamedOrder);
    }

    orders = orders.filter((item) => item.externalId);

    const formattedOrders = await this.formatOrders(orders, attributedUser);

    // await Promise.all(formattedOrders.map((order) => this.createOrder(order, user, OrderType.Import)));

    // console.log(JSON.stringify(formattedOrders, null, 2));

    // Gom kết quả theo Order ID (1 đơn có thể nhiều dòng); lỗi từng dòng (format) đã ghi ở row.result.
    const results = new Map<string, ImportOrderResult>();

    for (const row of orders) {
      const item = results.get(row.externalId) ?? { externalId: row.externalId, success: false, errors: [] };

      if (row.result) {
        item.errors.push(row.result);
      }

      results.set(row.externalId, item);
    }

    for (const order of formattedOrders) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const newOrder = await this.createOrder(order, attributedUser, OrderType.Import);

        if (orderDate) {
          // Mongoose's `timestamps` plugin tự xoá `$set.createdAt` của caller trên findOneAndUpdate (không phải
          // upsert) rồi âm thầm bỏ qua — phải tắt riêng field này mới backdate được (xem IDatabaseFindOneOptions.timestamps).
          // eslint-disable-next-line no-await-in-loop
          await this.orderRepository.findOneByIdAndUpdate(
            String(newOrder._id),
            { $set: { createdAt: orderDate, 'logs.0.date': orderDate } },
            { timestamps: { createdAt: false } },
          );
        }

        results.get(order.externalId)!.orderCode = newOrder.code;
      } catch (error) {
        results.get(order.externalId)!.errors.push((error as Error).message);
      }
    }

    // Đơn lỗi trước, đơn thành công sau. Đơn đã tạo nhưng có dòng lỗi (dòng đó bị bỏ) vẫn tính là lỗi.
    return [...results.values()]
      .map((item) => ({
        ...item,
        errors: [...new Set(item.errors)],
        success: Boolean(item.orderCode) && item.errors.length === 0,
      }))
      .sort((a, b) => Number(a.success) - Number(b.success));
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async importOrdersBaseCost(importOrdersDto: ImportOrderBaseCostDto, _user: UserDocument): Promise<Buffer> {
    const { fileContent } = importOrdersDto;

    // Get China providers once
    const chinaProviders = await this.providerRepository.findAll({
      country: 'China',
    });
    const chinaProviderIds = chinaProviders.map((provider) => provider._id);

    // Parse CSV and clean data in one pass
    const orders = csvParse(fileContent.trim()).map((row) => ({
      orderId: row.orderId,
      baseCost: Number(row.baseCost) || 0,
      result: undefined as string | undefined,
    }));

    // Early exit if no orders
    if (orders.length === 0) {
      return Buffer.from(csvFormat([]));
    }

    // Get unique order IDs
    const uniqueOrderIds = [...new Set(orders.map((order) => order.orderId))];

    // Find existing orders that need updates
    const existingOrders = await this.orderRepository.findAll(
      {
        externalId: { $in: uniqueOrderIds },
        providerId: { $in: chinaProviderIds },
        baseCost: { $exists: false },
      },
      { select: ['_id', 'externalId'] },
    );

    // Create lookup map
    const existingOrdersMap = new Map(existingOrders.map((order) => [order.externalId, order]));

    // Track seen orders for duplicate detection
    const seenOrderIds = new Set<string>();

    // Process in chunks
    const chunkSize = 100;

    for (let i = 0; i < orders.length; i += chunkSize) {
      const chunk = orders.slice(i, i + chunkSize);

      // Build bulk operations for chunk
      const bulkOps = chunk
        .filter((order) => {
          // Handle duplicates and missing orders
          if (seenOrderIds.has(order.orderId)) {
            order.result = 'Duplicate order ID';

            return false;
          }

          seenOrderIds.add(order.orderId);

          const existingOrder = existingOrdersMap.get(order.orderId);

          if (!existingOrder) {
            order.result = 'Order not found';

            return false;
          }

          order.result = 'Success';

          return true;
        })
        .map((order) => ({
          updateOne: {
            filter: { _id: existingOrdersMap.get(order.orderId)?._id },
            update: { $set: { baseCost: order.baseCost } },
          },
        }));

      // Execute bulk update if there are operations
      if (bulkOps.length > 0) {
        try {
          // eslint-disable-next-line no-await-in-loop
          await this.orderModel.bulkWrite(bulkOps, { ordered: false });
        } catch (error) {
          console.error('Bulk update failed:', error);

          // Mark failed orders
          for (const order of chunk) {
            if (order.result === 'Success') {
              order.result = 'Update failed';
            }
          }
        }
      }
    }

    // Return results as CSV
    return Buffer.from(csvFormat(orders));
  }

  renameOrderTracking(order: ExcelImportOrderTracking) {
    const renamedOrder = {};

    const normalizedHeaders = Object.fromEntries(
      Object.entries(REVERSED_ORDER_TRACKING_IMPORT_HEADERS).map(([k, v]) => [k.trim().toLowerCase(), v]),
    );

    for (const key in order) {
      if (key.trim().toLowerCase() in normalizedHeaders) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[normalizedHeaders[key.trim().toLowerCase()]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrderTracking;
  }

  renameOrderShipOut(order: ExcelImportOrderShipOuts) {
    const renamedOrder = {};

    const normalizedHeaders = Object.fromEntries(
      Object.entries(REVERSED_BULK_SHIP_OUT_ORDERS_HEADERS).map(([k, v]) => [k.trim().toLowerCase(), v]),
    );

    for (const key in order) {
      if (key.trim().toLowerCase() in normalizedHeaders) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[normalizedHeaders[key.trim().toLowerCase()]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrderShipOuts;
  }

  reverseRenameOrderTracking(order: ExcelImportOrderTracking) {
    const renamedOrder = {};

    for (const key in order) {
      if (key in ORDER_TRACKING_IMPORT_HEADERS) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[ORDER_TRACKING_IMPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrderTracking;
  }

  renameRow<K>(row: Record<string, unknown>, headers: Record<string, unknown>) {
    const renamedRow = {};

    for (const key in row) {
      if (key in headers) {
        // @ts-expect-error type
        renamedRow[headers[key]] = row[key];
      }
    }

    return renamedRow as K;
  }

  cleanDataFromCSV(fileContent: string) {
    const d3Object = csvParse(fileContent.trim());

    const trackingRows: ExcelImportOrderTracking[] = [];

    for (const order of d3Object) {
      const renamedOrder = this.renameOrderTracking(order as unknown as ExcelImportOrderTracking);
      trackingRows.push(renamedOrder);
    }

    return trackingRows.filter((item) => item.orderId);
  }

  formatShipOutsDataCSV(fileContent: string) {
    const rows = csvParse(fileContent.trim());

    const orders: ExcelImportOrderShipOuts[] = [];

    for (const row of rows) {
      for (const key of Object.keys(row)) {
        if (row[key] === '') {
          delete row[key];
        }
      }

      const renamedOrder = this.renameOrderShipOut(row as unknown as ExcelImportOrderShipOuts);

      const formattedOrder = ExcelImportBulkShipOutOrderZod.safeParse(renamedOrder);

      if (!formattedOrder.success) {
        throw new BadRequestException(formattedOrder.error.issues[0].message);
      }

      orders.push(formattedOrder.data);
    }

    // return orders.filter((item) => item.orderId);
    return orders.filter(Boolean);
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async updateManyOrderTracking(
    toUpdate: ExcelImportOrderTracking[],
    existingOrdersMap: Map<string, OrderDocument>, // Sử dụng Map thay vì mảng
    user: UserDocument,
    batchSize = 500,
  ) {
    const updateOperations = toUpdate
      .map((item) => {
        const orderDocument = existingOrdersMap.get(item.orderId);

        if (!orderDocument) {
          return null;
        }

        const trackingInfo = {
          trackingNumber: item.trackingNumber,
          shippingLabelUrl: item.shippingLabelUrl,
        };

        return {
          updateOne: {
            filter: { _id: orderDocument._id },
            update: {
              $set: {
                tracking: trackingInfo,
              },
              $push: {
                logs: {
                  status: 'Import Order Tracking',
                  date: new Date(),
                  statusChanged: true,
                  updatedById: user._id,
                },
              },
            },
          },
          orderId: item.orderId,
        };
      })
      .filter((update) => update !== null);

    // Th��c hiện các cập nhật hàng loạt theo batch
    const result: any = {};

    for (let i = 0; i < updateOperations.length; i += batchSize) {
      const batch = updateOperations.slice(i, i + batchSize);

      if (batch.length > 0) {
        try {
          // @ts-expect-error batch
          // eslint-disable-next-line no-await-in-loop
          const batchResult = await this.orderModel.bulkWrite(batch);
          // console.log('🚀 ~ OrderService ~ batchResult:', batchResult);
          // OrderService ~ batchResult: BulkWriteResult {
          //   insertedCount: 0,
          //   matchedCount: 19,
          //   modifiedCount: 19,
          //   deletedCount: 0,
          //   upsertedCount: 0,
          //   upsertedIds: {},
          //   insertedIds: {}
          // }

          // Đánh dấu kết quả thành công cho các order trong batch này
          for (const op of batch) {
            const item = toUpdate.find((order) => order.orderId === op.orderId);
            // console.log('🚀 ~ OrderService ~ item:', item);

            if (item) {
              item.result = 'Success';
            }
          }

          result.modifiedCount += batchResult.modifiedCount;
          result.matchedCount += batchResult.matchedCount;
          result.upsertedCount += batchResult.upsertedCount;
          result.upsertedIds = { ...result.upsertedIds, ...batchResult.upsertedIds };
        } catch (error) {
          console.error('🚀 ~ OrderService ~ bulkWrite error:', error);

          // Đánh dấu lỗi cho các order trong batch này
          for (const op of batch) {
            const item = toUpdate.find((order) => order.orderId === op.orderId);

            if (item) {
              item.result = `Failed: ${(error as Error).message}`;
            }
          }
        }
      }
    }

    return result;
  }

  async importOrderTrackings(importOrderTrackingsDto: ImportOrderTrackingsDto, user: UserDocument): Promise<Buffer> {
    const { fileContent } = importOrderTrackingsDto;

    const trackingRows: ExcelImportOrderTracking[] = this.cleanDataFromCSV(fileContent);

    try {
      const existingOrders = await this.orderRepository.findAll(
        {
          externalId: { $in: trackingRows.map((item) => item.orderId) },
        },
        {
          select: ['_id', 'externalId', 'shippingType', 'tracking'],
        },
      );

      // Chuyển đổi existingOrders thành Map để truy xuất nhanh hơn
      const existingOrdersMap = new Map(existingOrders.map((order) => [order.externalId, order]));

      // Sử dụng Set để kiểm tra các orderId đã gặp để phát hiện trùng lặp
      const seenOrderIds = new Set<string>();

      // Kết hợp filter và kiểm tra duplicate trong một vòng lặp duy nhất
      // eslint-disable-next-line unicorn/no-array-reduce
      const validOrders = trackingRows.reduce<ExcelImportOrderTracking[]>((acc, item) => {
        const orderDocument = existingOrdersMap.get(item.orderId);

        if (seenOrderIds.has(item.orderId)) {
          item.result = 'Duplicate order ID';
        } else if (!orderDocument) {
          item.result = 'Order not found';
        } else if (orderDocument.shippingType !== ShippingType.Normal) {
          item.result = 'Order shipping type is not seller shipping';
        } else if (orderDocument.tracking?.trackingNumber && orderDocument.tracking.shippingLabelUrl) {
          item.result = 'Tracking number and shipping label url already exist (Import not allowed)';
        } else {
          acc.push(item);
          seenOrderIds.add(item.orderId);
        }

        return acc;
      }, []);

      // console.log('🚀 ~ OrderService ~ importOrderTrackings ~ validOrders:', validOrders);

      await this.updateManyOrderTracking(validOrders, existingOrdersMap, user);
    } catch (error) {
      console.log('🚀 ~ OrderService ~ importOrderTrackings ~ error:', error);
    }

    const renamedOrders = trackingRows.map((item) => this.reverseRenameOrderTracking(item));

    const csvString = csvFormat(renamedOrders);
    // console.log('🚀 ~ OrderService ~ importOrderTrackings ~ csvString:', csvString);

    return Buffer.from(csvString, 'utf8');
  }

  private getOrderStatusUpdate(
    type: BulkImportUpdateOrderType,
    item: ExcelImportOrderShipOuts,
    orderDocument: OrderDocument,
  ): {
    orderStatus?: OrderStatus;
    updateField: string;
    customMessage: string;
    statusChanged: boolean;
  } {
    const updates = {
      orderStatus: undefined as OrderStatus | undefined,
      updateField: '',
      customMessage: '',
      statusChanged: true,
    };

    switch (type) {
      case BulkImportUpdateOrderType.ShipOut: {
        updates.orderStatus = item.result === 'Skipped' ? undefined : OrderStatus.ShipOut;
        updates.updateField = 'shipOutDate';
        break;
      }

      case BulkImportUpdateOrderType.UpdateShipOutDate: {
        updates.updateField = 'shipOutDate';
        updates.statusChanged = false;
        updates.customMessage = `Update ship out date from ${orderDocument.shipOutDate?.toLocaleDateString('vi-VN')} to ${item.date.toLocaleDateString('vi-VN')}`;
        break;
      }

      case BulkImportUpdateOrderType.ShipmentReceived: {
        updates.orderStatus = OrderStatus.ShipmentReceived;
        updates.updateField = 'shipmentReceivedDate';
        break;
      }

      case BulkImportUpdateOrderType.Manifest: {
        updates.orderStatus = OrderStatus.Manifest;
        updates.updateField = 'manifestDate';
        updates.customMessage = `Order ${OrderStatus.Manifest} at ${item.date.toLocaleDateString('vi-VN')} - ${item.boxSku}`;
        break;
      }

      case BulkImportUpdateOrderType.USArrival: {
        updates.orderStatus = OrderStatus.USArrival;
        updates.updateField = 'usArrivalDate';
        break;
      }

      case BulkImportUpdateOrderType.CarrierReceived: {
        updates.orderStatus = OrderStatus.CarrierReceived;
        updates.updateField = 'carrierReceiveDate';
        break;
      }
    }

    return updates;
  }

  private createUpdateOperation(
    item: ExcelImportOrderShipOuts,
    orderDocument: OrderDocument,
    type: BulkImportUpdateOrderType,
    user: UserDocument,
    newDate: Date,
  ): any {
    const { orderStatus, updateField, customMessage, statusChanged } = this.getOrderStatusUpdate(
      type,
      item,
      orderDocument,
    );

    if ((!orderStatus || !updateField) && type !== BulkImportUpdateOrderType.UpdateShipOutDate) {
      throw new BadRequestException('Cannot map order status');
    }

    return {
      updateOne: {
        filter: { _id: orderDocument._id },
        update: {
          $set: {
            [updateField]: item.date,
            ...(orderStatus && { status: orderStatus }),
            ...(type === BulkImportUpdateOrderType.Manifest && { boxSku: item.boxSku }),
          },
          $push: {
            logs: {
              status: orderStatus,
              message: customMessage || `Order ${orderStatus} at ${item.date.toLocaleDateString('vi-VN')}`,
              date: newDate,
              statusChanged,
              updatedById: user._id,
            },
          },
        },
      },
    };
  }

  private async processBatch(batch: any[], toUpdate: ExcelImportOrderShipOuts[], result: any): Promise<void> {
    try {
      const batchResult = await this.orderModel.bulkWrite(batch);

      for (const op of batch) {
        const item = toUpdate.find((order) => order.orderId === op.trackingNumber);

        if (item) {
          item.result = 'Success';
        }
      }

      result.modifiedCount = (result.modifiedCount || 0) + batchResult.modifiedCount;
      result.matchedCount = (result.matchedCount || 0) + batchResult.matchedCount;
      result.upsertedCount = (result.upsertedCount || 0) + batchResult.upsertedCount;
      result.upsertedIds = { ...result.upsertedIds, ...batchResult.upsertedIds };
    } catch (error) {
      console.error('🚀 ~ OrderService ~ bulkWrite error:', error);

      for (const op of batch) {
        const item = toUpdate.find((order) => order.orderId === op.orderId);

        if (item) {
          item.result = `Failed: ${(error as Error).message}`;
        }
      }
    }
  }

  async updateBulkOrdersShipOutByTrackingNumber(
    toUpdate: ExcelImportOrderShipOuts[],
    existingOrdersMap: Map<string, OrderDocument>,
    type: BulkImportUpdateOrderType,
    user: UserDocument,
    newDate: Date,
    batchSize = 500,
  ): Promise<any> {
    const updateOperations = toUpdate
      .map((item) => {
        const orderDocument = existingOrdersMap.get(item.trackingNumber as string);

        if (!orderDocument) {
          return null;
        }

        return this.createUpdateOperation(item, orderDocument, type, user, newDate);
      })
      .filter((update): update is NonNullable<typeof update> => update !== null);

    const result: any = {};

    for (let i = 0; i < updateOperations.length; i += batchSize) {
      const batch = updateOperations.slice(i, i + batchSize);

      if (batch.length > 0) {
        // eslint-disable-next-line no-await-in-loop
        await this.processBatch(batch, toUpdate, result);
      }
    }

    return result;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async importOrderShipOuts(importOrderTrackingsDto: ImportOrderTrackingsDto, user: UserDocument): Promise<Buffer> {
    const { fileContent } = importOrderTrackingsDto;

    const rows: ExcelImportOrderShipOuts[] = this.formatShipOutsDataCSV(fileContent);

    const type = rows[0].type;

    // if (importOrderTrackingsDto.type !== rows[0].type) {
    //   throw new BadRequestException('Invalid type');
    // }

    const chinaProviders = await this.providerRepository.findAll({
      $or: [
        {
          country: 'China',
        },
        {
          code: {
            $in: [ProviderCode.ONOS, ProviderCode.DangQuang, ProviderCode.PunchNeedle],
          },
        },
      ],
    });
    const chinaProviderIds = chinaProviders.map((provider) => provider._id);

    try {
      const existingOrders = await this.orderRepository.findAll(
        {
          providerId: {
            $in: chinaProviderIds,
          },
          'tracking.trackingNumber': { $in: rows.map((item) => item.trackingNumber) },
          status: {
            $in: [
              OrderStatus.Processing,
              OrderStatus.InProduction,
              OrderStatus.ShipOut,
              OrderStatus.ShipmentReceived,
              OrderStatus.Manifest,
              OrderStatus.USArrival,
            ],
          },
        },
        {
          select: [
            '_id',
            'tracking',
            'shipOutDate',
            'shipmentReceivedDate',
            'manifestDate',
            'usArrivalDate',
            'carrierReceiveDate',
            'status',
          ],
        },
      );

      for (const order of existingOrders) {
        // @ts-expect-error trackingNumber
        order.trackingNumber = order.tracking!.trackingNumber;

        delete order.tracking;
      }

      // @ts-expect-error trackingNumber
      const existingOrdersMap = new Map(existingOrders.map((order) => [order.trackingNumber, order]));

      const seenTrackingNumbers = new Set<string>();

      const validOrders: ExcelImportOrderShipOuts[] = [];

      for (const item of rows) {
        const order = existingOrdersMap.get(item.trackingNumber as string);

        if (seenTrackingNumbers.has(item.trackingNumber as string)) {
          item.result = 'Duplicated tracking number';
        } else if (order) {
          switch (type) {
            case BulkImportUpdateOrderType.ShipOut: {
              if (order.status === OrderStatus.ShipmentReceived || order.status === OrderStatus.InProduction) {
                if (order.status === OrderStatus.ShipmentReceived) {
                  // eslint-disable-next-line unicorn/prefer-ternary
                  if (item.date.getTime() > order.shipmentReceivedDate!.getTime()) {
                    item.result = `Ship out date must be before shipment received date`;
                  } else {
                    // !important
                    item.result = 'Skipped';
                  }

                  break;
                }

                // OrderStatus.InProduction
                validOrders.push(item);
                seenTrackingNumbers.add(item.trackingNumber as string);
              } else {
                item.result = `Order is not able to ship out (current status is ${order.status})`;
              }

              break;
            }

            case BulkImportUpdateOrderType.UpdateShipOutDate: {
              if (order.status === OrderStatus.ShipmentReceived || order.status === OrderStatus.ShipOut) {
                if (order.status === OrderStatus.ShipmentReceived) {
                  // eslint-disable-next-line unicorn/prefer-ternary
                  if (item.date.getTime() > order.shipmentReceivedDate!.getTime()) {
                    item.result = `Ship out date must be before shipment received date`;
                  } else {
                    // !important
                    item.result = 'Skipped';
                  }

                  break;
                }

                // OrderStatus.InProduction
                validOrders.push(item);
                seenTrackingNumbers.add(item.trackingNumber as string);
              } else {
                item.result = `Order is not able to update ship out date (current status is ${order.status})`;
              }

              break;
            }

            case BulkImportUpdateOrderType.ShipmentReceived: {
              if (
                // order.status === OrderStatus.Processing ||
                order.status === OrderStatus.InProduction ||
                order.status === OrderStatus.ShipOut
              ) {
                if (order.status === OrderStatus.ShipOut) {
                  if (!order.shipOutDate) {
                    item.result = 'Ship out date is missing';

                    break;
                  }

                  if (item.date.getTime() < order.shipOutDate.getTime()) {
                    item.result = `Ship out date must be before shipment received date`;

                    break;
                  }

                  // OrderStatus.InProduction
                  validOrders.push(item);
                  seenTrackingNumbers.add(item.trackingNumber as string);
                }
              } else {
                item.result = `Order is not able to shipment received (current status is ${order.status})`;
              }

              break;
            }

            case BulkImportUpdateOrderType.Manifest: {
              if (order.status === OrderStatus.ShipmentReceived || order.status === OrderStatus.ShipOut) {
                if (order.shipmentReceivedDate) {
                  order.shipmentReceivedDate.setHours(0, 0, 0, 0);
                }

                // if (!order.shipmentReceivedDate) {
                //   item.result = 'Shipment received date is missing';

                //   break;
                // }

                if (order.shipmentReceivedDate && item.date.getTime() < order.shipmentReceivedDate.getTime()) {
                  item.result = `Manifest date must be after shipment received date`;

                  break;
                }

                if (!item.boxSku) {
                  item.result = 'Box SKU is required for manifest';

                  break;
                }

                // order.status === OrderStatus.ShipOut ||
                validOrders.push(item);
                seenTrackingNumbers.add(item.trackingNumber as string);
              } else {
                item.result = `Order is not able to manifest (current status is ${order.status})`;
              }

              break;
            }

            case BulkImportUpdateOrderType.USArrival: {
              if (order.status === OrderStatus.Manifest) {
                console.log('🚀 ~ OrderService ~ importOrderShipOuts ~ order.manifestDate:', order);

                if (!order.manifestDate) {
                  item.result = 'Manifest date is missing';

                  break;
                }

                if (item.date.getTime() < order.manifestDate.getTime()) {
                  item.result = `US arrival date must be after manifest date`;

                  break;
                }

                validOrders.push(item);
                seenTrackingNumbers.add(item.trackingNumber as string);
              } else {
                item.result = `Order is not able to USArrival (current status is ${order.status})`;
              }

              break;
            }

            case BulkImportUpdateOrderType.CarrierReceived: {
              if (order.status === OrderStatus.USArrival) {
                if (!order.usArrivalDate) {
                  item.result = 'US arrival date is missing';

                  break;
                }

                if (item.date.getTime() < order.usArrivalDate.getTime()) {
                  item.result = `Carrier received date must be after us arrival date`;

                  break;
                }

                validOrders.push(item);
                seenTrackingNumbers.add(item.trackingNumber as string);
              } else {
                item.result = `Order is not able to CarrierReceived (current status is ${order.status})`;
              }

              break;
            }
            // No default
          }
        } else {
          item.result = 'Order not found';
        }
      }

      const newDate = new Date();

      console.log('🚀 ~ OrderService ~ importOrderShipOuts ~ validOrders:', validOrders);

      await this.updateBulkOrdersShipOutByTrackingNumber(validOrders, existingOrdersMap, type, user, newDate);
    } catch (error) {
      console.log('🚀 ~ OrderService ~ importOrderTrackings ~ error:', error);
    }

    const renamedOrders = rows.map((item) =>
      this.renameRow<typeof REVERSED_BULK_SHIP_OUT_ORDERS_HEADERS>(item, BULK_SHIP_OUT_ORDERS_HEADERS),
    );

    const csvString = csvFormat(renamedOrders);

    return Buffer.from(csvString, 'utf8');
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async getOrderDetail(id: string, user: UserDocument) {
    const orderFields = [
      'externalId',
      'providerOrderId',
      'lineItemIds',
      'lineItems',
      'labelFileId',
      'labelFile',
      'code',
      'priority',
      'providerId',
      'shippingAddress',
      'shippingMethod',
      'shippingStatus',
      'shippingType',
      'labelService',
      'labelFee',
      'shippingFee',
      'extraItemFee',
      'status',
      'tracking',
      'type',
      'sellerNote',
      'systemNote',
      'logs',
      'total',
      'subTotal',
      'createdAt',
      'updatedAt',
      'userId',
    ] satisfies Array<keyof OrderDocument>;

    type BaseOrder = Pick<OrderDocument, (typeof orderFields)[number]>;

    const lineItemFields = [
      'productTitle',
      'variantLabel',
      'variantCode',
      'barcode',
      'total',
      'basePrice',
      'subTotal',
      'shippingFee',
      'extraItemFee',
      'expeditedFee',
      'sellerNote',
      'quantity',
      'frontArtworkId',
      'backArtworkId',
      'leftArtworkId',
      'rightArtworkId',
      'collarArtworkId',
      'mockupIds',
      'frontArtwork',
      'backArtwork',
      'leftArtwork',
      'rightArtwork',
      'mockups',
      'variantId',
      'providerOptionalSku',
      'productId',
      'product',
      'providerCode',
    ] satisfies Array<keyof LineItemDocument>;

    type MyLineItem = Pick<LineItemDocument, (typeof lineItemFields)[number]>;

    type MyOrder = BaseOrder & { lineItems: MyLineItem[] };

    const filterQuery: FilterQuery<OrderEntity> = {
      _id: id,
      // Partner API test orders never resolvable via web detail
      partnerEnv: { $ne: 'test' },
    };

    if (
      ![
        RoleType.Admin,
        RoleType.SuperAdmin,
        RoleType.Manager,
        RoleType.Support,
        RoleType.Logistics,
        RoleType.Accountant,
        RoleType.Fulfillment,
        // ProductManager không bị khoá về userId riêng — phạm vi của họ chặn theo sản phẩm ngay dưới.
        RoleType.ProductManager,
      ].includes(user.role!.name)
    ) {
      if (user.role?.name === RoleType.SellerManager || user.role?.name === RoleType.Seller) {
        const sellers = await this.userRepository.findAll(
          {
            departmentId: user.departmentId,
          },
          {
            select: ['_id'],
          },
        );
        const userIds = sellers.map((seller) => seller._id);

        filterQuery.userId = { $in: userIds };
      } else {
        filterQuery.userId = user._id;
      }
    }

    const mainPipeline: PipelineStage[] = [
      {
        $match: filterQuery,
      },
      {
        $project: {
          externalId: 1,
          providerOrderId: 1,
          lineItemIds: 1,
          lineItems: 1,
          labelFileId: 1,
          labelFile: 1,
          code: 1,
          priority: 1,
          providerId: 1,
          shippingAddress: 1,
          shippingMethod: 1,
          shippingStatus: 1,
          shippingType: 1,
          labelService: 1,
          labelFee: 1,
          shippingFee: 1,
          extraItemFee: 1,
          baseCost: 1,
          status: 1,
          tracking: 1,
          type: 1,
          sellerNote: 1,
          systemNote: 1,
          logs: 1,
          total: 1,
          subTotal: 1,
          createdAt: 1,
          updatedAt: 1,
          userId: 1,
        },
      },
      {
        $lookup: {
          from: 'lineItems',
          let: { lineItemIds: '$lineItemIds' },
          as: 'lineItems',
          pipeline: [
            { $match: { $expr: { $in: ['$_id', '$$lineItemIds'] } } },
            {
              $addFields: {
                lineItemIndex: { $indexOfArray: ['$$lineItemIds', '$_id'] },
              },
            },
            {
              $sort: {
                lineItemIndex: 1,
              },
            },
            {
              $project: {
                productTitle: 1,
                variantLabel: 1,
                variantCode: 1,
                barcode: 1,
                total: 1,
                basePrice: 1,
                subTotal: 1,
                quantity: 1,
                extraItemFee: 1,
                expeditedFee: 1,
                sellerNote: 1,
                frontArtworkId: 1,
                backArtworkId: 1,
                leftArtworkId: 1,
                rightArtworkId: 1,
                collarArtworkId: 1,
                mockupIds: 1,
                printReadyImageIds: 1,
                frontArtwork: 1,
                backArtwork: 1,
                mockups: 1,
                variantId: 1,
                providerOptionalSku: 1,
                productId: 1,
                product: 1,
                providerCode: 1,
              },
            },
            {
              $lookup: {
                from: 'products',
                localField: 'productId',
                foreignField: '_id',
                as: 'product',
                pipeline: [
                  {
                    $project: {
                      imageIds: [{ $arrayElemAt: ['$imageIds', 0] }],
                      // labelFee: 1,
                      optionNames: 1,
                    },
                  },
                  {
                    $lookup: {
                      from: 'images',
                      localField: 'imageIds',
                      foreignField: '_id',
                      as: 'images',
                      pipeline: [
                        {
                          $project: {
                            previewUrl: 1,
                            thumbUrl: 1,
                          },
                        },
                      ],
                    },
                  },
                  {
                    $project: {
                      imageIds: 0,
                    },
                  },
                ],
              },
            },
            {
              $unwind: '$product',
            },
            {
              $lookup: {
                from: 'images',
                localField: 'frontArtworkId',
                foreignField: '_id',
                as: 'frontArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                      isTiktok: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$frontArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'backArtworkId',
                foreignField: '_id',
                as: 'backArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                      isTiktok: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$backArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'leftArtworkId',
                foreignField: '_id',
                as: 'leftArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                      isTiktok: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$leftArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'rightArtworkId',
                foreignField: '_id',
                as: 'rightArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                      isTiktok: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$rightArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'collarArtworkId',
                foreignField: '_id',
                as: 'collarArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                      isTiktok: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$collarArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: 'images',
                let: { mockupIds: '$mockupIds' },
                as: 'mockups',
                pipeline: [
                  {
                    $match: { $expr: { $in: ['$_id', '$$mockupIds'] } },
                  },
                  {
                    $addFields: {
                      mockupIndex: { $indexOfArray: ['$$mockupIds', '$_id'] },
                    },
                  },
                  {
                    $sort: {
                      mockupIndex: 1,
                    },
                  },
                  {
                    $project: {
                      url: 1,
                      previewUrl: 1,
                      thumbUrl: 1,
                      isGoogleDrive: 1,
                      isTiktok: 1,
                    },
                  },
                ],
              },
            },
            {
              $lookup: {
                from: 'providers',
                localField: 'providerCode',
                foreignField: 'code',
                as: 'provider',
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$provider',
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
        },
        // lineItems end
      },
      {
        $lookup: {
          from: 'files',
          localField: 'labelFileId',
          foreignField: '_id',
          as: 'labelFile',
          pipeline: [
            {
              $project: {
                url: 1,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: '$labelFile',
          preserveNullAndEmptyArrays: true,
        },
      },
    ];

    const orderQuery = await this.orderModel.aggregate(mainPipeline);

    const order = orderQuery[0] as unknown as MyOrder | null;

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // Chặn truy cập trực tiếp qua ID nếu đơn không chứa sản phẩm nào trong phạm vi được giao
    // (Admin/ProductManager có set managedProductIds) — cùng tiêu chí với applyAdminScope ở danh sách.
    const scope = getAdminScope(user);

    if (scope?.productIds && !order.lineItems.some((li) => scope.productIds!.includes(String(li.productId)))) {
      throw new ForbiddenException('Bạn không có quyền xem đơn hàng này');
    }

    for (const lineItem of order.lineItems) {
      if (lineItem.frontArtwork) {
        // console.log('lineItem.frontArtwork', lineItem.frontArtwork);
        parseUrls(lineItem.frontArtwork);
      }

      if (lineItem.backArtwork) {
        parseUrls(lineItem.backArtwork);
      }

      if (lineItem.leftArtwork) {
        parseUrls(lineItem.leftArtwork);
      }

      if (lineItem.rightArtwork) {
        parseUrls(lineItem.rightArtwork);
      }

      if (lineItem.mockups) {
        for (const mockup of lineItem.mockups) {
          parseUrls(mockup);
        }
      }

      lineItem.product!.images = lineItem.product?.images?.slice(0, 1);

      if (lineItem.product?.images) {
        for (const image of lineItem.product.images) {
          parseUrls(image);
        }
      }
    }

    if (order.labelFile) {
      parseUrls(order.labelFile);
    }

    // Log hidden (chi tiết design PushDesign/ResizeDesign/Review, refund, provider, note nội bộ):
    // chỉ SuperAdmin thấy; mọi role khác bị ẩn hẳn khỏi history
    if (!isSuperAdmin(user)) {
      order.logs = order.logs.filter((log) => !log.hidden);
    }

    return order;
  }

  // ===== Soát đơn (proofing) — Admin only =====

  // Payload soát cho 1 đơn: mỗi line item kèm designs (front/back/left/right/collar) + mockups,
  // mỗi ảnh resolve url + dung lượng (fileSize) + kích thước/DPI.
  async getOrderReview(id: string, user: UserDocument): Promise<OrderReviewView> {
    const imageProject = {
      url: 1,
      previewUrl: 1,
      thumbUrl: 1,
      isGoogleDrive: 1,
      isTiktok: 1,
      fileSize: 1,
      width: 1,
      height: 1,
      dpi: 1,
      mimetype: 1,
      isPrintReady: 1,
      sourceImageId: 1,
    };

    const artworkStages = (field: string, as: string): PipelineStage.Lookup[] | any[] => [
      {
        $lookup: {
          from: 'images',
          localField: field,
          foreignField: '_id',
          as,
          pipeline: [{ $project: imageProject }],
        },
      },
      { $unwind: { path: `$${as}`, preserveNullAndEmptyArrays: true } },
    ];

    const pipeline: PipelineStage[] = [
      { $match: { _id: id, partnerEnv: { $ne: 'test' } } },
      {
        $project: {
          code: 1,
          externalId: 1,
          status: 1,
          reviewStatus: 1,
          sellerNote: 1,
          personalization: 1,
          lineItemIds: 1,
          designPushStatus: 1,
          designPushAccount: 1,
          designPushError: 1,
          designPushProgress: 1,
        },
      },
      {
        $lookup: {
          from: 'lineItems',
          let: { lineItemIds: '$lineItemIds' },
          as: 'lineItems',
          pipeline: [
            { $match: { $expr: { $in: ['$_id', '$$lineItemIds'] } } },
            { $addFields: { lineItemIndex: { $indexOfArray: ['$$lineItemIds', '$_id'] } } },
            { $sort: { lineItemIndex: 1 } },
            {
              $project: {
                quantity: 1,
                productTitle: 1,
                variantLabel: 1,
                variantSku: 1,
                printSide: 1,
                printType: 1,
                reviewStatus: 1,
                reviewNote: 1,
                lineItemIndex: 1,
                frontArtworkId: 1,
                backArtworkId: 1,
                leftArtworkId: 1,
                rightArtworkId: 1,
                collarArtworkId: 1,
                mockupIds: 1,
                printReadyImageIds: 1,
              },
            },
            ...artworkStages('frontArtworkId', 'frontArtwork'),
            ...artworkStages('backArtworkId', 'backArtwork'),
            ...artworkStages('leftArtworkId', 'leftArtwork'),
            ...artworkStages('rightArtworkId', 'rightArtwork'),
            ...artworkStages('collarArtworkId', 'collarArtwork'),
            {
              $lookup: {
                from: 'images',
                let: { mockupIds: '$mockupIds' },
                as: 'mockups',
                pipeline: [
                  { $match: { $expr: { $in: ['$_id', '$$mockupIds'] } } },
                  { $addFields: { mockupIndex: { $indexOfArray: ['$$mockupIds', '$_id'] } } },
                  { $sort: { mockupIndex: 1 } },
                  { $project: imageProject },
                ],
              },
            },
          ],
        },
      },
    ];

    const [order] = (await this.orderModel.aggregate(pipeline)) as any[];

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // Bản in print-ready (storage local) của mọi item — fetch 1 lượt, đính vào design tương ứng để FE hiện cờ.
    const printReadyIds = (order.lineItems ?? []).flatMap((li: any) =>
      Object.values((li.printReadyImageIds ?? {}) as Record<string, string>),
    );
    const printReadyDocs = printReadyIds.length
      ? await this.imageRepository.findAll({ _id: { $in: printReadyIds } })
      : [];
    const printReadyMap = new Map(printReadyDocs.map((d) => [d._id, d]));

    // Cờ "đã đẩy hệ thống ngoài" tính THEO TỪNG FILE: pushed = bản in này có remotePushedAt/remoteUrl — 2 field
    // CHỈ được set khi push file đó Success (kể cả đẩy lẻ qua "Thay thế + Đẩy"). File push lỗi/chưa đẩy không có
    // field này -> vẫn "đã có bản in" (sky). Thay thế lại bản in -> doc mới chưa có remote fields -> quay về sky.
    // pushing = record orbitUploads của link gốc đang 'Uploading' -> banner "Đang đẩy" (amber) đè lên sky/emerald.
    const artworkSrc = (d: any) => (d ? String(d.url ?? '') || String(d._id) : '');
    const allArtworkDocs = (order.lineItems ?? []).flatMap((li: any) =>
      [li.frontArtwork, li.backArtwork, li.leftArtwork, li.rightArtwork, li.collarArtwork, ...(li.mockups ?? [])].filter(
        Boolean,
      ),
    );
    const allSourceUrls = [...new Set(allArtworkDocs.map(artworkSrc).filter(Boolean))];
    // Lấy CẢ Success: trạng thái đẩy tính theo LINK GỐC nên xuyên đơn — đơn khác trùng design đã/đang đẩy thì
    // đơn này cũng thấy (dedupe sẽ dùng lại, không cần resize/đẩy lại). CHỈ record của tài khoản orbit active —
    // file đã đẩy bằng tài khoản khác coi như CHƯA đẩy trên tài khoản này (record là nguồn sự thật duy nhất;
    // remote fields lưu trên ImageEntity chỉ là cache hiển thị, không dùng để tính pushed nữa vì không gắn tài khoản).
    const activeOrbitAccount = await this.orbitService.resolveActiveAccountKey();
    const pushRecords = allSourceUrls.length
      ? await this.orbitUploadRepository.findAll({
          sourceUrl: { $in: allSourceUrls },
          ...OrderService.orbitAccountFilter(activeOrbitAccount),
        })
      : [];
    const recordBySource = new Map(pushRecords.map((r) => [r.sourceUrl, r]));
    // Nhận sourceUrl (chụp TRƯỚC khi toReviewImage gọi parseUrls mutate doc.url — link Drive/CDN bị viết lại
    // sẽ tra trượt record) thay vì nhận artworkDoc.
    const toPrintReadyForView = (doc: any, sourceUrl: string) => {
      const info = this.toPrintReadyInfo(doc);
      const rec = recordBySource.get(sourceUrl);
      const recSuccess = rec?.status === 'Success';

      return {
        ...info,
        pushed: recSuccess,
        pushing: rec?.status === 'Uploading',
        pushFailed: rec?.status === 'Failed',
        // Tên/link THẬT trên hệ thống ngoài = theo record của tài khoản active (đơn khác đẩy trước thì file
        // mang tên đơn đó). Chưa Success trên tài khoản này -> không trả remote url (cache trên ImageEntity
        // có thể là của tài khoản khác).
        remoteName: (recSuccess && rec.remoteName) || info.remoteName,
        remoteUrl: recSuccess ? rec.remoteUrl || info.remoteUrl : undefined,
        remoteThumbnailUrl: recSuccess ? rec.thumbnailUrl || info.remoteThumbnailUrl : undefined,
      };
    };

    // Chưa có bản in local nhưng link gốc đã/đang được đẩy (thường do đơn khác trùng design) -> vẫn trả object
    // "printReady" tối giản để FE hiện banner Đang đẩy/Đã đẩy hệ thống ngoài. Failed thì bỏ qua (soát bình thường).
    const crossOrderPush = (sourceUrl: string) => {
      const rec = recordBySource.get(sourceUrl);

      if (!rec || (rec.status !== 'Uploading' && rec.status !== 'Success')) {
        return null;
      }

      return {
        _id: String(rec._id),
        remoteName: rec.remoteName ?? '',
        pushed: rec.status === 'Success',
        pushing: rec.status === 'Uploading',
        pushFailed: false,
        remoteUrl: rec.remoteUrl,
        remoteThumbnailUrl: rec.thumbnailUrl,
      };
    };

    // Tổng hợp live cấp đơn: đếm theo FILE thuộc diện đẩy (mọi mặt design + mockup ĐẦU mỗi item — khớp
    // buildOrbitPushSpecs), dedupe ảnh trùng giữa các item. Tính TRƯỚC vòng lặp bên dưới vì toReviewImage mutate url.
    const pushSummary = { total: 0, pushed: 0, uploading: 0, failed: 0 };

    {
      const seenIds = new Set<string>();
      const pushableDocs = (order.lineItems ?? []).flatMap((li: any) => [
        li.frontArtwork,
        li.backArtwork,
        li.leftArtwork,
        li.rightArtwork,
        li.collarArtwork,
        li.mockups?.[0],
      ]);

      for (const doc of pushableDocs) {
        if (!doc || seenIds.has(String(doc._id))) {
          continue;
        }

        seenIds.add(String(doc._id));
        pushSummary.total += 1;

        switch (recordBySource.get(artworkSrc(doc))?.status) {
          case 'Success': {
            pushSummary.pushed += 1;
            break;
          }

          case 'Uploading': {
            pushSummary.uploading += 1;
            break;
          }

          case 'Failed': {
            pushSummary.failed += 1;
            break;
          }

          default:
        }
      }
    }

    const lineItems = [];

    for (const li of order.lineItems ?? []) {
      const designSpecs: Array<[any, string]> = [
        [li.frontArtwork, 'Front'],
        [li.backArtwork, 'Back'],
        [li.leftArtwork, 'Left'],
        [li.rightArtwork, 'Right'],
        [li.collarArtwork, 'Collar'],
      ];

      const designs = [];
      for (const [doc, label] of designSpecs) {
        if (doc) {
          const src = artworkSrc(doc); // chụp trước — toReviewImage mutate doc.url
          // eslint-disable-next-line no-await-in-loop
          const base = await this.toReviewImage(doc, label);
          const printReadyDoc = printReadyMap.get(li.printReadyImageIds?.[label] ?? '');
          const designPush = printReadyDoc ? toPrintReadyForView(printReadyDoc, src) : crossOrderPush(src);
          designs.push(designPush ? { ...base, printReady: designPush } : base);
        }
      }

      const mockups = [];
      for (const [mockupIdx, m] of (li.mockups ?? []).entries()) {
        const src = artworkSrc(m);
        // eslint-disable-next-line no-await-in-loop
        const base = await this.toReviewImage(m, 'Mockup');
        const printReadyDoc = printReadyMap.get(li.printReadyImageIds?.[`Mockup${mockupIdx}`] ?? '');
        const mockupPush = printReadyDoc ? toPrintReadyForView(printReadyDoc, src) : crossOrderPush(src);
        mockups.push(mockupPush ? { ...base, printReady: mockupPush } : base);
      }

      lineItems.push({
        _id: li._id,
        index: li.lineItemIndex,
        quantity: li.quantity,
        productTitle: li.productTitle,
        variantLabel: li.variantLabel,
        variantSku: li.variantSku,
        printSide: li.printSide,
        printType: li.printType,
        reviewStatus: li.reviewStatus,
        reviewNote: li.reviewNote,
        designs,
        mockups,
      });
    }

    // Trạng thái đẩy cấp đơn của tài khoản orbit KHÁC -> ẩn (coi như chưa đẩy trên tài khoản active).
    const pushedThisAccount = (order.designPushAccount ?? ORBIT_DEFAULT_ACCOUNT) === activeOrbitAccount;

    return {
      _id: order._id,
      code: order.code,
      externalId: order.externalId,
      status: order.status,
      reviewStatus: order.reviewStatus,
      sellerNote: order.sellerNote,
      personalization: order.personalization,
      designPushStatus: pushedThisAccount ? order.designPushStatus : undefined,
      designPushError: pushedThisAccount ? order.designPushError : undefined,
      designPushProgress: pushedThisAccount ? order.designPushProgress : undefined,
      pushSummary,
      lineItems,
    };
  }

  private async toReviewImage(doc: any, label: string) {
    const rawUrl = String(doc.url ?? '');
    const isGoogleDrive = !!doc.isGoogleDrive;
    const driveId = isGoogleDrive
      ? rawUrl.length === 33
        ? rawUrl
        : UploadService.getGDriveFileId(rawUrl)
      : undefined;

    parseUrls(doc); // mutate url/previewUrl/thumbUrl về dạng resolve được

    const fileSize = await this.resolveReviewImageSize(doc, driveId, isGoogleDrive);

    // Link mở tab mới. Drive -> trang /view. Ảnh print-ready -> bản original full-res (để tải đúng file 300 DPI, không phải preview).
    const openUrl = driveId
      ? `https://drive.google.com/file/d/${driveId}/view`
      : doc.isPrintReady
        ? doc.url
        : doc.previewUrl || doc.url;

    // Ảnh gốc full-res để HIỂN THỊ trong <img>. Drive -> CDN /original (servable), khác link download.
    const originalUrl = driveId
      ? `${this.configService.GDriveCDNUrl}/original/${driveId}`
      : doc.url;

    return {
      _id: doc._id,
      label,
      url: doc.url,
      previewUrl: doc.previewUrl,
      thumbUrl: doc.thumbUrl,
      originalUrl,
      openUrl,
      fileSize,
      width: doc.width,
      height: doc.height,
      dpi: doc.dpi,
      isGoogleDrive,
      isPrintReady: !!doc.isPrintReady,
      sourceImageId: doc.sourceImageId,
    };
  }

  // Ưu tiên fileSize đã lưu; nếu thiếu và là Google Drive thì gọi metadata CDN lấy size (cache ngược lại).
  private async resolveReviewImageSize(
    doc: any,
    driveId: string | undefined,
    isGoogleDrive: boolean,
  ): Promise<number | null> {
    if (doc.fileSize && doc.fileSize > 0) {
      return doc.fileSize;
    }

    if (!isGoogleDrive || !driveId) {
      return null;
    }

    try {
      const { data } = await axios.get(`${this.configService.GDriveCDNUrl}/metadata/${driveId}`, {
        timeout: 8000,
      });
      const size = Number(data?.size ?? 0);

      if (size > 0) {
        if (doc._id) {
          this.imageRepository.updateMany({ _id: doc._id }, { fileSize: size }).catch(() => undefined);
        }

        return size;
      }

      return null;
    } catch {
      return null;
    }
  }

  // Tổng hợp reviewStatus của các item -> reviewStatus của đơn (ưu tiên ManualFix > WaitingDesign > Approved).
  private aggregateReviewStatus(statuses: Array<OrderReviewStatus | undefined>): OrderReviewStatus {
    const list = statuses.map((s) => s ?? OrderReviewStatus.Pending);

    if (list.some((s) => s === OrderReviewStatus.ManualFix)) {
      return OrderReviewStatus.ManualFix;
    }

    if (list.some((s) => s === OrderReviewStatus.WaitingDesign)) {
      return OrderReviewStatus.WaitingDesign;
    }

    if (list.length > 0 && list.every((s) => s === OrderReviewStatus.Approved)) {
      return OrderReviewStatus.Approved;
    }

    if (list.some((s) => s !== OrderReviewStatus.Pending)) {
      return OrderReviewStatus.Partial;
    }

    return OrderReviewStatus.Pending;
  }

  // Soát 1 line item + tính lại reviewStatus của đơn. Nếu đơn full Approved & đang Processing -> tự đẩy in.
  async reviewLineItem(orderId: string, lineItemId: string, dto: ReviewLineItemDto, user: UserDocument) {
    const order = await this.orderRepository.findOneById(orderId);

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const lineItem = await this.lineItemRepository.findOne({ _id: lineItemId, orderId });

    if (!lineItem) {
      throw new NotFoundException('Line item not found');
    }

    await this.lineItemRepository.updateMany(
      { _id: lineItemId },
      {
        $set: {
          reviewStatus: dto.reviewStatus,
          reviewedById: user._id,
          reviewedAt: new Date(),
          reviewNote: dto.note ?? '',
        },
      },
    );

    const items = await this.lineItemRepository.findAll(
      { _id: { $in: order.lineItemIds } },
      { select: ['_id', 'reviewStatus'] },
    );
    const statuses = items.map((i) => (i._id === lineItemId ? dto.reviewStatus : i.reviewStatus));
    const orderReviewStatus = this.aggregateReviewStatus(statuses);

    await this.orderRepository.updateMany(
      { _id: orderId },
      {
        $set: { reviewStatus: orderReviewStatus, reviewedAt: new Date() },
        $push: {
          logs: {
            status: order.status,
            date: new Date(),
            updatedById: user._id,
            message: `Review item ${lineItem.barcode}: ${dto.reviewStatus}${dto.note ? ` - ${dto.note}` : ''}`,
            actionType: 'Review',
            hidden: true,
          },
        },
      },
    );

    let finalized = false;
    let finalizeError: string | undefined;
    let designPushQueued = false;
    const isFullyApproved = orderReviewStatus === OrderReviewStatus.Approved;

    // Soát + đẩy design cho phép ở MỌI order.status (chỉ cần full Approved) — admin/superadmin chủ động soát đơn
    // bất kỳ trạng thái nào (kể cả Pending, Canceled...), hệ thống không tự chặn theo status đơn nữa.
    if (isFullyApproved) {
      const result = await this.finalizeApprovedOrder(order, user);
      finalized = result.finalized;
      finalizeError = result.error;
      designPushQueued = result.designPushQueued;
    }

    return { orderReviewStatus, isFullyApproved, finalized, finalizeError, designPushQueued };
  }

  // "Đi đơn" (full Approved): đẩy design + mockup lên hệ thống fulfillment ngoài (orbit) — chạy NỀN vì upload rất chậm
  // (~5 phút cho 443KB). KHÔNG còn tự đẩy provider cũ (sendToProvider); bước lên đơn bên orbit sẽ bổ sung sau.
  // Theo dõi tiến trình: order.designPushStatus (Uploading/Done/Error) + designPushError + OrderLog 'PushDesign'.
  private async finalizeApprovedOrder(
    order: OrderDocument,
    user: UserDocument,
  ): Promise<{ finalized: boolean; error?: string; designPushQueued: boolean }> {
    await this.orderRepository.updateMany(
      { _id: order._id },
      {
        $set: {
          designPushStatus: 'Uploading',
          designPushAccount: await this.orbitService.resolveActiveAccountKey(),
          designPushError: '',
          designPushProgress: '',
        },
      },
    );

    void this.pushOrderDesignsToOrbit(order._id, user).catch(() => undefined);

    return { finalized: false, designPushQueued: true };
  }

  // Link tải bytes ảnh gốc khách: Drive -> tải trực tiếp Google (fallback proxy GDriveCDNUrl); còn lại -> CDN.
  private resolveArtworkSource(imageDoc: { url?: string; isGoogleDrive?: boolean }): {
    primary: string;
    fallback?: string;
  } {
    const rawUrl = String(imageDoc.url ?? '');
    const driveId = imageDoc.isGoogleDrive
      ? rawUrl.length === 33
        ? rawUrl
        : UploadService.getGDriveFileId(rawUrl)
      : undefined;

    if (driveId) {
      return {
        primary: `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=t`,
        fallback: `${this.configService.GDriveCDNUrl}/original/${driveId}`,
      };
    }

    const resolved: { url: string } = { url: rawUrl };
    parseUrls(resolved as never);

    return { primary: resolved.url };
  }

  private async downloadArtworkBytes(imageDoc: { url?: string; isGoogleDrive?: boolean }): Promise<Buffer> {
    const { primary, fallback } = this.resolveArtworkSource(imageDoc);
    const options = {
      responseType: 'arraybuffer' as const,
      timeout: 120_000,
      maxContentLength: 200 * 1024 * 1024,
    };

    try {
      const { data } = await axios.get(primary, options);

      return Buffer.from(data as ArrayBuffer);
    } catch (error) {
      if (!fallback) {
        throw error;
      }

      const { data } = await axios.get(fallback, options);

      return Buffer.from(data as ArrayBuffer);
    }
  }

  // Đẩy 1 ảnh lên orbit, có dedupe THEO TÀI KHOẢN: cùng (account, sourceUrl) đã up trước đó -> dùng lại tên/url cũ,
  // KHÔNG up lại; tài khoản khác chưa có thì up bình thường. File upload: bản in print-ready local nếu có,
  // không thì tải bytes file gốc khách.
  // Các lượt đẩy đang chạy theo key `account|sourceUrl` — luồng khác đẩy trùng thì chờ promise này thay vì upload lại.
  private readonly orbitPushInFlight = new Map<string, Promise<{ reused: boolean; remoteName: string }>>();

  // AbortController của từng lượt đẩy đang chạy (theo `account|sourceUrl`) — nút "Hủy đẩy" abort request giữa chừng.
  private readonly orbitPushAborts = new Map<string, AbortController>();

  private static orbitPushKey(account: string, sourceUrl: string): string {
    return `${account}|${sourceUrl}`;
  }

  private async pushOneImageToOrbit(params: {
    account: string; // tài khoản orbit đích — caller resolve tài khoản active 1 LẦN cho cả lượt đẩy rồi truyền vào
    artworkId: string;
    kind: 'design' | 'mockup';
    remoteName: string;
    printReadyId?: string;
    user: UserDocument;
    proxyOffset?: number; // worker song song truyền index -> mỗi luồng đi 1 proxy khác nhau
    force?: boolean; // true = bỏ qua dedupe, đẩy lại kể cả file đã Success (upload + saveUpload lại từ đầu)
  }): Promise<{ reused: boolean; remoteName: string }> {
    const { account, artworkId, kind, remoteName, printReadyId, user, proxyOffset, force } = params;

    const imageDoc = await this.imageRepository.findOneById(artworkId);

    if (!imageDoc) {
      throw new Error('không tìm thấy ảnh gốc');
    }

    const sourceUrl = String(imageDoc.url ?? '') || artworkId;
    const printReadyImage = printReadyId ? await this.imageRepository.findOneById(printReadyId) : null;
    // Dedupe CHỈ tính bản đã up thành công TRÊN CÙNG TÀI KHOẢN — record Failed (lưu để xem lỗi) không chặn việc up lại.
    const existing = force
      ? null
      : await this.orbitUploadRepository.findOne({
          sourceUrl,
          status: 'Success',
          ...OrderService.orbitAccountFilter(account),
        });

    if (existing) {
      if (printReadyImage) {
        await this.imageRepository.updateMany(
          { _id: printReadyImage._id },
          {
            remoteName: existing.remoteName,
            remoteUrl: existing.remoteUrl,
            remoteThumbnailUrl: existing.thumbnailUrl ?? '',
            remotePushedAt: new Date(),
          },
        );
      }

      return { reused: true, remoteName: existing.remoteName };
    }

    // Chống 2 luồng song song cùng đẩy 1 link gốc (2 item trùng design trong đơn chạy qua worker pool, hoặc 2 đơn
    // đẩy cùng lúc): luồng sau CHỜ luồng đang đẩy xong rồi dùng lại kết quả — không upload trùng (orbit
    // duplicateCheck=true sẽ từ chối bản trùng, làm record theo sourceUrl bị ghi đè thành Failed).
    const pushKey = OrderService.orbitPushKey(account, sourceUrl);
    const pending = force ? null : this.orbitPushInFlight.get(pushKey);

    if (pending) {
      const done = await pending;
      const record = await this.orbitUploadRepository.findOne({
        sourceUrl,
        status: 'Success',
        ...OrderService.orbitAccountFilter(account),
      });

      if (printReadyImage) {
        await this.imageRepository.updateMany(
          { _id: printReadyImage._id },
          {
            remoteName: done.remoteName,
            remoteUrl: record?.remoteUrl ?? '',
            remoteThumbnailUrl: record?.thumbnailUrl ?? '',
            remotePushedAt: new Date(),
          },
        );
      }

      return { reused: true, remoteName: done.remoteName };
    }

    const task = this.doPushOneImageToOrbit({
      account,
      sourceUrl,
      kind,
      remoteName,
      imageDoc,
      printReadyImage,
      user,
      proxyOffset,
    });
    this.orbitPushInFlight.set(pushKey, task);

    try {
      return await task;
    } finally {
      this.orbitPushInFlight.delete(pushKey);
    }
  }

  // Phần đẩy thật 1 ảnh (sau dedupe + in-flight guard): ghi record Uploading -> tải nguồn -> upload + saveUpload (retry).
  // Đăng ký AbortController theo sourceUrl -> nút "Hủy đẩy" abort được request đang chạy giữa chừng.
  private async doPushOneImageToOrbit(params: {
    account: string;
    sourceUrl: string;
    kind: 'design' | 'mockup';
    remoteName: string;
    imageDoc: ImageDocument;
    printReadyImage: ImageDocument | null;
    user: UserDocument;
    proxyOffset?: number;
  }): Promise<{ reused: boolean; remoteName: string }> {
    const { account, sourceUrl } = params;
    const startedAt = Date.now();
    const abort = new AbortController();
    this.orbitPushAborts.set(OrderService.orbitPushKey(account, sourceUrl), abort);

    try {
      return await this.doPushOneImageToOrbitInner(params, abort.signal, startedAt);
    } finally {
      this.orbitPushAborts.delete(OrderService.orbitPushKey(account, sourceUrl));
    }
  }

  private async doPushOneImageToOrbitInner(
    params: {
      account: string;
      sourceUrl: string;
      kind: 'design' | 'mockup';
      remoteName: string;
      imageDoc: ImageDocument;
      printReadyImage: ImageDocument | null;
      user: UserDocument;
      proxyOffset?: number;
    },
    signal: AbortSignal,
    startedAt: number,
  ): Promise<{ reused: boolean; remoteName: string }> {
    const { account, sourceUrl, kind, remoteName, imageDoc, printReadyImage, user, proxyOffset } = params;

    // Ghi record 'Uploading' NGAY khi bắt đầu (trước cả bước tải nguồn) -> dialog chi tiết hiện "Đang đẩy" per-file.
    // KHÔNG đụng remoteUrl ở đây: nếu record cũ đang Success thì giữ nguyên remoteUrl cũ cho tới khi có bản mới
    // thật sự thành công — tránh các đơn khác dùng chung sourceUrl bị hiện mất ảnh trong lúc đang đẩy lại.
    await this.saveOrbitUploadRecord(account, sourceUrl, {
      kind,
      remoteName,
      status: 'Uploading',
      rawResponse: '',
      errorMessage: '',
      attempts: 0,
      durationSeconds: 0,
      usedPrintReady: !!printReadyImage?.localPath,
      pushedById: user._id,
    });

    let buffer: Buffer;

    try {
      buffer = printReadyImage?.localPath
        ? await this.uploadService.readPrintReadyFile(printReadyImage.localPath)
        : await this.downloadArtworkBytes(imageDoc);
    } catch (localError) {
      // File print-ready local bị mất (xoá tay dọn đĩa, hoặc cron PRINT-READY-CLEANUP đã dọn) -> fallback tải
      // lại từ URL gốc khách thay vì fail ngay, để lượt đẩy lại vẫn có cơ hội thành công.
      try {
        buffer = await this.downloadArtworkBytes(imageDoc);
      } catch (error) {
        // Cả local lẫn nguồn gốc đều fail -> đóng record Failed, KHÔNG set remoteUrl (bỏ field khỏi $set) để
        // giữ nguyên remoteUrl Success cũ nếu có — các đơn khác dùng chung sourceUrl không bị mất ảnh vì lượt
        // đẩy lỗi này.
        await this.saveOrbitUploadRecord(account, sourceUrl, {
          status: 'Failed',
          errorMessage: `Tải file nguồn thất bại (local lẫn gốc): ${(localError as Error).message} / ${(error as Error).message}`,
          durationSeconds: Math.round((Date.now() - startedAt) / 1000),
        });

        throw error;
      }
    }

    // Retry: tối đa 2 lượt/file (mỗi lượt bên trong đã tự re-login 1 lần nếu token hỏng).
    const MAX_ATTEMPTS = 2;
    let lastError: Error = new Error('unknown');
    let lastRaw = '';

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const { image: uploaded, raw } = await this.orbitService.uploadImage(
          account,
          buffer,
          `${remoteName}.png`,
          proxyOffset ?? 0,
          signal,
        );
        const finalName = uploaded.imageName || remoteName;

        // eslint-disable-next-line no-await-in-loop
        await this.saveOrbitUploadRecord(account, sourceUrl, {
          kind,
          remoteName: finalName,
          status: 'Success',
          remoteUrl: uploaded.imageUrl,
          remoteImageId: uploaded.id,
          thumbnailUrl: uploaded.thumbnailPath,
          dpi: uploaded.imageDpi,
          widthCm: uploaded.imageWidthCm,
          heightCm: uploaded.imageHeightCm,
          rawResponse: raw.slice(0, 20_000),
          errorMessage: '',
          attempts: attempt,
          durationSeconds: Math.round((Date.now() - startedAt) / 1000),
          usedPrintReady: !!printReadyImage?.localPath,
          pushedById: user._id,
        });

        if (printReadyImage) {
          // eslint-disable-next-line no-await-in-loop
          await this.imageRepository.updateMany(
            { _id: printReadyImage._id },
            {
              remoteName: finalName,
              remoteUrl: uploaded.imageUrl,
              remoteThumbnailUrl: uploaded.thumbnailPath ?? '',
              remotePushedAt: new Date(),
            },
          );
        }

        return { reused: false, remoteName: finalName };
      } catch (error) {
        lastError = error as Error;
        lastRaw = (error as { raw?: string }).raw ?? lastError.message;

        if (signal.aborted) {
          break; // bị hủy chủ động -> không retry tiếp
        }
      }
    }

    // Bị "Hủy đẩy": XÓA record Uploading (quay về trạng thái "đã có bản in"), KHÔNG ghi Failed.
    if (signal.aborted) {
      await this.orbitUploadRepository.permanentlyDeleteMany({
        sourceUrl,
        status: 'Uploading',
        ...OrderService.orbitAccountFilter(account),
      });
      throw new Error('Đã hủy đẩy');
    }

    // Hết lượt retry -> lưu record Failed kèm raw response gốc để admin đối chiếu (đẩy lại sẽ ghi đè record này).
    // KHÔNG set remoteUrl: '' — giữ nguyên remoteUrl Success cũ (nếu có) để tránh các đơn khác dùng chung
    // sourceUrl bị hiện mất ảnh chỉ vì lượt đẩy lại này lỗi.
    await this.saveOrbitUploadRecord(account, sourceUrl, {
      kind,
      remoteName,
      status: 'Failed',
      rawResponse: lastRaw.slice(0, 20_000),
      errorMessage: lastError.message,
      attempts: MAX_ATTEMPTS,
      durationSeconds: Math.round((Date.now() - startedAt) / 1000),
      usedPrintReady: !!printReadyImage?.localPath,
      pushedById: user._id,
    });

    throw lastError;
  }

  // Upsert record đẩy orbit theo (account, sourceUrl) — 1 record / link gốc / tài khoản, lượt đẩy sau ghi đè kết
  // quả lượt trước. Luôn $set account -> record cũ của 'main' (thiếu field) được chuẩn hoá dần khi có lượt đẩy mới.
  private async saveOrbitUploadRecord(
    account: string,
    sourceUrl: string,
    fields: Partial<OrbitUploadEntity>,
  ): Promise<void> {
    const filter = { sourceUrl, ...OrderService.orbitAccountFilter(account) };
    const existing = await this.orbitUploadRepository.findOne(filter);

    if (existing) {
      await this.orbitUploadRepository.updateMany(filter, { $set: { ...fields, account } });
    } else {
      await this.orbitUploadRepository.create({ sourceUrl, account, ...fields } as OrbitUploadEntity);
    }
  }

  // Chi tiết đẩy orbit của 1 đơn: mỗi file (design/mockup) kèm trạng thái + raw response gốc để admin đối chiếu.
  // Tính theo tài khoản orbit ACTIVE (trả kèm `account`); trạng thái cấp đơn của tài khoản khác bị ẩn.
  async getOrderDesignPushes(orderId: string): Promise<{
    account: string;
    designPushStatus?: string;
    designPushError?: string;
    designPushProgress?: string;
    files: Array<{
      name: string;
      kind: string;
      status: string;
      usedPrintReady?: boolean;
      remoteUrl?: string;
      thumbnailUrl?: string;
      errorMessage?: string;
      rawResponse?: string;
      attempts?: number;
      durationSeconds?: number;
      pushedAt?: Date;
    }>;
  }> {
    const order = await this.orderRepository.findOneById(orderId);

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const items = await this.lineItemRepository.findAll({ _id: { $in: order.lineItemIds } });
    const specs = this.buildOrbitPushSpecs(items); // cùng danh sách file với flow push

    const imageIds = [...new Set(specs.map((s) => s.artworkId))];
    const imageDocs = imageIds.length
      ? await this.imageRepository.findAll({ _id: { $in: imageIds } }, { select: ['_id', 'url'] })
      : [];
    const urlById = new Map(imageDocs.map((d) => [d._id, String(d.url ?? '')]));

    const account = await this.orbitService.resolveActiveAccountKey();
    const sourceUrls = [...new Set(specs.map((s) => urlById.get(s.artworkId) || s.artworkId))];
    const uploads = sourceUrls.length
      ? await this.orbitUploadRepository.findAll({
          sourceUrl: { $in: sourceUrls },
          ...OrderService.orbitAccountFilter(account),
        })
      : [];
    const uploadBySource = new Map(uploads.map((u) => [u.sourceUrl, u]));

    const files = specs.map((s) => {
      const upload = uploadBySource.get(urlById.get(s.artworkId) || s.artworkId);

      if (!upload) {
        return { name: s.name, kind: s.kind, status: 'NotPushed' };
      }

      return {
        name: upload.status === 'Success' ? upload.remoteName : s.name,
        kind: s.kind,
        status: upload.status,
        usedPrintReady: upload.usedPrintReady,
        remoteUrl: upload.remoteUrl,
        thumbnailUrl: upload.thumbnailUrl,
        errorMessage: upload.errorMessage,
        rawResponse: upload.rawResponse,
        attempts: upload.attempts,
        durationSeconds: upload.durationSeconds,
        pushedAt: upload.updatedAt,
      };
    });

    const pushedThisAccount = (order.designPushAccount ?? ORBIT_DEFAULT_ACCOUNT) === account;

    return {
      account,
      designPushStatus: pushedThisAccount ? order.designPushStatus : undefined,
      designPushError: pushedThisAccount ? order.designPushError : undefined,
      designPushProgress: pushedThisAccount ? order.designPushProgress : undefined,
      files,
    };
  }

  // Danh sách file kỳ vọng phải đẩy của 1 đơn (design mọi mặt có artwork + mockup MU/MU2/...).
  // Dedupe theo artworkId NGAY TỪ SPECS: nhiều item trong đơn dùng chung 1 ảnh (đơn có 2 item giống nhau) thì chỉ
  // đẩy 1 file, lấy tên theo item đầu tiên — không sinh 6 file cho đơn 2 item trùng design/mockup. Spec sau trùng
  // ảnh nhưng CÓ bản in (printReadyId) thì nâng cấp spec đã giữ để up bản in.
  private buildOrbitPushSpecs(
    items: LineItemDocument[],
  ): Array<{ name: string; kind: 'design' | 'mockup'; artworkId: string; printReadyId?: string }> {
    const specs: Array<{ name: string; kind: 'design' | 'mockup'; artworkId: string; printReadyId?: string }> = [];
    const byArtworkId = new Map<string, { name: string; kind: 'design' | 'mockup'; artworkId: string; printReadyId?: string }>();

    const push = (spec: { name: string; kind: 'design' | 'mockup'; artworkId: string; printReadyId?: string }) => {
      const seen = byArtworkId.get(spec.artworkId);

      if (seen) {
        if (!seen.printReadyId && spec.printReadyId) {
          seen.printReadyId = spec.printReadyId;
        }

        return;
      }

      byArtworkId.set(spec.artworkId, spec);
      specs.push(spec);
    };

    for (const item of items) {
      const base = OrderService.resolveRemoteBase(item);

      for (const side of Object.keys(OrderService.REVIEW_SIDE_FIELD) as ReviewDesignSide[]) {
        const artworkId = (item as unknown as Record<string, string | undefined>)[
          OrderService.REVIEW_SIDE_FIELD[side]
        ];

        if (artworkId) {
          push({
            name: `${base}${OrderService.REVIEW_SIDE_REMOTE_SUFFIX[side]}`,
            kind: 'design',
            artworkId,
            printReadyId: item.printReadyImageIds?.[side],
          });
        }
      }

      // CHỈ đẩy 1 mockup (cái đầu tiên) — không đẩy các mockup phụ.
      const firstMockupId = item.mockupIds?.[0];

      if (firstMockupId) {
        push({
          name: `${base}MU`,
          kind: 'mockup',
          artworkId: firstMockupId,
          printReadyId: item.printReadyImageIds?.Mockup0, // mockup đã resize -> đẩy bản in 20×20 @200
        });
      }
    }

    return specs;
  }

  // Số file up SONG SONG lên orbit. Tốc độ orbit bị cap THEO TỪNG KẾT NỐI (~35KB/s), 3 luồng song song qua 3 proxy
  // khác nhau vẫn giữ nguyên tốc độ mỗi luồng -> tổng thời gian giảm ~3 lần so với tuần tự.
  private static readonly ORBIT_PUSH_CONCURRENCY = 3;

  // Đẩy toàn bộ design + mockup của đơn lên orbit — SONG SONG tối đa ORBIT_PUSH_CONCURRENCY luồng (mỗi luồng ưu tiên
  // 1 proxy khác nhau), xong file nào lấy tiếp file đó. Lỗi file nào ghi nhận rồi vẫn tiếp tục file khác. Progress
  // cập nhật vào order.designPushProgress ("2/6 xong — đang up: A, B"), mọi bước log winston. Crash/restart process
  // giữa chừng -> status kẹt 'Uploading', dùng nút "Đẩy lại" để chạy lại (file đã up thành công tự reuse qua dedupe).
  async pushOrderDesignsToOrbit(orderId: string, user: UserDocument, force = false): Promise<void> {
    const startedAt = Date.now();

    try {
      const order = await this.orderRepository.findOneById(orderId);

      if (!order) {
        return;
      }

      const items = await this.lineItemRepository.findAll({ _id: { $in: order.lineItemIds } });
      const specs = this.buildOrbitPushSpecs(items);
      // Chốt tài khoản orbit 1 LẦN cho cả lượt đẩy — switch giữa chừng không làm nửa đơn lên tài khoản này nửa kia.
      const account = await this.orbitService.resolveActiveAccountKey();
      const okLines: string[] = [];
      const errors: string[] = [];
      const inFlight = new Set<string>();
      let done = 0;
      let cursor = 0;

      this.logger.info({
        message: JSON.stringify({
          action: 'pushOrderDesignsToOrbit:start',
          orderId,
          account,
          totalFiles: specs.length,
          concurrency: OrderService.ORBIT_PUSH_CONCURRENCY,
        }),
      });

      const updateProgress = async () => {
        await this.orderRepository
          .updateMany(
            { _id: orderId },
            {
              $set: {
                designPushProgress: `${done}/${specs.length} xong${inFlight.size > 0 ? ` — đang up: ${[...inFlight].join(', ')}` : ''}`,
              },
            },
          )
          .catch(() => undefined);
      };

      // Worker pool: mỗi worker lấy file kế tiếp từ cursor chung, xong file nào lấy tiếp file đó (không chờ theo đợt).
      const worker = async (workerIndex: number) => {
        while (cursor < specs.length) {
          const spec = specs[cursor];
          cursor += 1;
          inFlight.add(spec.name);
          // eslint-disable-next-line no-await-in-loop
          await updateProgress();

          const fileStart = Date.now();

          try {
            // eslint-disable-next-line no-await-in-loop
            const result = await this.pushOneImageToOrbit({
              account,
              artworkId: spec.artworkId,
              kind: spec.kind,
              remoteName: spec.name,
              printReadyId: spec.printReadyId,
              user,
              proxyOffset: workerIndex,
              force,
            });
            okLines.push(`${result.remoteName}${result.reused ? ' (dùng lại)' : ''}`);
            this.logger.info({
              message: JSON.stringify({
                action: 'pushOrderDesignsToOrbit:file',
                orderId,
                file: spec.name,
                reused: result.reused,
                worker: workerIndex,
                seconds: Math.round((Date.now() - fileStart) / 1000),
              }),
            });
          } catch (error) {
            errors.push(`${spec.name}: ${(error as Error).message}`);
            this.logger.error({
              message: JSON.stringify({
                action: 'pushOrderDesignsToOrbit:file-error',
                orderId,
                file: spec.name,
                error: (error as Error).message,
                worker: workerIndex,
                seconds: Math.round((Date.now() - fileStart) / 1000),
              }),
            });
          }

          inFlight.delete(spec.name);
          done += 1;
          // eslint-disable-next-line no-await-in-loop
          await updateProgress();
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(OrderService.ORBIT_PUSH_CONCURRENCY, Math.max(specs.length, 1)) }, (_, i) =>
          worker(i),
        ),
      );

      const status = errors.length > 0 ? 'Error' : 'Done';

      await this.orderRepository.updateMany(
        { _id: orderId },
        {
          $set: {
            designPushStatus: status,
            designPushAccount: account,
            designPushError: errors.join('; '),
            designPushProgress: `${specs.length - errors.length}/${specs.length} xong`,
            designPushedAt: new Date(),
          },
          $push: {
            logs: {
              status: order.status,
              date: new Date(),
              updatedById: user._id,
              message: `Đẩy design lên: ${okLines.length} OK${errors.length > 0 ? `, ${errors.length} lỗi — ${errors.join('; ')}` : ''}${okLines.length > 0 ? ` | ${okLines.join(', ')}` : ''}`,
              actionType: 'PushDesign',
              hidden: true,
            },
          },
        },
      );

      this.logger.info({
        message: JSON.stringify({
          action: 'pushOrderDesignsToOrbit:done',
          orderId,
          status,
          ok: okLines.length,
          failed: errors.length,
          seconds: Math.round((Date.now() - startedAt) / 1000),
        }),
      });
    } catch (error) {
      // Lỗi NGOÀI vòng per-file (DB, mạng...) — không nuốt im lặng: set Error để admin thấy và Đẩy lại được.
      this.logger.error({
        message: JSON.stringify({ action: 'pushOrderDesignsToOrbit:fatal', orderId, error: (error as Error).message }),
      });
      await this.orderRepository
        .updateMany(
          { _id: orderId },
          { $set: { designPushStatus: 'Error', designPushError: `Lỗi hệ thống: ${(error as Error).message}` } },
        )
        .catch(() => undefined);
    }
  }

  // Chạy lại việc đẩy design của đơn (đơn phải đã full Approved) — dùng khi Error hoặc kẹt 'Uploading'
  // (vd API restart giữa chừng làm task nền chết). File đã up thành công tự reuse, chỉ up phần thiếu.
  // force=true: bỏ qua dedupe — đẩy lại TẤT CẢ file kể cả đã Success (upload + saveUpload lại từ đầu).
  async retryDesignPush(orderId: string, user: UserDocument, force = false): Promise<{ queued: boolean }> {
    const order = await this.orderRepository.findOneById(orderId);

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.reviewStatus !== OrderReviewStatus.Approved) {
      throw new BadRequestException('Đơn chưa full "Đi đơn" — soát xong hết item trước đã');
    }

    await this.orderRepository.updateMany(
      { _id: orderId },
      {
        $set: {
          designPushStatus: 'Uploading',
          designPushAccount: await this.orbitService.resolveActiveAccountKey(),
          designPushError: '',
          designPushProgress: '',
        },
      },
    );

    void this.pushOrderDesignsToOrbit(orderId, user, force).catch(() => undefined);

    return { queued: true };
  }

  // Tính lại trạng thái đẩy của đơn từ record orbitUploads hiện có (sau khi đẩy lại 1 file lẻ):
  // mọi file kỳ vọng đều có record Success -> Done; còn thiếu/lỗi -> Error kèm danh sách tên chưa xong.
  private async refreshDesignPushStatus(orderId: string): Promise<void> {
    const order = await this.orderRepository.findOneById(orderId);

    if (!order) {
      return;
    }

    const items = await this.lineItemRepository.findAll({ _id: { $in: order.lineItemIds } });
    const specs = this.buildOrbitPushSpecs(items);
    const imageIds = [...new Set(specs.map((s) => s.artworkId))];
    const imageDocs = imageIds.length
      ? await this.imageRepository.findAll({ _id: { $in: imageIds } }, { select: ['_id', 'url'] })
      : [];
    const urlById = new Map(imageDocs.map((d) => [d._id, String(d.url ?? '')]));
    const account = await this.orbitService.resolveActiveAccountKey();
    const sourceUrls = [...new Set(specs.map((s) => urlById.get(s.artworkId) || s.artworkId))];
    const uploads = sourceUrls.length
      ? await this.orbitUploadRepository.findAll({
          sourceUrl: { $in: sourceUrls },
          ...OrderService.orbitAccountFilter(account),
        })
      : [];
    const bySource = new Map(uploads.map((u) => [u.sourceUrl, u]));

    const notOk = specs.filter((s) => bySource.get(urlById.get(s.artworkId) || s.artworkId)?.status !== 'Success');

    // Đủ Success -> Done (luôn stamp). Còn thiếu: chỉ stamp Error nếu đơn ĐÃ có trạng thái đẩy cả đơn —
    // đơn đang soát mới đẩy lẻ vài file thì không đánh Error gây hiểu nhầm.
    if (notOk.length === 0) {
      await this.orderRepository.updateMany(
        { _id: orderId },
        {
          $set: {
            designPushStatus: 'Done',
            designPushAccount: account,
            designPushError: '',
            designPushProgress: `${specs.length}/${specs.length} xong`,
            designPushedAt: new Date(),
          },
        },
      );
    } else if (order.designPushStatus) {
      await this.orderRepository.updateMany(
        { _id: orderId },
        {
          $set: {
            designPushStatus: 'Error',
            designPushAccount: account,
            designPushError: `Chưa xong: ${notOk.map((s) => s.name).join(', ')}`,
            designPushProgress: `${specs.length - notOk.length}/${specs.length} xong`,
            designPushedAt: new Date(),
          },
        },
      );
    }
  }

  // Đẩy 1 FILE lẻ theo tên (row dialog chi tiết, hoặc nút "Đẩy lên hệ thống mới" trên banner "Đã có bản in") —
  // KHÔNG yêu cầu đơn full Approved (đẩy sớm từng file trong lúc soát). Chạy nền, xong tính lại trạng thái đơn.
  // force=true: đẩy lại kể cả file đã Success (bỏ qua dedupe).
  async retryDesignPushFile(
    orderId: string,
    fileName: string,
    user: UserDocument,
    force = false,
  ): Promise<{ queued: boolean }> {
    const order = await this.orderRepository.findOneById(orderId);

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const items = await this.lineItemRepository.findAll({ _id: { $in: order.lineItemIds } });
    const spec = this.buildOrbitPushSpecs(items).find((s) => s.name === fileName);

    if (!spec) {
      throw new BadRequestException(`Đơn không có file tên ${fileName}`);
    }

    const account = await this.orbitService.resolveActiveAccountKey();

    // Chỉ stamp trạng thái ĐƠN khi đơn đã từng đẩy cả đơn — đẩy lẻ lúc đang soát thì trạng thái nằm ở per-file.
    if (order.designPushStatus) {
      await this.orderRepository.updateMany(
        { _id: orderId },
        {
          $set: {
            designPushStatus: 'Uploading',
            designPushAccount: account,
            designPushProgress: `đang up lại ${fileName}`,
          },
        },
      );
    }

    void (async () => {
      try {
        await this.pushOneImageToOrbit({
          account,
          artworkId: spec.artworkId,
          kind: spec.kind,
          remoteName: spec.name,
          printReadyId: spec.printReadyId,
          user,
          force,
        });
        this.logger.info({
          message: JSON.stringify({ action: 'retryDesignPushFile:done', orderId, file: fileName, force }),
        });
      } catch (error) {
        this.logger.error({
          message: JSON.stringify({
            action: 'retryDesignPushFile:error',
            orderId,
            file: fileName,
            error: (error as Error).message,
          }),
        });
      }

      await this.refreshDesignPushStatus(orderId);
    })().catch(() => undefined);

    return { queued: true };
  }

  // Hủy đẩy 1 file đang Uploading: abort request đang chạy (nếu job còn sống trong process) + XÓA record Uploading
  // -> file quay về trạng thái "đã có bản in"/chưa đẩy. Job chết do restart (kẹt Uploading) thì xóa record là đủ.
  async cancelDesignPushFile(orderId: string, fileName: string, user: UserDocument): Promise<{ cancelled: boolean }> {
    const order = await this.orderRepository.findOneById(orderId);

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const items = await this.lineItemRepository.findAll({ _id: { $in: order.lineItemIds } });
    const spec = this.buildOrbitPushSpecs(items).find((s) => s.name === fileName);
    const account = await this.orbitService.resolveActiveAccountKey();

    let sourceUrl: string;

    if (spec) {
      const imageDoc = await this.imageRepository.findOneById(spec.artworkId);
      sourceUrl = imageDoc ? String(imageDoc.url ?? '') || spec.artworkId : spec.artworkId;
    } else {
      // Tên hiển thị có thể là tên của ĐƠN KHÁC trùng link gốc (cross-đơn) -> tra record theo remoteName.
      const record = await this.orbitUploadRepository.findOne({
        remoteName: fileName,
        status: 'Uploading',
        ...OrderService.orbitAccountFilter(account),
      });

      if (!record) {
        throw new BadRequestException(`Đơn không có file tên ${fileName}`);
      }

      sourceUrl = record.sourceUrl;
    }

    this.orbitPushAborts.get(OrderService.orbitPushKey(account, sourceUrl))?.abort();
    await this.orbitUploadRepository.permanentlyDeleteMany({
      sourceUrl,
      status: 'Uploading',
      ...OrderService.orbitAccountFilter(account),
    });

    this.logger.info({
      message: JSON.stringify({ action: 'cancelDesignPushFile', orderId, file: fileName, userId: user._id }),
    });

    return { cancelled: true };
  }

  // Map mặt in -> field artwork trên line item.
  private static readonly REVIEW_SIDE_FIELD: Record<ReviewDesignSide, string> = {
    Front: 'frontArtworkId',
    Back: 'backArtworkId',
    Left: 'leftArtworkId',
    Right: 'rightArtworkId',
    Collar: 'collarArtworkId',
  };

  // Khổ resize cho mockup: 20×20cm @200 DPI (design dùng mặc định 37.99×57 @300 trong UploadService).
  private static readonly MOCKUP_PRINT_TARGET = { widthCm: 20, maxHeightCm: 20, dpi: 200 };

  // Resize design 1 mặt (hoặc mockup theo mockupIndex) chuẩn in. Candidate nằm ở TEMP trên server (CHƯA upload CDN,
  // CHƯA tạo ImageEntity) — preview trả base64 để FE hiển thị ngay; chỉ khi Thay thế mới commit. Hủy -> temp tự hết hạn.
  async resizeDesign(
    orderId: string,
    lineItemId: string,
    side: ReviewMediaSide,
    stretch: boolean,
    user: UserDocument,
    mockupIndex?: number,
  ): Promise<{
    old: ReviewImage;
    candidate: ResizeCandidate;
    trimmed: boolean;
    heightCapped: boolean;
    upscaled: boolean;
  }> {
    const lineItem = await this.lineItemRepository.findOne({ _id: lineItemId, orderId });

    if (!lineItem) {
      throw new NotFoundException('Line item not found');
    }

    const isMockup = side === 'Mockup';
    const mkIdx = mockupIndex ?? 0;
    const artworkId = isMockup
      ? lineItem.mockupIds?.[mkIdx]
      : (lineItem as unknown as Record<string, string | undefined>)[
          OrderService.REVIEW_SIDE_FIELD[side as ReviewDesignSide]
        ];

    if (!artworkId) {
      throw new BadRequestException(isMockup ? `Item không có mockup #${mkIdx + 1}` : `Item không có design mặt ${side}`);
    }

    const imageDoc = await this.imageRepository.findOneById(artworkId);

    if (!imageDoc) {
      throw new NotFoundException('Design image not found');
    }

    const rawUrl = String(imageDoc.url ?? '');
    const isGoogleDrive = !!imageDoc.isGoogleDrive;
    const driveId = isGoogleDrive
      ? rawUrl.length === 33
        ? rawUrl
        : UploadService.getGDriveFileId(rawUrl)
      : undefined;

    // Nguồn bytes ảnh gốc khách — chọn đường TẢI NHANH NHẤT:
    // - Drive: tải TRỰC TIẾP từ Google (như gdown/prep), KHÔNG qua proxy GDriveCDNUrl (proxy chậm). confirm=t để bỏ trang cảnh báo virus của file lớn.
    // - Artwork đã ở R2/CDN: tải thẳng từ CDN (nhanh nhất) — resolve key -> http url qua parseUrls.
    let sourceUrl: string;

    if (driveId) {
      sourceUrl = `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=t`;
    } else {
      const resolved: { url: string; isGoogleDrive?: boolean } = { url: rawUrl };
      parseUrls(resolved as never);
      sourceUrl = resolved.url;
    }

    if (!sourceUrl) {
      throw new BadRequestException('Không resolve được link ảnh gốc để resize');
    }

    const fileName = imageDoc.fileName || `${side}.png`;
    const target = isMockup ? OrderService.MOCKUP_PRINT_TARGET : undefined;
    let result: Awaited<ReturnType<typeof this.uploadService.resizeDesignFromUrl>>;

    try {
      result = await this.uploadService.resizeDesignFromUrl(sourceUrl, user, imageDoc._id, fileName, stretch, target);
    } catch (error) {
      // Fallback cho Drive: nếu tải trực tiếp fail (trang confirm file lớn / lỗi tạm) -> thử lại qua proxy GDriveCDNUrl.
      if (!driveId) {
        throw error;
      }

      result = await this.uploadService.resizeDesignFromUrl(
        `${this.configService.GDriveCDNUrl}/original/${driveId}`,
        user,
        imageDoc._id,
        fileName,
        stretch,
        target,
      );
    }

    const { candidate, trimmed, heightCapped, upscaled } = result;

    return {
      old: await this.toReviewImage(imageDoc, side), // imageDoc = lean (plain object)
      candidate,
      trimmed,
      heightCapped,
      upscaled,
    };
  }

  // Zip file PNG in của candidate temp cho user tải về TRƯỚC khi Thay thế. Zip (store, level 0) để không tầng nào
  // (Cloudflare optimize/proxy) re-encode được ảnh -> giữ nguyên bytes PNG có pHYs + eXIf 300 DPI.
  async getResizeCandidateZip(tempId: string): Promise<{ zip: Buffer; fileName: string }> {
    const { printData, meta } = await this.uploadService.readResizeTemp(tempId);

    const baseName = meta.fileName.replace(/\.[^./]+$/, '').replace(/[^\w.-]+/g, '_') || 'design';
    const printName = `${baseName}_${meta.stretch ? 'stretch' : 'fit'}_${meta.dpi}dpi.png`;

    const zip = Buffer.from(zipSync({ [printName]: new Uint8Array(printData) }, { level: 0 }));

    return { zip, fileName: `${baseName}_${meta.stretch ? 'stretch' : 'fit'}_${meta.dpi}dpi.zip` };
  }

  // Hậu tố tên file trên hệ thống ngoài — hệ thống kia lên đơn theo TÊN nên phải deterministic theo item + mặt in.
  // Mockup (đẩy sau này) dùng hậu tố MU.
  private static readonly REVIEW_SIDE_REMOTE_SUFFIX: Record<ReviewDesignSide, string> = {
    Front: 'FRONT',
    Back: 'BACK',
    Left: 'LEFT',
    Right: 'RIGHT',
    Collar: 'COLLAR',
  };

  // Alphabet dùng khi random base mới cho remoteName (nút Refresh ở màn soát) — chỉ chữ hoa + số, khớp luôn với
  // yêu cầu "tên không ký tự đặc biệt" nên không cần sanitize thêm.
  private static readonly REMOTE_NAME_BASE_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  // Phần "gốc" của tên đẩy hệ thống ngoài cho 1 item: ưu tiên `remoteNameBase` (admin set tay qua nút Refresh/Sửa
  // tên khi barcode bị orbit từ chối/trùng) -> fallback barcode bỏ ký tự đặc biệt (hành vi cũ, item chưa đổi tên).
  private static resolveRemoteBase(lineItem: { barcode?: string; remoteNameBase?: string }): string {
    const override = (lineItem.remoteNameBase || '').replace(/[^A-Za-z0-9]+/g, '');

    if (override) {
      return override;
    }

    return (lineItem.barcode || '').replace(/[^A-Za-z0-9]+/g, '') || 'ITEM';
  }

  // Tên chuẩn khi đẩy hệ thống ngoài: CHỈ chữ + số viết liền (không ký tự đặc biệt, không khoảng trắng, không đuôi file):
  // base (barcode hoặc remoteNameBase, đã sanitize qua resolveRemoteBase) + SUFFIX. Vd base ABC12312WhiteSShirt + Front
  // -> ABC12312WhiteSShirtFRONT.
  private static buildRemoteName(base: string, side: ReviewDesignSide): string {
    return `${base}${OrderService.REVIEW_SIDE_REMOTE_SUFFIX[side]}`;
  }

  // Thông tin bản in print-ready (storage local) trả cho FE trong ReviewImage.printReady.
  private toPrintReadyInfo(doc: any) {
    return {
      _id: doc._id,
      width: doc.width,
      height: doc.height,
      dpi: doc.dpi,
      fileSize: doc.fileSize,
      fileName: doc.fileName,
      remoteName: doc.remoteName ?? '',
      pushed: !!(doc.remoteUrl || doc.remotePushedAt),
      remoteUrl: doc.remoteUrl,
      remoteThumbnailUrl: doc.remoteThumbnailUrl,
    };
  }

  // Thay thế = LƯU BẢN IN trên server (move temp -> PRINT_READY_DIR, KHÔNG upload CDN, KHÔNG đổi artwork gốc):
  // - lineItem.printReadyImageIds.<side> = ảnh mới (storage local, remoteName đặt sẵn theo barcode + mặt in);
  // - artwork gốc khách GIỮ NGUYÊN (preview trong màn soát không đổi, chỉ thêm cờ "Đã có bản in");
  // - đã có bản in cũ cho mặt này -> xoá file local cũ + Inactive doc cũ (đè bằng bản mới);
  // - OrderLog ghi remoteName + cặp id để đối chiếu. Trả về design (ảnh gốc) kèm printReady mới.
  async replaceDesign(
    orderId: string,
    lineItemId: string,
    side: ReviewMediaSide,
    tempId: string,
    user: UserDocument,
    mockupIndex?: number,
    push = false, // true = đẩy luôn file này lên orbit ngay sau khi thay thế (nền, force ghi đè bản đã đẩy cũ)
  ): Promise<ReviewImage> {
    const order = await this.orderRepository.findOne({ _id: orderId }, { select: ['status'] });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const lineItem = await this.lineItemRepository.findOne({ _id: lineItemId, orderId });

    if (!lineItem) {
      throw new NotFoundException('Line item not found');
    }

    const isMockup = side === 'Mockup';
    const mkIdx = mockupIndex ?? 0;
    const artworkId = isMockup
      ? lineItem.mockupIds?.[mkIdx]
      : (lineItem as unknown as Record<string, string | undefined>)[
          OrderService.REVIEW_SIDE_FIELD[side as ReviewDesignSide]
        ];
    // Key trong printReadyImageIds: design theo mặt, mockup theo index ('Mockup0', 'Mockup1'...).
    const printReadyKey = isMockup ? `Mockup${mkIdx}` : side;
    const prevPrintReadyId = lineItem.printReadyImageIds?.[printReadyKey];
    const remoteBase = OrderService.resolveRemoteBase(lineItem);
    const remoteName = isMockup
      ? `${remoteBase}MU${mkIdx === 0 ? '' : mkIdx + 1}`
      : OrderService.buildRemoteName(remoteBase, side as ReviewDesignSide);

    const newImage = await this.uploadService.commitResizedDesign(tempId, user, remoteName);

    await this.lineItemRepository.updateMany(
      { _id: lineItemId },
      { $set: { [`printReadyImageIds.${printReadyKey}`]: newImage._id } },
    );

    // Bản in cũ của mặt này (nếu có) bị đè: xoá file local + Inactive doc. Ảnh GỐC khách không liên quan, giữ nguyên.
    if (prevPrintReadyId) {
      const prev = await this.imageRepository.findOneById(prevPrintReadyId);

      if (prev) {
        await this.uploadService.deleteLocalPrintReadyFiles(prev);
        await this.imageRepository.updateMany({ _id: prevPrintReadyId }, { status: Status.Inactive });
      }
    }

    await this.orderRepository.updateMany(
      { _id: orderId },
      {
        $push: {
          logs: {
            status: order.status,
            date: new Date(),
            updatedById: user._id,
            message: `Lưu bản in ${side}${isMockup ? ` #${mkIdx + 1}` : ''} (${remoteName}) cho item ${lineItem.barcode} — source ${artworkId ?? 'N/A'} -> print-ready ${newImage._id}${prevPrintReadyId ? ` (đè bản cũ ${prevPrintReadyId})` : ''}`,
            actionType: 'ResizeDesign',
            hidden: true,
          },
        },
      },
    );

    // "Thay thế + Đẩy": đẩy ngay file này lên orbit trong nền (upload + saveUpload), force=true để ghi đè bản đã
    // đẩy trước đó của cùng link gốc (bản in vừa thay là mới nhất). Khi "đi đơn", file đã Success bỏ qua nhờ dedupe.
    if (push && artworkId) {
      void this.orbitService
        .resolveActiveAccountKey()
        .then((account) =>
          this.pushOneImageToOrbit({
            account,
            artworkId,
            kind: isMockup ? 'mockup' : 'design',
            remoteName,
            printReadyId: String(newImage._id),
            user,
            force: true,
          }),
        )
        .then(() => {
          this.logger.info({
            message: JSON.stringify({ action: 'replaceDesign:push-done', orderId, lineItemId, file: remoteName }),
          });
        })
        .catch((error: Error) => {
          this.logger.error({
            message: JSON.stringify({
              action: 'replaceDesign:push-error',
              orderId,
              lineItemId,
              file: remoteName,
              error: error.message,
            }),
          });
        });
    }

    const artworkDoc = artworkId ? await this.imageRepository.findOneById(artworkId) : null;
    const base = artworkDoc ? await this.toReviewImage(artworkDoc, side) : ({ label: side } as ReviewImage);

    return { ...base, printReady: this.toPrintReadyInfo(newImage.toObject()) };
  }

  // Đổi base đặt tên hệ thống ngoài của 1 item — nút "Refresh" (random mới) hoặc "Sửa tên" (tự nhập) ở màn soát,
  // dùng khi orbit từ chối/trùng tên. Cascades: mọi mặt design + mockup ĐÃ CÓ bản in (printReadyImageIds) của CHÍNH
  // item này đổi remoteName theo base mới NGAY (item khác trong đơn không ảnh hưởng). Reset luôn remoteUrl/
  // remoteThumbnailUrl/remotePushedAt của các file đó về rỗng — base đổi nghĩa là tên cũ không còn dùng, file cần
  // đẩy LẠI dưới tên mới (record `orbitUploads` của lượt đẩy cũ GIỮ NGUYÊN, không tự xoá/đẩy lại — chỉ ảnh hưởng
  // lượt đẩy sau). Mặt chưa resize (chưa có printReadyImageIds) thì base mới áp dụng tự nhiên ở lần resize/replace
  // hoặc đẩy nguyên bản kế tiếp (buildOrbitPushSpecs/replaceDesign đều đọc remoteNameBase qua resolveRemoteBase).
  async updateRemoteNameBase(
    orderId: string,
    lineItemId: string,
    dto: UpdateRemoteNameBase,
    user: UserDocument,
  ): Promise<{ remoteNameBase: string; mockups: ReviewImage[]; designs: ReviewImage[] }> {
    const order = await this.orderRepository.findOne({ _id: orderId }, { select: ['status'] });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const lineItem = await this.lineItemRepository.findOne({ _id: lineItemId, orderId });

    if (!lineItem) {
      throw new NotFoundException('Line item not found');
    }

    const newBase =
      dto.mode === 'random'
        ? customAlphabet(OrderService.REMOTE_NAME_BASE_ALPHABET, 10)()
        : (dto.value || '').replace(/[^A-Za-z0-9]+/g, '');

    if (!newBase) {
      throw new BadRequestException('Tên không hợp lệ — chỉ nhận chữ và số');
    }

    await this.lineItemRepository.updateMany({ _id: lineItemId }, { $set: { remoteNameBase: newBase } });

    const renamedNames: string[] = [];
    const resetPushFields = { remoteUrl: '', remoteThumbnailUrl: '', remotePushedAt: null };

    for (const side of Object.keys(OrderService.REVIEW_SIDE_FIELD) as ReviewDesignSide[]) {
      const printReadyId = lineItem.printReadyImageIds?.[side];

      if (printReadyId) {
        const remoteName = OrderService.buildRemoteName(newBase, side);

        // eslint-disable-next-line no-await-in-loop
        await this.imageRepository.updateMany({ _id: printReadyId }, { remoteName, ...resetPushFields });
        renamedNames.push(remoteName);
      }
    }

    const mockupCount = lineItem.mockupIds?.length ?? 0;

    for (let mkIdx = 0; mkIdx < mockupCount; mkIdx += 1) {
      const printReadyId = lineItem.printReadyImageIds?.[`Mockup${mkIdx}`];

      if (printReadyId) {
        const remoteName = `${newBase}MU${mkIdx === 0 ? '' : mkIdx + 1}`;

        // eslint-disable-next-line no-await-in-loop
        await this.imageRepository.updateMany({ _id: printReadyId }, { remoteName, ...resetPushFields });
        renamedNames.push(remoteName);
      }
    }

    await this.orderRepository.updateMany(
      { _id: orderId },
      {
        $push: {
          logs: {
            status: order.status,
            date: new Date(),
            updatedById: user._id,
            message: `Đổi tên hệ thống ngoài item ${lineItem.barcode}: base mới "${newBase}"${
              renamedNames.length ? ` — cập nhật ${renamedNames.join(', ')}` : ' (chưa có bản in nào để đổi)'
            }`,
            actionType: 'UpdateRemoteNameBase',
            hidden: true,
          },
        },
      },
    );

    const designs: ReviewImage[] = [];

    for (const side of Object.keys(OrderService.REVIEW_SIDE_FIELD) as ReviewDesignSide[]) {
      const artworkId = (lineItem as unknown as Record<string, string | undefined>)[
        OrderService.REVIEW_SIDE_FIELD[side]
      ];

      if (!artworkId) {
        continue;
      }

      // eslint-disable-next-line no-await-in-loop
      const doc = await this.imageRepository.findOneById(artworkId);

      if (!doc) {
        continue;
      }

      // eslint-disable-next-line no-await-in-loop
      const reviewImage = await this.toReviewImage(doc, side);
      const printReadyId = lineItem.printReadyImageIds?.[side];
      // eslint-disable-next-line no-await-in-loop
      const printReadyDoc = printReadyId ? await this.imageRepository.findOneById(printReadyId) : null;

      designs.push(printReadyDoc ? { ...reviewImage, printReady: this.toPrintReadyInfo(printReadyDoc) } : reviewImage);
    }

    const mockups: ReviewImage[] = [];

    for (let mkIdx = 0; mkIdx < mockupCount; mkIdx += 1) {
      const artworkId = lineItem.mockupIds?.[mkIdx];

      if (!artworkId) {
        continue;
      }

      // eslint-disable-next-line no-await-in-loop
      const doc = await this.imageRepository.findOneById(artworkId);

      if (!doc) {
        continue;
      }

      // eslint-disable-next-line no-await-in-loop
      const reviewImage = await this.toReviewImage(doc, 'Mockup');
      const printReadyId = lineItem.printReadyImageIds?.[`Mockup${mkIdx}`];
      // eslint-disable-next-line no-await-in-loop
      const printReadyDoc = printReadyId ? await this.imageRepository.findOneById(printReadyId) : null;

      mockups.push(printReadyDoc ? { ...reviewImage, printReady: this.toPrintReadyInfo(printReadyDoc) } : reviewImage);
    }

    return { remoteNameBase: newBase, mockups, designs };
  }

  // Đơn CHƯA vào InProduction mới được sửa design/mockup gốc.
  private static readonly ARTWORK_EDITABLE_STATUSES = new Set<string>([
    OrderStatus.Created,
    OrderStatus.Imported,
    OrderStatus.NoArtwork,
    OrderStatus.Unmatched,
    OrderStatus.Pending,
    OrderStatus.OnHold,
    OrderStatus.Processing,
    OrderStatus.TrackingMissing,
    OrderStatus.ArtworkError,
  ]);

  // Sửa design/mockup GỐC của 1 line item bằng URL mới — tạo ImageEntity từ URL (như luồng import),
  // gắn vào lineItem và GỠ bản resize (printReadyImageIds) của mặt đã thay vì bản in cũ đã lỗi thời.
  async updateLineItemArtworks(
    orderId: string,
    dto: UpdateLineItemArtworksDto,
    user: UserDocument,
  ): Promise<{ updated: string[] }> {
    const order = await this.orderRepository.findOneById(orderId);

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (!OrderService.ARTWORK_EDITABLE_STATUSES.has(order.status)) {
      throw new BadRequestException('Chỉ sửa được design/mockup khi đơn CHƯA vào In production');
    }

    // Seller chỉ sửa được đơn CỦA MÌNH; SellerManager thêm đơn của seller cùng department; Admin/SuperAdmin mọi đơn.
    if (user.role?.name === RoleType.Seller && String(order.userId) !== String(user._id)) {
      throw new BadRequestException('Bạn chỉ sửa được design/mockup đơn của chính mình');
    }

    if (user.role?.name === RoleType.SellerManager && String(order.userId) !== String(user._id)) {
      const owner = await this.userRepository.findOneById(String(order.userId));

      if (!user.departmentId || owner?.departmentId !== user.departmentId) {
        throw new BadRequestException('Đơn không thuộc seller trong phòng của bạn');
      }
    }

    const lineItem = await this.lineItemRepository.findOne({ _id: dto.lineItemId, orderId });

    if (!lineItem) {
      throw new NotFoundException('Line item not found');
    }

    const externalId = order.externalId || order.code;
    const set: Record<string, unknown> = {};
    const unset: Record<string, 1> = {};
    const updated: string[] = [];

    const SIDES: Array<[keyof UpdateLineItemArtworksDto, string, string]> = [
      ['frontArtworkUrl', 'frontArtworkId', 'Front'],
      ['backArtworkUrl', 'backArtworkId', 'Back'],
      ['leftArtworkUrl', 'leftArtworkId', 'Left'],
      ['rightArtworkUrl', 'rightArtworkId', 'Right'],
      ['collarArtworkUrl', 'collarArtworkId', 'Collar'],
    ];

    for (const [urlField, idField, side] of SIDES) {
      const url = dto[urlField] as string | undefined;

      if (!url) {
        continue;
      }

      // eslint-disable-next-line no-await-in-loop
      const image = await this.uploadAnyDriveImage(url, ImageType.Artwork, externalId, user);
      set[idField] = image._id;
      unset[`printReadyImageIds.${side}`] = 1;
      updated.push(side);
    }

    const mockupIds = [...(lineItem.mockupIds ?? [])];
    let mockupChanged = false;
    const MOCKUPS: Array<[keyof UpdateLineItemArtworksDto, number]> = [
      ['mockupUrl1', 0],
      ['mockupUrl2', 1],
    ];

    for (const [urlField, index] of MOCKUPS) {
      const url = dto[urlField] as string | undefined;

      if (!url) {
        continue;
      }

      // eslint-disable-next-line no-await-in-loop
      const image = await this.uploadTiktokMockupImage(url, ImageType.Mockup, externalId, user);
      mockupIds[index] = image._id;
      mockupChanged = true;

      if (index === 0) {
        unset['printReadyImageIds.Mockup0'] = 1;
      }

      updated.push(`Mockup${index + 1}`);
    }

    if (mockupChanged) {
      set.mockupIds = mockupIds.filter(Boolean);
    }

    if (updated.length === 0) {
      throw new BadRequestException('Không có URL nào được gửi lên để thay');
    }

    await this.lineItemRepository.updateOne(
      { _id: lineItem._id },
      { $set: set, ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}) },
    );

    this.logger.info({
      message: JSON.stringify({
        action: 'updateLineItemArtworks',
        orderId,
        lineItemId: lineItem._id,
        updated,
        userId: user._id,
      }),
    });

    return { updated };
  }

  async updateArtworkError(updateArtworkErrorDto: UpdateArtworkErrorDto): Promise<boolean> {
    const { lineItemId, orderId } = updateArtworkErrorDto;
    const lineItem = await this.lineItemRepository.findOneById(lineItemId);
    const order = await this.orderRepository.findOneById(orderId);

    if (!lineItem) {
      throw new BadRequestException('Line item not found');
    }

    if (!order) {
      throw new BadRequestException('Order not found');
    }

    await this.lineItemRepository.updateOne({ _id: lineItemId }, { status: LineItemStatus.ArtworkError });
    await this.orderRepository.updateOne(
      { _id: orderId },
      {
        status: OrderStatus.ArtworkError,
        $push: { logs: { date: new Date(), status: OrderStatus.ArtworkError, statusChanged: true } },
      },
    );

    // TODO update artwork status to clean error artworks

    return true;
  }

  async calculateOrdersPayment(payOrdersDto: PayOrdersDto, user: UserDocument) {
    const orderIds = payOrdersDto.orderIds;

    const filterQuery: FilterQuery<OrderEntity> = {
      _id: { $in: orderIds },
      userId: user._id,
      // Partner test orders never charge wallet
      partnerEnv: { $ne: 'test' },
    };

    // Trưởng phòng có thể pay đơn cho các thành viên trong phòng đó
    let userIds: string[] = [];

    if (!process.env.IS_PROD && user.role?.name === RoleType.SellerManager) {
      const users = await this.userRepository.findAll(
        {
          departmentId: user.departmentId,
        },
        {
          select: ['_id'],
        },
      );
      userIds = users.map((seller) => seller._id);

      if (userIds.length > 0) {
        filterQuery.userId = {
          $in: userIds,
        };
      }
    }

    const orders = await this.orderRepository.findAll(filterQuery, {
      select: ['total', 'isPaid', 'status'],
      populate: [
        {
          path: 'store',
          select: ['name'],
        },
      ],
    });

    const result: { orderId: string; storeName?: string; total?: number; discount?: number; message?: string }[] = [];
    let totalAmount = new Big(0);

    // Ưu đãi chào mừng: giảm WELCOME_DISCOUNT_AMOUNT$/đơn cho các đơn đầu, chỉ khi admin đã bật cho user
    // (welcomeDiscountEnabled). Đọc DB, không dùng user cache.
    const payer = await this.userRepository.findOneById(user._id, {
      select: ['welcomeDiscountRemaining', 'welcomeDiscountEnabled'],
    });
    let welcomeRemaining = payer?.welcomeDiscountEnabled ? payer.welcomeDiscountRemaining ?? 0 : 0;
    let welcomeDiscount = new Big(0);
    let welcomeDiscountOrders = 0;

    for (const order of orders) {
      if (order.status !== OrderStatus.Pending) {
        result.push({
          orderId: order._id,
          storeName: order.store?.name,
          message: 'Order is not pending - can not pay',
        });
      }

      if (order.isPaid) {
        result.push({
          orderId: order._id,
          storeName: order.store?.name,
          message: 'Order is already paid',
        });
      } else {
        const discount = welcomeRemaining > 0 && order.total > 0 ? Math.min(WELCOME_DISCOUNT_AMOUNT, order.total) : 0;

        if (discount > 0) {
          welcomeRemaining -= 1;
          welcomeDiscountOrders += 1;
          welcomeDiscount = welcomeDiscount.add(discount);
        }

        result.push({
          orderId: order._id,
          storeName: order.store?.name,
          total: order.total,
          ...(discount > 0 && { discount }),
        });

        totalAmount = totalAmount.add(order.total);
      }
    }

    return {
      subtotal: totalAmount.toNumber(),
      welcomeDiscount: welcomeDiscount.toNumber(),
      welcomeDiscountOrders,
      welcomeDiscountRemaining: welcomeRemaining,
      totalAmount: totalAmount.minus(welcomeDiscount).toNumber(),
      orders: result,
    };
  }

  async payOrders(payOrdersDto: PayOrdersDto, user: UserDocument) {
    const paymentSummary = await this.calculateOrdersPayment(payOrdersDto, user);

    const orderIds = paymentSummary.orders
      .filter((order) => order.total && order.total > 0)
      .map((order) => order.orderId);

    if (paymentSummary.totalAmount > user.balance) {
      throw new BadRequestException('Insufficient balance');
    }

    const welcomeDiscounts = paymentSummary.orders
      .filter((order) => order.discount && order.total && order.total > 0)
      .map((order) => ({ orderId: order.orderId, amount: order.discount! }));

    const transaction = await this.transactionService.payOrders(
      orderIds,
      new Big(paymentSummary.totalAmount),
      user,
      welcomeDiscounts,
    );

    // Telegram payment notification — chỉ tính đơn chứa >=1 product trong cấu hình `paid_notify_product_ids`
    // (SuperAdmin, Tools > Settings). Rỗng/không set = thông báo mọi đơn như trước (hành vi cũ).
    const paidOrders = await this.orderRepository.findAll(
      { _id: { $in: orderIds } },
      { select: ['lineItemIds', 'quantity'] },
    );

    const notifyProductIds = await this.systemConfigService.get<string[]>(PAID_NOTIFY_PRODUCT_IDS_KEY, []);
    let notifiableOrderIds = new Set(orderIds.map(String));

    if (notifyProductIds && notifyProductIds.length > 0) {
      const lineItemIds = [...new Set(paidOrders.flatMap((order) => order.lineItemIds ?? []))];
      const lineItems = await this.lineItemRepository.findAll({ _id: { $in: lineItemIds } }, { select: ['productId'] });
      const productIdByLineItemId = new Map(lineItems.map((li) => [String(li._id), String(li.productId)]));
      const notifySet = new Set(notifyProductIds.map(String));

      notifiableOrderIds = new Set(
        paidOrders
          .filter((order) =>
            (order.lineItemIds ?? []).some((lineItemId) =>
              notifySet.has(productIdByLineItemId.get(String(lineItemId)) ?? ''),
            ),
          )
          .map((order) => String(order._id)),
      );
    }

    if (notifiableOrderIds.size > 0) {
      const notifiableOrders = paidOrders.filter((order) => notifiableOrderIds.has(String(order._id)));
      const notifiedAmount = paymentSummary.orders
        .filter((order) => notifiableOrderIds.has(String(order.orderId)))
        .reduce((sum, order) => sum + (order.total || 0), 0);
      const totalItems = notifiableOrders.reduce((sum, order) => sum + (order.lineItemIds?.length || 0), 0);
      const totalQuantity = notifiableOrders.reduce((sum, order) => sum + (order.quantity || 0), 0);

      const paymentMessage =
        `💰 Payment Successful\n` +
        `- Seller: ${user.email}\n` +
        `- Amount: $${notifiedAmount}\n` +
        `- Orders: ${notifiableOrders.length}\n` +
        `- Items: ${totalItems}\n` +
        `- Quantity: ${totalQuantity}\n` +
        `- Time: ${dayjs().tz('Asia/Ho_Chi_Minh').format('DD/MM/YYYY HH:mm:ss')}\n`;

      try {
        await axios.post(`https://api.telegram.org/bot${this.configService.telegram.botToken}/sendMessage`, {
          chat_id: this.configService.telegram.notificationChannelId,
          text: paymentMessage,
        });
      } catch {
        // Non-critical, don't block payment response
      }
    }

    return {
      totalAmount: paymentSummary.totalAmount,
      orders: paymentSummary.orders,
      transaction,
    };
  }

  async updateStatus(id: string, status: OrderStatus, user: UserDocument): Promise<OrderDocument> {
    const order = await this.orderRepository.findOneById(id);

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.status === OrderStatus.Completed) {
      throw new BadRequestException('Order is already done');
    }

    if (order.status === OrderStatus.Canceled) {
      throw new BadRequestException('Order is already canceled');
    }

    const newLog: OrderLog = { status, updatedById: user._id, date: new Date(), statusChanged: true };
    const updatedOrder = await this.orderRepository.findOneByIdAndUpdate(id, {
      status,
      $push: { logs: newLog },
    });

    return updatedOrder!;
  }

  async updateSellerNote(id: string, updateNoteDto: UpdateNoteDto, user: UserDocument): Promise<OrderDocument> {
    const { note } = updateNoteDto;
    const order = await this.orderRepository.findOneByIdAndUpdate(id, {
      sellerNote: note,
      $push: {
        logs: {
          status: 'Seller Note',
          date: new Date(),
          message: note,
          statusChanged: false,
          updatedById: user._id,
          hidden: true,
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async updateSystemNote(id: string, updateNoteDto: UpdateNoteDto, user: UserDocument): Promise<OrderDocument> {
    const { note } = updateNoteDto;
    const order = await this.orderRepository.findOneByIdAndUpdate(id, {
      systemNote: note,
      $push: {
        logs: {
          status: 'System Note',
          date: new Date(),
          message: note,
          statusChanged: false,
          updatedById: user._id,
          hidden: true,
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async updateTracking(
    id: string,
    updateOrderTrackingDto: UpdateOrderTrackingDto,
    user: UserDocument,
  ): Promise<boolean> {
    const updatableStatuses = [
      OrderStatus.Pending,
      OrderStatus.Processing,
      OrderStatus.InProduction,
      OrderStatus.ShipOut,
      OrderStatus.ShipmentReceived,
      OrderStatus.Manifest,
      OrderStatus.USArrival,
      OrderStatus.CarrierReceived,
    ];

    const { trackingNumber, shippingLabelUrl, carrierCode } = updateOrderTrackingDto;

    const order = await this.orderRepository.findOne({ _id: id }, { select: ['_id', 'status', 'shippingType'] });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (!updatableStatuses.includes(order.status)) {
      throw new BadRequestException('Order status is not able to update tracking');
    }

    if (order.shippingType !== ShippingType.Normal && order.shippingType !== ShippingType.Label) {
      throw new BadRequestException('Shipping type is not supported');
    }

    // shippingLabelUrl không còn bắt buộc cho đơn SBS (Normal) — seller có thể bổ sung sau.
    await this.orderRepository.updateOne(
      { _id: id },
      {
        tracking: { trackingNumber, shippingLabelUrl, carrierCode },
        $push: {
          logs: {
            date: new Date(),
            message: `Update tracking to ${trackingNumber}`,
            statusChanged: false,
            updatedById: user._id,
            hidden: true,
            actionType: 'UpdateTracking',
          },
        },
      },
    );

    return true;
  }

  // Admin
  // eslint-disable-next-line sonarjs/cognitive-complexity
  async sendSingleOrderToProvider(order: FulfillableOrder, user: UserDocument): Promise<unknown> {
    let providerOrderId;

    try {
      // if (order.provider?.code === ProviderCode.BEEFUN) {
      //   providerOrderId = await this.beefunService.createSingleOrderCsv(order);
      // } else
      // eslint-disable-next-line unicorn/prefer-switch
      if (order.provider?.code === ProviderCode.FLASHSHIP) {
        providerOrderId = await this.flashshipService.createNewOrder(order);
      } else if (order.provider?.code === ProviderCode.BURGERPRINTS) {
        providerOrderId = await this.burgerPrintsService.createNewOrder(order);
      } else if (order.provider?.code === ProviderCode.PRINTCARE) {
        providerOrderId = await this.printcareService.createNewOrder(order);
      } else if (order.provider?.code === ProviderCode.ONOS) {
        providerOrderId = await this.onosPodService.createNewOrder(order);
      } else if (order.provider?.code === ProviderCode.GEARMENT) {
        providerOrderId = await this.gearmentService.createNewOrder(order);
      } else if (order.provider?.code === ProviderCode.MERCHIZE) {
        providerOrderId = await this.merchizeService.createNewOrder(order);
      } else if (order.provider?.code === ProviderCode.CUSTOMCAT) {
        providerOrderId = await this.customCatService.createNewOrder(order);
      } else if (order.provider?.code === ProviderCode.DreamShip) {
        providerOrderId = await this.dreamshipService.createNewOrder(order);
      } else if (order.provider?.code === ProviderCode.PrinteesHub) {
        providerOrderId = await printeesLimiter(() => this.printeesService.createBulkNewOrder(order));
      } else if (order.provider?.code === ProviderCode.HASAPRINT || order.provider?.code === ProviderCode.HubFulfill) {
        const variantIds = order.lineItems?.map((item) => item.variantId);
        const variants = await this.productVariantRepository.findAll(
          {
            _id: variantIds,
          },
          {
            select: ['stockQuantity', 'options'],
          },
        );

        const messages: string[] = [];

        for (const variant of variants) {
          const lineItem = order.lineItems?.find((item) => item.variantId === variant._id);

          if (variant.stockQuantity! < lineItem!.quantity) {
            messages.push(`Variant ${variant.options.join(' / ')} is out of stock`);
          }
        }

        if (messages.length > 0) {
          throw new BadRequestException(messages.join(', '));
        }

        if (order.provider.code === ProviderCode.HASAPRINT) {
          providerOrderId = await this.usFulfillService.createNewOrder(order);
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        } else if (order.provider.code === ProviderCode.HubFulfill) {
          providerOrderId = await this.hubFulfillService.createNewOrder(order);
        } else {
          throw new BadRequestException('Provider is not yet supported');
        }

        const bulkWriteOps = [];

        for (const lineItem of order.lineItems!) {
          bulkWriteOps.push({
            updateOne: {
              filter: {
                _id: lineItem.variantId,
                deletedAt: {
                  $exists: false,
                },
              },
              update: {
                $inc: {
                  stockQuantity: -lineItem.quantity,
                },
              },
            },
          });
        }

        await this.productVariantModel.bulkWrite(bulkWriteOps);
      } else {
        throw new BadRequestException('Provider is not yet supported');
      }
    } catch (error) {
      console.log('🚀 ~ OrderService ~ sendSingleOrderToProvider ~ error:', error);

      return {
        code: 400,
        id: order.externalId,
        message: (error as Error).message,
      };
    }

    await this.orderRepository.updateOne(
      { _id: order._id },
      {
        providerOrderId,
        status: OrderStatus.InProduction,
        $push: {
          logs: {
            date: new Date(),
            status: OrderStatus.InProduction,
            statusChanged: true,
            message: 'Sent to provider with Provider Order ID: ' + providerOrderId,
            updatedById: user._id,
            hidden: true,
          },
        },
      },
    );

    return {
      code: 200,
      id: order.externalId,
      message: 'Sent to provider with Provider Order ID: ' + providerOrderId,
    };
  }

  validateProviderSendable(order: OrderDocument): string | undefined {
    if (order.status !== OrderStatus.Processing) {
      return 'Order is not processing';
    }

    // Soát đơn: đơn đang bị đánh dấu cần sửa tay / chờ khách sửa design thì không được đẩy in.
    if (
      order.reviewStatus === OrderReviewStatus.ManualFix ||
      order.reviewStatus === OrderReviewStatus.WaitingDesign
    ) {
      return 'Order is flagged in review (manual fix / waiting design)';
    }

    if (!order.isPaid) {
      return 'Order is not paid';
    }

    if (order.provider?.status !== Status.Active) {
      return 'Provider is not active';
    }

    if (order.providerOrderId) {
      return 'Already sent to provider';
    }
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async sendToProvider(sendToProviderDto: SendToProviderDto, user: UserDocument): Promise<IdMessageDto[]> {
    const limit = pLimit(10);

    const orderIds = sendToProviderDto.orderIds;

    const filterQuery: FilterQuery<OrderEntity> = {
      _id: { $in: orderIds },
      // Partner test orders never reach real factory APIs
      partnerEnv: { $ne: 'test' },
    };

    if ((user.role?.name !== RoleType.Admin && user.role?.name !== RoleType.SuperAdmin)) {
      filterQuery.userId = user._id;
    }

    const orders = await this.orderRepository.findAll(filterQuery, {
      populate: [
        {
          path: 'lineItems',
          populate: [
            {
              path: 'frontArtwork',
              select: ['url', 'isGoogleDrive'],
            },
            {
              path: 'backArtwork',
              select: ['url', 'isGoogleDrive'],
            },
            {
              path: 'leftArtwork',
              select: ['url', 'isGoogleDrive'],
            },
            {
              path: 'rightArtwork',
              select: ['url', 'isGoogleDrive'],
            },
            {
              path: 'mockups',
              select: ['url', 'isGoogleDrive', 'isTiktok'],
            },
          ],
        },
        {
          path: 'labelFile',
          select: ['url', 'isGoogleDrive'],
        },
        {
          path: 'provider',
          select: ['name', 'code', 'status'],
        },
      ],
    });

    orders.map((order) => {
      order.lineItems!.map((lineItem) => {
        if (lineItem.frontArtwork) {
          parseUrls(lineItem.frontArtwork);
        }

        if (lineItem.backArtwork) {
          parseUrls(lineItem.backArtwork);
        }

        if (lineItem.leftArtwork) {
          parseUrls(lineItem.leftArtwork);
        }

        if (lineItem.rightArtwork) {
          parseUrls(lineItem.rightArtwork);
        }

        if (lineItem.mockups) {
          for (const mockup of lineItem.mockups) {
            parseUrls(mockup);
          }
        }
      });

      if (order.labelFile) {
        parseUrls(order.labelFile);
      }
    });

    //validateProviderSendable

    const errorOrders: IdMessageDto[] = [];

    const validOrders = orders.filter((order) => {
      const err = this.validateProviderSendable(order);

      if (err) {
        errorOrders.push({
          code: 400,
          id: order.externalId,
          message: err,
        });

        return false;
      }

      return !err;
    });

    let results: IdMessageDto[] = [];

    const promises = validOrders.map((order) =>
      limit(async () => {
        const result = await this.sendSingleOrderToProvider(order as FulfillableOrder, user);

        results.push(result as IdMessageDto);
      }),
    );

    await Promise.all(promises);

    results = [...errorOrders, ...results].flat();

    return results;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async manualSendToProvider(manualSendToProviderDto: ManualSendToProviderDto, user: UserDocument): Promise<boolean> {
    const orderId = manualSendToProviderDto.orderId;
    console.log('🚀 ~ OrderService ~ manualSendToProvider ~ orderId:', orderId);

    const order = await this.orderRepository.findOne(
      { _id: orderId },
      {
        populate: [
          {
            path: 'provider',
            select: ['name', 'code', 'status'],
          },
        ],
      },
    );

    if (!order) {
      throw new BadRequestException(`Order ${orderId} not found`);
    }

    const err = this.validateProviderSendable(order);

    if (err) {
      throw new BadRequestException(err);
    }

    await this.orderRepository.updateOne(
      { _id: order._id },
      {
        providerOrderId: manualSendToProviderDto.providerOrderId,
        status: OrderStatus.InProduction,
        $push: {
          logs: {
            date: new Date(),
            status: OrderStatus.InProduction,
            statusChanged: true,
            message: 'Manual sent to provider with Provider Order ID: ' + manualSendToProviderDto.providerOrderId,
            updatedById: user._id,
            hidden: true,
          },
        },
      },
    );

    return true;
  }

  async sendSingleToStockProvider(order: FulfillableOrder, user: UserDocument): Promise<IdMessageDto> {
    try {
      const variantIds = order.lineItems?.map((item) => item.variantId);
      const variants = await this.productVariantRepository.findAll(
        {
          _id: variantIds,
        },
        {
          select: ['stockQuantity', 'options'],
        },
      );

      const messages: string[] = [];

      for (const variant of variants) {
        const lineItem = order.lineItems?.find((item) => item.variantId === variant._id);

        if (variant.stockQuantity! < lineItem!.quantity) {
          messages.push(`Variant ${variant.options.join(' / ')} is out of stock`);
        }
      }

      if (messages.length > 0) {
        throw new BadRequestException(messages.join(', '));
      }

      const bulkWriteOps = [];

      for (const lineItem of order.lineItems!) {
        bulkWriteOps.push({
          updateOne: {
            filter: {
              _id: lineItem.variantId,
              deletedAt: {
                $exists: false,
              },
            },
            update: {
              $inc: {
                stockQuantity: -lineItem.quantity,
              },
            },
          },
        });
      }

      await this.productVariantModel.bulkWrite(bulkWriteOps);

      await this.orderRepository.updateOne(
        { _id: order._id },
        {
          status: OrderStatus.InProduction,
          $push: {
            logs: {
              date: new Date(),
              status: OrderStatus.InProduction,
              statusChanged: true,
              message: 'Manual sent to stock provider',
              updatedById: user._id,
              hidden: true,
            },
          },
        },
      );

      return {
        code: 200,
        id: order.externalId,
        message: 'Manual sent to stock provider',
      };
    } catch (error) {
      console.log('🚀 ~ OrderService ~ sendSingleOrderToProvider ~ error:', error);

      return {
        code: 400,
        id: order.externalId,
        message: (error as Error).message,
      };
    }
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async bulkSendToStockProvider(sendToProviderDto: SendToProviderDto, user: UserDocument): Promise<IdMessageDto[]> {
    const limit = pLimit(10);

    const stockProviders = await this.providerRepository.findAll(
      {
        type: ProviderType.Stock,
      },
      {
        select: ['_id'],
      },
    );

    const orderIds = sendToProviderDto.orderIds;
    console.log('🚀 ~ OrderService ~ sendToProvider ~ orderIds:', orderIds);

    const filterQuery: FilterQuery<OrderEntity> = {
      _id: { $in: orderIds },
      providerId: { $in: stockProviders.map((p) => p._id) },
      // Partner test orders never reach real factory APIs
      partnerEnv: { $ne: 'test' },
    };

    if ((user.role?.name !== RoleType.Admin && user.role?.name !== RoleType.SuperAdmin)) {
      filterQuery.userId = user._id;
    }

    const orders = await this.orderRepository.findAll(filterQuery, {
      populate: [
        {
          path: 'lineItems',
          populate: [
            {
              path: 'frontArtwork',
              select: ['url', 'isGoogleDrive'],
            },
            {
              path: 'backArtwork',
              select: ['url', 'isGoogleDrive'],
            },
            {
              path: 'leftArtwork',
              select: ['url', 'isGoogleDrive'],
            },
            {
              path: 'rightArtwork',
              select: ['url', 'isGoogleDrive'],
            },
            {
              path: 'mockups',
              select: ['url', 'isGoogleDrive', 'isTiktok'],
            },
          ],
        },
        {
          path: 'labelFile',
          select: ['url', 'isGoogleDrive'],
        },
        {
          path: 'provider',
          select: ['name', 'code', 'status'],
        },
      ],
    });

    //validateProviderSendable

    const errorOrders: IdMessageDto[] = [];

    const validOrders = orders.filter((order) => {
      const err = this.validateProviderSendable(order);

      if (err) {
        errorOrders.push({
          code: 400,
          id: order.externalId,
          message: err,
        });

        return false;
      }

      return !err;
    });

    let results: IdMessageDto[] = [];

    const promises = validOrders.map((order) =>
      limit(async () => {
        const result = await this.sendSingleToStockProvider(order as FulfillableOrder, user);

        results.push(result);
      }),
    );

    await Promise.all(promises);

    results = [...errorOrders, ...results].flat();

    return results;
  }

  async refundOrder(
    order: FulfillableOrder,
    user: UserDocument,
    refundPercentage?: number,
    refundAmount?: number,
    refundNote?: string,
  ): Promise<string> {
    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      if (
        // order.status !== OrderStatus.Canceled &&
        order.status !== OrderStatus.Processing &&
        order.status !== OrderStatus.InProduction &&
        order.status !== OrderStatus.ShipOut &&
        order.status !== OrderStatus.Manifest &&
        order.status !== OrderStatus.CarrierReceived &&
        order.status !== OrderStatus.Delivered
      ) {
        throw new BadRequestException(`Order ${order.code} is not processing - can't refund`);
      }

      if (!order.isPaid) {
        throw new BadRequestException(`Order ${order.code} is not paid`);
      }

      let totalRefundAmount = 0;
      // Số tiền seller thực trả (đã trừ ưu đãi chào mừng) — không hoàn quá số này
      const paidAmount = new Big(order.total).minus(order.welcomeDiscount ?? 0).toNumber();

      if (refundAmount) {
        totalRefundAmount = refundAmount;
        refundPercentage = undefined;
      } else if (refundPercentage) {
        totalRefundAmount = Number(new Big(paidAmount).mul(refundPercentage).div(100).toNumber().toFixed(2));
      }

      console.log('🚀 ~ OrderService ~ totalRefundAmount:', totalRefundAmount);

      if (totalRefundAmount > paidAmount) {
        throw new BadRequestException('Error: Refund amount is greater than the amount paid for this order');
      }

      if (order.provider?.type === ProviderType.Stock && order.status === OrderStatus.InProduction) {
        const orderWithLineItems = await this.orderRepository.findOne(
          { _id: order._id },
          {
            populate: {
              path: 'lineItems',
            },
          },
        );

        const bulkWriteOps = orderWithLineItems!.lineItems!.map((lineItem) => ({
          updateOne: {
            filter: { _id: lineItem.variantId },
            update: { $inc: { stockQuantity: lineItem.quantity } },
          },
        }));

        await this.productVariantModel.bulkWrite(bulkWriteOps, { session });
      }

      const cancelCode = myNanoid(4);

      await this.orderRepository.updateOne(
        { _id: order._id },
        {
          $set: {
            status: OrderStatus.Refunded,
            cancelCode,
            refundPercentage,
            refundAmount: totalRefundAmount,
            refundNote,
          },
          $push: {
            logs: {
              date: new Date(),
              status: OrderStatus.Refunded,
              statusChanged: true,
              // eslint-disable-next-line sonarjs/no-nested-template-literals
              message: `Refunded ${totalRefundAmount} ${refundPercentage ? `(${refundPercentage}%)` : ''}`,
              updatedById: user._id,
              hidden: true,
            },
          },
        },
        { session },
      );

      const targetUser = await this.userRepository.findOne({ _id: order.userId });

      if (!targetUser) {
        throw new BadRequestException('User not found');
      }

      const newTransaction: TransactionEntity = {
        code: genCode(),
        amount: totalRefundAmount,
        balanceBefore: targetUser.balance,
        balanceAfter: new Big(targetUser.balance).add(totalRefundAmount).toNumber(),
        status: TransactionStatus.Completed,
        type: TransactionType.Refund,
        method: TransactionMethod.Wallet,
        userId: targetUser._id,
        processById: user._id,
        systemNote: `Refunded ${user.email} : ${order.total}`,
        referenceIds: [order._id],
      };

      await this.transactionRepository.create(newTransaction, { session });

      await this.userRepository.adjustMoney(
        targetUser._id,
        { balance: totalRefundAmount, totalSpent: -totalRefundAmount },
        { session },
      );

      await this.userRepository.updateOne(
        { _id: targetUser._id },
        {
          $push: {
            logs: {
              date: new Date(),
              status: OrderStatus.Refunded,
              statusChanged: true,
              message: `Refunded ${targetUser.email} : ${totalRefundAmount}`,
              updatedById: user._id,
              hidden: true,
            },
          },
        },
        { session },
      );

      await this.userService.deleteUserInfoCache(targetUser._id);

      await session.commitTransaction();

      return 'Refund successfully';
    } catch (error) {
      await session.abortTransaction();
      console.error('Refund transaction failed:', error); // Log the error for debugging

      throw new BadRequestException(`Failed to refund order: ${order.code}`);
    }
  }

  async adminCancelOrders(cancelOrdersDto: CancelOrdersDto, user: UserDocument): Promise<string[]> {
    const { orderIds, refund, note, refundAmount, refundPercentage } = cancelOrdersDto;

    const filterQuery: FilterQuery<OrderEntity> = {
      _id: { $in: orderIds },
      // Partner test orders are not cancellable from admin UI
      partnerEnv: { $ne: 'test' },
      status: {
        $in: [
          OrderStatus.Pending,
          OrderStatus.Processing,
          OrderStatus.Canceled,
          OrderStatus.InProduction,
          OrderStatus.ShipOut,
          OrderStatus.Manifest,
          OrderStatus.USArrival,
          OrderStatus.CarrierReceived,
          OrderStatus.Delivered,
        ],
      },
    };

    if (!isAdminRole(user) && user.role?.name !== RoleType.Manager) {
      filterQuery.userId = user._id;
    }

    const orders: FulfillableOrder[] = await this.orderRepository.raw([
      { $match: filterQuery },
      {
        $project: {
          _id: 1,
          code: 1,
          externalId: 1,
          userId: 1,
          status: 1,
          isPaid: 1,
          providerId: 1,
          total: 1,
          'tracking.trackingNumber': 1,
        },
      },
      {
        $lookup: {
          from: 'providers',
          localField: 'providerId',
          foreignField: '_id',
          as: 'provider',
          pipeline: [
            {
              $project: {
                name: 1,
                type: 1,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: '$provider',
          preserveNullAndEmptyArrays: true,
        },
      },
    ]);

    if (refund) {
      if (!refundPercentage && !refundAmount) {
        throw new BadRequestException('Refund percentage or amount is required');
      }

      if (!note) {
        throw new BadRequestException('Note is required');
      }

      const refundPromises = orders
        .filter((order) => order.isPaid)
        .map((order) => this.refundOrder(order, user, refundPercentage, refundAmount, note));
      await Promise.all(refundPromises);

      return ['Refund orders successfully'];
    }

    const now = new Date();

    try {
      const cancelPromises = orders.map((order) => {
        const cancelCode = myNanoid(4);

        return this.orderRepository.updateOne(
          { _id: order._id },
          {
            $set: {
              status: OrderStatus.Canceled,
              cancelCode,
            },
            $push: {
              logs: {
                date: now,
                status: OrderStatus.Canceled,
                statusChanged: true,
                message: 'Canceled',
                updatedById: user._id,
                hidden: true,
              },
            },
          },
        );
      });

      await Promise.all(cancelPromises);

      await Promise.all(
        // eslint-disable-next-line @typescript-eslint/require-await
        orders.map(async (order) => {
          const notificationMessage =
            `Order Cancelled:\n` +
            `- Order Code: ${order.code}\n` +
            `- Total Price: ${order.total}\n` +
            `- Cancelled By: ${user.email}\n` +
            `- External ID: ${order.externalId}\n` +
            `- Details: ${this.configService.webUrl}/orders/list?idOrderDetail=${order._id}\n`;

          return this.amqpConnection.publish(
            process.env.RABBITMQ_MAIN_EXCHANGE!,
            process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
            {
              userId: order.userId,
              message: notificationMessage,
            },
          );
        }),
      );

      return ['Cancel orders successfully'];
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
  }
  // Cancel orders

  async cancelOrders(cancelOrdersDto: CancelOrdersDto, user: UserDocument): Promise<string[]> {
    const orderIds = cancelOrdersDto.orderIds;

    const filterQuery: FilterQuery<OrderEntity> = {
      _id: { $in: orderIds },
      // Partner test orders are not cancellable from web UI
      partnerEnv: { $ne: 'test' },
      status: OrderStatus.Pending,
      isPaid: false,
    };

    if ((user.role?.name !== RoleType.Admin && user.role?.name !== RoleType.SuperAdmin)) {
      filterQuery.userId = user._id;
    }

    const orders: FulfillableOrder[] = await this.orderRepository.findAll(filterQuery, {
      select: {
        _id: 1,
        code: 1,
        externalId: 1,
        userId: 1,
        status: 1,
        isPaid: 1,
      },
    });

    if (orders.length !== orderIds.length) {
      throw new BadRequestException('Some orders not found');
    }

    const now = new Date();

    try {
      const cancelPromises = orders.map((order) =>
        this.orderRepository.updateOne(
          { _id: order._id },
          {
            $set: {
              status: OrderStatus.Canceled,
              cancelCode: myNanoid(4),
            },
            $push: {
              logs: {
                date: now,
                status: OrderStatus.Canceled,
                statusChanged: true,
                message: 'Canceled',
                updatedById: user._id,
                hidden: true,
              },
            },
          },
        ),
      );

      await Promise.all(cancelPromises);

      await Promise.all(
        // eslint-disable-next-line @typescript-eslint/require-await
        orders.map(async (order) => {
          const notificationMessage =
            `Order Cancelled:\n` +
            `- Order Code: ${order.code}\n` +
            `- Total Price: ${order.total}\n` +
            `- Cancelled By: ${user.email}\n` +
            `- External ID: ${order.externalId}\n` +
            `- Details: ${this.configService.webUrl}/orders/list?idOrderDetail=${order._id}\n`;

          return this.amqpConnection.publish(
            process.env.RABBITMQ_MAIN_EXCHANGE!,
            process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
            {
              userId: order.userId,
              message: notificationMessage,
            },
          );
        }),
      );

      return ['Cancel orders successfully'];
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
  }

  matchProduct(
    provider: ProviderDocument,
    product: ProductDocument,
    variant: ProductVariantDocument,
    lineItem: CreateLineItemDto,
    lineItemSubTotal: number,
    lineItemTotal: number,
    variantPrice: number,
    shippingFee: number,
    providerPrice?: number,
    expeditedFee?: number,
  ) {
    return {
      productId: product._id,
      variantId: variant._id,
      quantity: lineItem.quantity,
      frontArtworkId: lineItem.frontArtworkId,
      backArtworkId: lineItem.backArtworkId,
      leftArtworkId: lineItem.leftArtworkId,
      rightArtworkId: lineItem.rightArtworkId,
      collarArtworkId: lineItem.collarArtworkId,
      mockupIds: lineItem.mockupIds,
      subTotal: lineItemSubTotal,
      basePrice: variantPrice,
      providerPrice,
      total: lineItemTotal,
      shippingFee,
      // extraItemShippingFee: lineItem.extraItemShippingFee,
      expeditedFee,
      productTitle: product.title,
      productCode: product.code,
      variantCode: variant.code,
      variantSku: variant.sku, // SKU public
      providerSku: variant.providerSku, // factory SKU (ẩn, gửi provider)
      providerCode: provider.code,
      optionNames: product.optionNames,
      options: variant.options,
      variantLabel: variant.options.join(' / '),
      // sellerNote: newItem.sellerNote,
    };
  }

  async bulkMatchOrder(matchOrderDtos: MatchOrderDto[], user: UserDocument): Promise<string> {
    try {
      const promise = matchOrderDtos.map(async (matchOrderDto) => this.matchOrder(matchOrderDto, user));
      await Promise.all(promise);

      return 'Bulk order matched successfully';
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      throw new BadRequestException(error.message);
    }
  }

  async duplicateOrder(duplicateOrderDto: DuplicateOrderDto, user: UserDocument): Promise<OrderDocument> {
    const order = await this.orderRepository.findOneById(duplicateOrderDto.orderId);
    let duplicateLineItemIds: string[] = [];
    let newOrder: OrderDocument;

    if (order) {
      const existExternalId = await this.orderRepository.exists({
        externalId: duplicateOrderDto.externalId,
      });

      if (!existExternalId) {
        const session = await this.connection.startSession();
        session.startTransaction();

        try {
          const orderCode = await this.generateOrderCode(user, session);
          newOrder = await this.orderRepository.create(
            {
              ...order,
              _id: myId(),
              code: orderCode,
              status: OrderStatus.Pending,
              lineItemIds: [],
              externalId: duplicateOrderDto.externalId,
            },
            {
              session,
            },
          );

          const lineItems = await this.lineItemRepository.findAll({
            _id: { $in: order.lineItemIds },
          });

          const newLineItemsEntity = lineItems.map((lineItem, index) => ({
            ...lineItem,
            _id: myId(),
            orderId: newOrder._id,
            barcode: `${BarcodePrefix.Order}${orderCode}-${index + 1}`,
          }));

          const newLineItems = await this.lineItemRepository.createMany(newLineItemsEntity, {
            session,
          });

          duplicateLineItemIds = newLineItems.map((item) => item._id);

          await this.orderRepository.updateOne(
            { _id: newOrder._id },
            { lineItemIds: duplicateLineItemIds },
            { session },
          );

          await session.commitTransaction();
        } catch (error) {
          console.log(error);
          await session.abortTransaction();

          throw new BadRequestException(error);
        } finally {
          await session.endSession();
        }

        return await this.matchOrder(
          {
            orderId: newOrder._id,
            lineItems: duplicateOrderDto.lineItems.map((item, index) => ({
              ...item,
              lineItemId: duplicateLineItemIds[index],
            })),
          },
          user,
        );
      }

      throw new BadRequestException('Duplicate external id');
    }

    throw new NotFoundException('Order not found');
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async matchOrder(matchOrderDto: MatchOrderDto, user: UserDocument): Promise<OrderDocument> {
    const orderId = matchOrderDto.orderId;
    const lineItems = matchOrderDto.lineItems;
    const variantIds = lineItems.map((lineItem) => lineItem.variantId);

    const lineItemIds = lineItems.map((lineItem) => lineItem.lineItemId);

    let filterOrder = { _id: orderId } as FilterQuery<OrderEntity>;

    if ((user.role?.name !== RoleType.Admin && user.role?.name !== RoleType.SuperAdmin)) {
      filterOrder = {
        ...filterOrder,
        userId: user._id,
      };
    }

    const existingOrder = await this.orderRepository.findOne(filterOrder);

    if (!existingOrder) {
      throw new BadRequestException(`Order not found, please make sure you're owner of this order`);
    }

    if (existingOrder.status !== OrderStatus.Pending) {
      throw new BadRequestException('Order status must be `Pending` for editing');
    }

    const existingVariants = await this.productVariantRepository.findAll({
      _id: { $in: variantIds },
    });

    if (existingVariants.length !== new Set(variantIds).size) {
      throw new BadRequestException('Some variants not found');
    }

    this.checkUniqueProvider(existingVariants);

    // Resolve pricing for the order owner: apply price group / customer override prices
    try {
      const resolvedPrices = await this.pricingService.resolvePrices(existingOrder.userId.toString(), variantIds);
      for (const rp of resolvedPrices) {
        const variant = existingVariants.find((v) => v._id.toString() === rp.variantId || v._id === rp.variantId);
        if (variant && rp.source !== 'default') {
          variant.price = rp.price;
          if (rp.shippingFee !== undefined) variant.shippingFee = rp.shippingFee;
          if (rp.extraItemFee !== undefined) variant.extraItemFee = rp.extraItemFee;
        }
      }
    } catch {
      // Fallback to default prices if pricing service fails
    }

    const productIds = existingVariants.map((v) => v.productId);

    const products = await this.productRepository.findAll({ _id: { $in: productIds } });

    const providerIds = existingVariants.map((v) => v.providerId);

    const providers = await this.providerRepository.findAll({ _id: { $in: providerIds } });

    const filterLineItems = { _id: { $in: lineItemIds }, orderId } as FilterQuery<LineItemEntity>;

    if ((user.role?.name !== RoleType.Admin && user.role?.name !== RoleType.SuperAdmin)) {
      filterLineItems.userId = user._id;
    }

    const existingLineItems = await this.lineItemRepository.findAll(filterLineItems);

    if (existingLineItems.length !== lineItemIds.length) {
      throw new BadRequestException('Some line items not found');
    }

    let orderSubTotal = new Big(0);

    for (const [index, lineItem] of existingLineItems.entries()) {
      const currentVariantId = variantIds[index];
      const variant = existingVariants.find((v) => v._id === currentVariantId) as ProductVariantDocument;

      const product = products.find((p) => p._id === variant.productId) as ProductDocument;

      const provider = providers.find((p) => p._id === variant.providerId) as ProviderDocument;

      const updateLineItem = lineItems.find((l) => l.lineItemId === lineItem._id);

      const lineItemSubTotal = new Big(variant.price).mul(updateLineItem!.quantity);
      const lineItemTotal = lineItemSubTotal;
      orderSubTotal = orderSubTotal.add(lineItemTotal);

      const side = variant.options.find((i: string) => i.trim().toLowerCase().includes('side')) as string;

      if (provider.code === ProviderCode.ONOS && updateLineItem!.mockupIds.length !== 1) {
        throw new BadRequestException(`This provider only supports 1 mockup for order item ${lineItem._id}`);
      }

      if (side) {
        if (side.includes('2')) {
          if (!updateLineItem?.frontArtworkId || !updateLineItem.backArtworkId) {
            throw new BadRequestException(`Please select 2 side artwork for order item ${lineItem._id}`);
          }

          if (provider.code === ProviderCode.FLASHSHIP && updateLineItem.mockupIds.length < 2) {
            throw new BadRequestException(`Please select 2 mockup for order item ${lineItem._id}`);
          }

          // if (updateLineItem.mockupIds.length < 2) {
          //   throw new BadRequestException(`Please select 2 mockup for order item ${lineItem._id}`);
          // }
        } else if (side.includes('1')) {
          if (updateLineItem?.frontArtworkId && updateLineItem.backArtworkId) {
            throw new BadRequestException(`Please select only one side artwork for order item ${lineItem._id}`);
          }

          if (provider.code === ProviderCode.FLASHSHIP && updateLineItem!.mockupIds.length === 0) {
            throw new BadRequestException(`Please select least 1 mockup for order item ${lineItem._id}`);
          }
        } else {
          if (updateLineItem?.frontArtworkId || updateLineItem?.backArtworkId) {
            throw new BadRequestException(`Please delete artwork for order item ${lineItem._id}`);
          }
        }
      }

      if (updateLineItem && updateLineItem.mockupIds.length > 2) {
        throw new BadRequestException(`Please select max 2 mockup for order item ${lineItem._id}`);
      }

      // eslint-disable-next-line no-await-in-loop
      await this.lineItemRepository.updateOne(
        { _id: lineItem._id },
        {
          $set: {
            ...this.matchProduct(
              provider,
              product,
              variant,
              lineItem,
              lineItemSubTotal.toNumber(),
              lineItemTotal.toNumber(),
              variant.price,
              variant.shippingFee,
              variant.providerPrice,
              0,
            ),
            frontArtworkId: updateLineItem?.frontArtworkId ?? '',
            backArtworkId: updateLineItem?.backArtworkId ?? '',
            leftArtworkId: updateLineItem?.leftArtworkId ?? '',
            rightArtworkId: updateLineItem?.rightArtworkId ?? '',
            collarArtworkId: updateLineItem?.collarArtworkId ?? '',
            mockupIds: updateLineItem?.mockupIds,
          },
        },
      );
    }

    const orderTotal = orderSubTotal.add(existingOrder.labelFileId ? DEFAULT_ORDER_LABEL_FEE : 0);

    return (await this.orderRepository.findOneAndUpdate(
      { _id: orderId },
      {
        total: orderTotal.toNumber(),
        subTotal: orderSubTotal,
        providerId: providers[0]._id,
        $push: {
          logs: {
            date: new Date(),
            statusChanged: false,
            message: 'Order matched by: ' + user.email,
            updatedById: user._id,
          },
        },
      },
    )) as OrderDocument;
  }

  async archiveOrder(archivedOrdersDto: ArchivedOrdersDto): Promise<string> {
    const { orderIds, archived } = archivedOrdersDto;

    try {
      await this.orderRepository.updateMany({ _id: { $in: orderIds } }, { archived });

      return 'Order archived successfully';
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async deleteOrders(deleteOrdersDto: DeleteOrdersDto): Promise<string> {
    const { orderIds } = deleteOrdersDto;

    try {
      const promises = [];

      const orders = await this.orderRepository.findAll({ _id: { $in: orderIds } });

      for (const orderId of orderIds) {
        promises.push(
          this.orderRepository.updateOne(
            { _id: orderId },
            {
              $set: {
                externalId: orders.find((o) => o._id === orderId)!.externalId + '-deleted',
                deletedAt: new Date(),
              },
            },
          ),
        );
      }

      await Promise.all(promises);

      return 'Order deleted successfully';
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  async getTopSellingProducts(statisticOrder: GetTopSellingProductsDto): Promise<GetTopSellingProductsResDto[]> {
    const { from, to, storeId } = statisticOrder;

    const filterQuery: FilterQuery<OrderEntity> = {
      deletedAt: { $exists: false },
      partnerEnv: { $ne: 'test' },
      ...(storeId && { storeId }),
    };

    applyDateFilters(filterQuery, from, to, 'createdAt');

    return await this.orderModel.aggregate([
      {
        $match: filterQuery,
      },
      {
        $lookup: {
          from: 'lineItems',
          localField: 'lineItemIds',
          foreignField: '_id',
          as: 'lineItems',
        },
      },
      { $unwind: '$lineItems' },
      {
        $group: {
          _id: '$lineItems.productId',
          totalItems: { $sum: 1 },
          totalQuantity: { $sum: '$lineItems.quantity' },
          totalRevenue: { $sum: { $multiply: ['$lineItems.quantity', '$lineItems.basePrice'] } },
        },
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $lookup: {
          from: 'categories',
          localField: 'product.categoryId',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: '$category' },
      {
        $lookup: {
          from: 'images',
          let: { firstImageId: { $arrayElemAt: ['$product.imageIds', 0] } },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$firstImageId'] } } },
            { $project: { _id: 0, url: 1, previewUrl: 1 } },
          ],
          as: 'productImage',
        },
      },
      {
        $project: {
          _id: 0,
          productId: '$_id',
          productName: '$product.title',
          categoryName: '$category.name',
          productImage: {
            $ifNull: [{ $arrayElemAt: ['$productImage.previewUrl', 0] }, { $arrayElemAt: ['$productImage.url', 0] }],
          },
          totalItems: 1,
          totalQuantity: 1,
          totalRevenue: 1,
        },
      },
    ]);
  }

  async getOrderCountByProvider(getOrderCountByProviderDto: GetOrderCountByProviderDto): Promise<any[]> {
    const { from, to } = getOrderCountByProviderDto;

    const filterQuery: FilterQuery<OrderEntity> = {
      deletedAt: { $exists: false },
      partnerEnv: { $ne: 'test' },
      // ...(storeId && { storeId }),
    };

    applyDateFilters(filterQuery, from, to, 'createdAt');

    return this.lineItemModel
      .aggregate([
        {
          $match: filterQuery,
        },
        {
          $group: {
            _id: '$providerCode',
            itemCount: { $sum: 1 },
            totalQuantity: { $sum: '$quantity' },
            totalCost: { $sum: '$subTotal' },
          },
        },
        {
          $lookup: {
            from: 'providers',
            localField: '_id',
            foreignField: 'code',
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
            _id: 0,
            providerCode: '$_id',
            itemCount: 1,
            providerName: '$provider.name',
            totalQuantity: 1,
            totalCost: 1,
          },
        },
        {
          $sort: { itemCount: -1 },
        },
      ])
      .exec();
  }

  async getTotalPaidOrdersByDay(getTotalPaidOrdersByDayDto: GetTotalPaidOrdersByDayDto): Promise<any[]> {
    const { storeId, type, groupBy } = getTotalPaidOrdersByDayDto;

    let startDate: Date;
    let endDate: Date;

    switch (type) {
      case OrderStatisticChartType.Week: {
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(endDate.getDate() - endDate.getDay()); // Start of the week (Sunday)
        break;
      }

      case OrderStatisticChartType.Month: {
        endDate = new Date();
        startDate = new Date(endDate.getFullYear(), endDate.getMonth(), 1); // Start of the month
        break;
      }

      case OrderStatisticChartType.ThreeMonth: {
        endDate = new Date();
        startDate = new Date();
        startDate.setMonth(endDate.getMonth() - 3); // Start of the last 3 months
        break;
      }

      case OrderStatisticChartType.Year: {
        endDate = new Date();
        startDate = new Date(endDate.getFullYear(), 0, 1); // Start of the year
        break;
      }

      default: {
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(endDate.getDate() - 30); // Default to the last 30 days
        break;
      }
    }

    // Adjust the groupBy format based on the groupByOption
    let groupByFormat: string;

    switch (groupBy) {
      case OrderStatisticChartGroupBy.Day: {
        groupByFormat = '%Y-%m-%d'; // Group by day
        break;
      }

      case OrderStatisticChartGroupBy.Week: {
        groupByFormat = '%Y-%U'; // Group by week
        break;
      }

      case OrderStatisticChartGroupBy.Month: {
        groupByFormat = '%Y-%m'; // Group by month
        break;
      }

      default: {
        groupByFormat = '%Y-%m-%d'; // Default to grouping by day
        break;
      }
    }

    const groupStage = {
      _id: { $dateToString: { format: groupByFormat, date: '$createdAt' } },
      totalAmount: { $sum: '$total' },
    };

    return this.orderModel.aggregate([
      {
        $match: {
          isPaid: true,
          partnerEnv: { $ne: 'test' },
          createdAt: { $gte: startDate, $lte: endDate },
          ...(storeId && { storeId }),
        },
      },
      {
        $group: groupStage,
      },
      {
        $sort: { _id: 1 },
      },
    ]);
  }

  async refetchTracking(user: UserDocument): Promise<number> {
    const now = new Date();
    const ONE_HOUR_AGO = new Date(now.getTime() - ONE_HOUR);

    // eslint-disable-next-line unicorn/no-await-expression-member
    const trackingLimiter = pLimit(CONCURRENCY_LIMIT);

    const chinaProviders = await this.providerRepository.findAll(
      { country: 'China' },
      {
        select: ['_id'],
      },
    );

    // const stockProviderIds = new Set(
    //   (
    //     await this.providerRepository.findAll(
    //       { type: ProviderType.Stock },
    //       {
    //         select: ['_id'],
    //       },
    //     )
    //   ).map((provider) => provider._id),
    // );

    const chinaProviderIds = chinaProviders.map((provider) => provider._id);

    // Sync tracking cho đơn Pending/Processing/InProduction — áp dụng chung cho mọi provider
    // (không còn phân biệt China/non-China ở câu query; xem thêm gate riêng cho China ở dưới).
    const trackingSyncStatuses = [OrderStatus.Pending, OrderStatus.Processing, OrderStatus.InProduction];

    const toUpdateTrackings = await this.orderRepository.findAll(
      {
        // trackingStatus: {
        //   $in: [TrackingStatus.PickupHeld, TrackingStatus.Returned, TrackingStatus.AdditionalActions],
        // },
        status: {
          $in: trackingSyncStatuses,
        },
        $or: [
          {
            lastFetchedAt: { $lte: ONE_HOUR_AGO },
          },
          {
            lastFetchedAt: { $exists: false },
          },
        ],
        trackingStatus: { $nin: [TrackingStatus.NotFound] }, // TrackingStatus.Returned, TrackingStatus.Delivered
        // trackingStatus: TrackingStatus.Delivered,
        'tracking.trackingNumber': { $exists: true },
        // Partner test orders never trigger real tracking API calls
        partnerEnv: { $ne: 'test' },
      },
      {
        select: [
          'externalId',
          'tracking',
          'trackingStatus',
          'lastFetchedAt',
          'status',
          'providerId',
          'providerOrderId',
        ],
        paging: {
          limit: 10_000,
          skip: 0,
        },
      },
    );
    console.log(
      '🚀 ~ OrderService ~ refetchTracking ~ toUpdateTrackings:',
      toUpdateTrackings.length,
      // toUpdateTrackings,
    );

    // eslint-disable-next-line sonarjs/cognitive-complexity
    const updatePromises = toUpdateTrackings.map((order) =>
      trackingLimiter(async () => {
        try {
          const response = await this.trackingStatusAxios.get(
            `/${order.tracking?.trackingNumber?.replaceAll(/\s/g, '')}`,
          );
          const { status, detail } = response.data;
          console.log('🚀 ~ OrderService ~ trackingLimiter ~ status:', status, order.tracking?.trackingNumber);

          if (status) {
            if (!Object.keys(TRACKING_STATUS_MAP).includes(status)) {
              throw new BadRequestException(`Invalid status: ${status}`);
            }

            if (this.ignoreOrderTrackingStatus(order.trackingStatus!, status)) {
              return null;
            }

            const mappedStatus = TRACKING_STATUS_MAP[status as (typeof KNOWN_STATUSES)[number]];
            console.log('🚀 ~ OrderService ~ trackingLimiter ~ mappedStatus:', mappedStatus, order.externalId);

            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            if (!mappedStatus) {
              throw new BadRequestException(`Invalid status: ${status}`);
            }

            let shouldUpdateStatus = false;
            let newOrderStatus: OrderStatus | undefined;
            // let trackingException: string | undefined;

            let deliveredDate: undefined | Date;
            let outForDeliveryDate: undefined | Date;

            switch (mappedStatus) {
              case TrackingStatus.Delivered: {
                newOrderStatus = OrderStatus.Delivered;
                deliveredDate = getTrackingDate(detail);

                break;
              }

              case TrackingStatus.OutForDelivery: {
                newOrderStatus = OrderStatus.OutForDelivery;
                outForDeliveryDate = getTrackingDate(detail);

                break;
              }

              case TrackingStatus.Returned: {
                newOrderStatus = OrderStatus.TrackingHold;

                break;
              }

              case TrackingStatus.AdditionalActions: {
                newOrderStatus = OrderStatus.TrackingHold;

                break;
              }

              case TrackingStatus.PickupHeld: {
                newOrderStatus = OrderStatus.TrackingHold;

                break;
              }
              // No default
            }

            if (chinaProviderIds.includes(order.providerId)) {
              if (trackingSyncStatuses.includes(order.status)) {
                shouldUpdateStatus = true;
              }
            } else {
              // Nếu đơn ngoài TQ không có mã provider order id thì sẽ không update trạng thái
              // Nếu đơn của provider là stock thì sẽ update trạng thái
              // if (order.providerOrderId || stockProviderIds.has(order.providerId)) {
              //   shouldUpdateStatus = true;
              // }

              shouldUpdateStatus = true;
            }

            let updateData: UpdateQuery<OrderEntity> = {
              trackingStatus: mappedStatus,
              detail,
              lastFetchedAt: now,
              // $push: {
              //   logs: {
              //     isTracking: true,
              //     status: mappedStatus,
              //     date: now,
              //     statusChanged: order.status !== mappedStatus,
              //     updatedById: order.userId,
              //   },
              // },
            };

            if (shouldUpdateStatus && newOrderStatus) {
              updateData.status = newOrderStatus;

              if (deliveredDate) {
                updateData = {
                  ...updateData,
                  $push: {
                    logs: {
                      // isTracking: true,
                      status: newOrderStatus,
                      date: now,
                      message: `Delivered at ${deliveredDate.toLocaleDateString('vi-VN')}`,
                      statusChanged: true,
                      updatedById: user._id,
                    },
                  },
                  deliveredDate,
                };
              } else if (newOrderStatus === OrderStatus.OutForDelivery) {
                updateData = {
                  ...updateData,
                  $push: {
                    logs: {
                      // isTracking: true,
                      status: newOrderStatus,
                      date: now,
                      message: `Out for delivery at ${outForDeliveryDate?.toLocaleDateString('vi-VN')}`,
                      statusChanged: true,
                      updatedById: user._id,
                    },
                  },
                };
              } else if (newOrderStatus === OrderStatus.TrackingHold) {
                updateData = {
                  ...updateData,
                  $push: {
                    logs: {
                      // isTracking: true,
                      status: newOrderStatus,
                      date: now,
                      message: `Tracking Hold`,
                      statusChanged: true,
                      updatedById: user._id,
                    },
                  },
                };
              }
            }

            await this.orderRepository.updateOne({ _id: order._id }, updateData);
          }
        } catch (error) {
          console.error(`Error fetching status for tracking ${order.tracking?.trackingNumber}:`, error);
        }
      }),
    );

    await Promise.all(updatePromises);

    return toUpdateTrackings.length;
  }

  ignoreOrderTrackingStatus(currentStatus: TrackingStatus, fetchingStatus: string) {
    const keyOfErrorStatus = Object.keys(TRACKING_STATUS_MAP).find(
      (key) => TRACKING_STATUS_MAP[key] === TrackingStatus.Error,
    );

    // if currentStatus in created / in transit / not found / not available and currentStatus is error
    return Boolean(
      (IGNORE_TRACKING_STATUS as unknown as TrackingStatus[]).includes(currentStatus) &&
        fetchingStatus === keyOfErrorStatus,
    );
  }

  async refreshSingleOrderTracking(orderId: string, _: UserDocument): Promise<OrderEntity | null> {
    const now = new Date();
    const order = await this.orderRepository.findOne(
      {
        _id: orderId,
        trackingStatus: {
          $nin: [TrackingStatus.NotFound, TrackingStatus.Returned, TrackingStatus.Delivered],
        },
        'tracking.trackingNumber': {
          $exists: true,
        },
      },
      {
        select: ['tracking.trackingNumber', 'trackingStatus', 'status'],
      },
    );

    if (!order) {
      throw new BadRequestException('Order not found or tracking status is invalid');
    }

    if (!order.tracking?.trackingNumber) {
      throw new BadRequestException('Tracking number not found');
    }

    const response = await this.trackingStatusAxios.get(`/${order.tracking.trackingNumber.replaceAll(/\s/g, '')}`);
    const { status, detail } = response.data;
    console.log('🚀 ~ OrderService ~ refreshSingleOrderTracking ~ status:', status, detail);

    if (status) {
      if (!Object.keys(TRACKING_STATUS_MAP).includes(status)) {
        throw new BadRequestException(`Invalid status: ${status}`);
      }

      // check ignore status
      if (this.ignoreOrderTrackingStatus(order.trackingStatus!, status)) {
        return order;
      }

      const mappedStatus = TRACKING_STATUS_MAP[status as (typeof KNOWN_STATUSES)[number]];

      let deliveredDate: undefined | Date;

      if (mappedStatus === TrackingStatus.Delivered) {
        deliveredDate = getTrackingDate(detail);
        console.log('🚀 ~ OrderService ~ refreshSingleOrderTracking ~ deliveredDate:', deliveredDate);
      }

      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (!mappedStatus) {
        throw new BadRequestException(`Invalid status: ${status}`);
      }

      return await this.orderRepository.findOneByIdAndUpdate(order._id, {
        trackingStatus: mappedStatus,
        // detail,
        deliveredDate,
        lastFetchedAt: now,
        // $push: {
        //   logs: {
        //     isTracking: true,
        //     status: mappedStatus,
        //     date: now,
        //     statusChanged: order.status !== mappedStatus,
        //     updatedById: user._id,
        //   },
        // },
      });
    }

    throw new InternalServerErrorException();
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async refreshProviderOrderStatus(): Promise<void> {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);

    const allProviders = await this.providerRepository.findAll(
      {},
      {
        select: ['name', 'code'],
      },
    );

    // ProviderCode.ONOS
    const updatableProviderCode = [
      ProviderCode.GEARMENT,
      ProviderCode.FLASHSHIP,
      ProviderCode.CUSTOMCAT,
      ProviderCode.PRINTCARE,
      ProviderCode.BURGERPRINTS,
      ProviderCode.MERCHIZE,
      ProviderCode.DreamShip,
      // ProviderCode.PrinteesHub,
    ] as ProviderCode[];

    const updatableProviderIds = allProviders
      .filter((provider) => updatableProviderCode.includes(provider.code))
      .map((provider) => provider._id);

    const providerLimiter = new Bottleneck({
      minTime: 0,
      maxConcurrent: 50,
    });

    // const gearmentLimiter = new Bottleneck({
    //   minTime: 0, // Minimum time between requests (1 second)
    //   maxConcurrent: 20, // Process one request at a time
    //   reservoir: 100, // 60 requests
    //   reservoirRefreshAmount: 100, // Refill with 60
    //   reservoirRefreshInterval: 60 * 1000, // Refill every 60 seconds
    // });

    const orders = await this.orderRepository.findAll(
      {
        // externalId: '576788138323906676',
        providerId: {
          $in: updatableProviderIds,
        },
        status: OrderStatus.InProduction,
        shippingType: ShippingType.Normal,
        // trackingStatus: {
        //   $exists: false,
        // },
        'tracking.trackingNumber': {
          $exists: false,
        },
        $or: [
          {
            lastProviderUpdatedAt: { $lte: thirtyMinutesAgo },
          },
          {
            lastProviderUpdatedAt: { $exists: false },
          },
        ],
      },
      {
        paging: {
          limit: 1000,
          skip: 0,
        },
        // sort: {
        //   createdAt: 1,
        // },
        select: ['_id', 'externalId', 'providerOrderId', 'providerId', 'status', 'tracking'],
      },
    );
    console.log('🚀 ~ OrderService ~ refreshProviderOrderStatus ~ orders:', orders.length, orders[0]);

    const promises = [];

    for (const order of orders) {
      const providerCode = allProviders.find((provider) => provider._id === order.providerId)?.code;
      // const limiter = providerCode === ProviderCode.GEARMENT ? gearmentLimiter : providerLimiter;

      promises.push(
        providerLimiter.schedule(async () => {
          try {
            let status: string | undefined;
            let trackingNumber: string | undefined;
            let total: number | undefined;
            let carrier: string | undefined;

            switch (providerCode) {
              case ProviderCode.CUSTOMCAT: {
                const {
                  status: newStatus,
                  trackingNumber: newTrackingNumber,
                  total: newTotal,
                  carrier: newCarrier,
                } = await this.customCatService.getOrderStatus(order.externalId);

                status = newStatus;
                trackingNumber = newTrackingNumber;
                total = newTotal ? Number(newTotal) : undefined;
                carrier = newCarrier;

                break;
              }

              case ProviderCode.FLASHSHIP: {
                const {
                  status: newStatus,
                  trackingNumber: newTrackingNumber,
                  total: newTotal,
                  carrier: newCarrier,
                } = await this.flashshipService.getOrderDetail(order.providerOrderId!);

                status = newStatus;
                trackingNumber = newTrackingNumber || undefined;
                total = newTotal ? Number(newTotal) : undefined;
                carrier = newCarrier || undefined;

                break;
              }

              case ProviderCode.GEARMENT: {
                const {
                  status: newStatus,
                  trackingNumber: newTrackingNumber,
                  total: newTotal,
                  carrier: newCarrier,
                } = await this.gearmentService.getOrder(Number(order.providerOrderId!));

                status = newStatus;
                trackingNumber = newTrackingNumber || undefined;
                total = newTotal ? Number(newTotal) : undefined;
                carrier = newCarrier || undefined;

                break;
              }

              case ProviderCode.PRINTCARE: {
                const {
                  status: newStatus,
                  trackingNumber: newTrackingNumber,
                  total: newTotal,
                  carrier: newCarrier,
                } = await this.printcareService.getOrderDetail(order.providerOrderId!);

                status = newStatus;
                trackingNumber = newTrackingNumber || undefined;
                total = newTotal ? Number(newTotal) : undefined;
                carrier = newCarrier || undefined;

                break;
              }

              case ProviderCode.BURGERPRINTS: {
                const {
                  status: newStatus,
                  trackingNumber: newTrackingNumber,
                  total: newTotal,
                  carrier: newCarrier,
                } = await this.burgerPrintsService.getOrderDetail(order.externalId);

                status = newStatus;
                trackingNumber = newTrackingNumber || undefined;
                total = newTotal ? Number(newTotal) : undefined;
                carrier = newCarrier || undefined;

                break;
              }

              case ProviderCode.MERCHIZE: {
                const {
                  status: newStatus,
                  trackingNumber: newTrackingNumber,
                  total: newTotal,
                  carrier: newCarrier,
                } = await this.merchizeService.getOrderTracking(order.externalId);

                status = newStatus;
                trackingNumber = newTrackingNumber || undefined;
                total = newTotal ? Number(newTotal) : undefined;
                carrier = newCarrier || undefined;

                break;
              }

              case ProviderCode.DreamShip: {
                const {
                  status: newStatus,
                  trackingNumber: newTrackingNumber,
                  total: newTotal,
                  carrier: newCarrier,
                } = await this.dreamshipService.getOrderDetail(order.providerOrderId!);

                console.log('🚀 ~ OrderService ~ providerLimiter.schedule ~ status:', status);

                status = newStatus;
                trackingNumber = newTrackingNumber || undefined;
                total = newTotal ? Number(newTotal) : undefined;
                carrier = newCarrier || undefined;

                break;
              }

              default: {
                throw new BadRequestException('Provider not supported');
              }
            }

            console.log(
              '🚀 ~ OrderService ~ refreshProviderOrderStatus ~ status:',
              order.externalId,
              status,
              trackingNumber,
              total,
              carrier,
            );

            await this.orderRepository.updateOne(
              { _id: order._id },
              {
                providerOrderStatus: status,
                'tracking.trackingNumber': trackingNumber,
                providerTotal: total,
                'tracking.carrierCode': carrier,
                lastProviderUpdatedAt: new Date(),
              },
            );
          } catch (error) {
            console.log(
              '🚀 ~ OrderService ~ refreshProviderOrderStatus ~ error:',
              order.externalId,
              (error as Error).message,
            );
          }
        }),
      );
    }

    await Promise.all(promises);
  }

  async updateToInProduction(orderIds: string[], newStatus: OrderStatus, user: UserDocument): Promise<string[]> {
    const updatableProviders = await this.providerRepository.findAll({
      $or: [
        { country: 'China' },
        {
          code: {
            $in: [ProviderCode.VietAnh, ProviderCode.DangQuang, ProviderCode.PunchNeedle], // ProviderCode.HASAPRINT
          },
        },
      ],
    });

    const validOrders = await this.orderRepository.findAll(
      {
        _id: { $in: orderIds },
        ...(!process.env.IS_PROD && {
          providerId: {
            $in: updatableProviders.map((provider) => provider._id),
          },
        }),
        status: {
          $in: [OrderStatus.Processing],
        },
      },
      {
        select: ['_id'],
      },
    );

    const validOrderIds = validOrders.map((order) => order._id);

    await this.orderRepository.updateMany(
      { _id: { $in: validOrderIds } },
      {
        $set: { status: newStatus },
        $push: {
          logs: {
            status: newStatus,
            date: new Date(),
            updatedById: user._id,
            statusChanged: true,
          },
        },
      },
    );

    return [];
  }

  async updateStatusOrders(
    orderIds: string[],
    oldStatus: OrderStatus,
    newStatus: OrderStatus,
    user: UserDocument,
  ): Promise<string[]> {
    const invalidOrders = await this.orderRepository.findAll({
      _id: { $in: orderIds },
      status: {
        $ne: oldStatus,
      },
    });

    await this.orderRepository.updateMany(
      { _id: { $in: orderIds }, status: oldStatus },
      {
        $set: { status: newStatus },
        $push: {
          logs: {
            status: newStatus,
            date: new Date(),
            updatedById: user._id,
            statusChanged: true,
          },
        },
      },
    );

    return invalidOrders.map((order) => order._id);
  }

  async updateToShipOut(orderIds: string[], user: UserDocument): Promise<string[]> {
    const invalidOrders = await this.orderRepository.findAll({
      _id: { $in: orderIds },
      status: {
        $nin: [OrderStatus.Processing], // OrderStatus.InProduction
      },
    });

    await this.orderRepository.updateMany(
      {
        _id: { $in: orderIds },
        status: {
          $in: [OrderStatus.Processing], // OrderStatus.InProduction
        },
      },
      {
        $set: { status: OrderStatus.ShipOut, shipOutDate: new Date() },
        $push: {
          logs: {
            status: OrderStatus.ShipOut,
            date: new Date(),
            updatedById: user._id,
            statusChanged: true,
          },
        },
      },
    );

    return invalidOrders.map((order) => order._id);
  }

  async updateShippingAddress(updateShippingAddressDto: UpdateShippingAddressDto, user: UserDocument): Promise<string> {
    const order = await this.orderRepository.findOneById(updateShippingAddressDto.orderId);

    if (!order || ![OrderStatus.Pending, OrderStatus.Processing].includes(order.status)) {
      throw new BadRequestException('Order not found');
    }

    try {
      await this.orderRepository.findOneByIdAndUpdate(order._id, {
        $set: {
          shippingAddress: updateShippingAddressDto.shippingAddress,
        },
        $push: {
          logs: {
            status: order.status,
            date: new Date(),
            updatedById: user._id,
            message: 'Edit shipping address',
            statusChanged: false,
          },
        },
      });
    } catch (error) {
      console.log('error', error);

      throw new InternalServerErrorException();
    }

    return 'Shipping address updated successfully';
  }

  async updateReceived(trackingsDto: TrackingsDto, user: UserDocument) {
    const limit = pLimit(100);
    const providers = await this.providerRepository.findAll({
      country: 'China',
    });

    return await Promise.all(
      trackingsDto.trackings.map((tracking) =>
        limit(async () => {
          try {
            const filter = {
              'tracking.trackingNumber': tracking,
              status: OrderStatus.Processing,
              providerId: {
                $in: providers.map((provider) => provider._id),
              },
            };
            const exist = await this.orderRepository.exists(filter);

            if (!exist) {
              return {
                success: false,
                trackingNumber: tracking,
                message: 'Tracking number not found',
              };
            }

            const newDate = new Date();

            await this.orderRepository.updateMany(filter, {
              $set: {
                status: OrderStatus.ShipmentReceived,
                shipmentReceivedDate: newDate,
              },
              $push: {
                logs: {
                  status: OrderStatus.ShipmentReceived,
                  date: newDate,
                  updatedById: user._id,
                  message: 'Update status to shipment received',
                  statusChanged: false,
                },
              },
            });

            return {
              success: true,
              trackingNumber: tracking,
            };
          } catch (error: any) {
            return {
              success: false,
              trackingNumber: tracking,
              message: error.message,
            };
          }
        }),
      ),
    );
  }

  async getStatsChartRange(getStatsChartRangeDto: GetStatsChartRangeDto, user: UserDocument) {
    const { from, to, status, departmentId, providerId } = getStatsChartRangeDto;
    let filterQuery: FilterQuery<OrderEntity> = {
      status: {
        $nin: [OrderStatus.Canceled, OrderStatus.Refunded],
      },
      partnerEnv: { $ne: 'test' },
    };

    if (
      [RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant, RoleType.Logistics, RoleType.Manager, RoleType.Fulfillment].includes(
        user.role?.name as RoleType,
      )
    ) {
      const userIds = await this.userRepository.findAll(
        {
          departmentId,
        },
        {
          select: ['_id'],
        },
      );

      filterQuery = {
        ...filterQuery,
        ...(departmentId && { userId: { $in: userIds.map((u: any) => u._id) } }),
        ...(providerId && { providerId }),
      };
    } else if (user.role?.name === RoleType.SellerManager && !process.env.IS_PROD) {
      const sellerIds = await this.userRepository.findAll(
        {
          departmentId: user.departmentId,
        },
        {
          select: ['_id'],
        },
      );

      filterQuery = {
        ...filterQuery,
        userId: { $in: sellerIds.map((seller) => seller._id) },
      };
    } else {
      filterQuery = {
        ...filterQuery,
        userId: user._id,
      };
    }

    applyDateFilters(filterQuery, from, to);

    const pipeline = [
      {
        $match: filterQuery,
      },
      {
        $match: {
          logs: {
            $elemMatch: {
              status,
            },
          },
        },
      },
      {
        $project: {
          _id: 1,
          logs: 1,
          status: 1,
          lineItemIds: 1,
          shipOutDate: { $ifNull: ['$shipOutDate', null] },
          shipmentReceivedDate: { $ifNull: ['$shipmentReceivedDate', null] },
          manifestDate: { $ifNull: ['$manifestDate', null] },
          usArrivalDate: { $ifNull: ['$usArrivalDate', null] },
          carrierReceiveDate: { $ifNull: ['$carrierReceiveDate', null] },
          deliveredDate: { $ifNull: ['$deliveredDate', null] },
        },
      },
      {
        $addFields: {
          statusDate: {
            $switch: {
              branches: [
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.ShipOut] }, { $ne: ['$shipOutDate', null] }],
                  },
                  then: '$shipOutDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.ShipmentReceived] }, { $ne: ['$shipmentReceivedDate', null] }],
                  },
                  then: '$shipmentReceivedDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.Manifest] }, { $ne: ['$manifestDate', null] }],
                  },
                  then: '$manifestDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.USArrival] }, { $ne: ['$usArrivalDate', null] }],
                  },
                  then: '$usArrivalDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.CarrierReceived] }, { $ne: ['$carrierReceiveDate', null] }],
                  },
                  then: '$carrierReceiveDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.Delivered] }, { $ne: ['$deliveredDate', null] }],
                  },
                  then: '$deliveredDate',
                },
              ],
              default: {
                $let: {
                  vars: {
                    statusLog: {
                      $filter: {
                        input: '$logs',
                        as: 'log',
                        cond: { $eq: ['$$log.status', status] },
                      },
                    },
                  },
                  in: { $first: '$$statusLog.date' },
                },
              },
            },
          },
        },
      },
      {
        $match: {
          statusDate: {
            $lte: to,
          },
        },
      },
      {
        $addFields: {
          nextStatusDate: {
            $switch: {
              branches: [
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.Processing] }, { $ne: ['$shipOutDate', null] }],
                  },
                  then: '$shipOutDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.ShipOut] }, { $ne: ['$shipmentReceivedDate', null] }],
                  },
                  then: '$shipmentReceivedDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.ShipmentReceived] }, { $ne: ['$manifestDate', null] }],
                  },
                  then: '$manifestDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.Manifest] }, { $ne: ['$usArrivalDate', null] }],
                  },
                  then: '$usArrivalDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.USArrival] }, { $ne: ['$carrierReceiveDate', null] }],
                  },
                  then: '$carrierReceiveDate',
                },
                {
                  case: {
                    $and: [{ $eq: [status, OrderStatus.CarrierReceived] }, { $ne: ['$deliveredDate', null] }],
                  },
                  then: '$deliveredDate',
                },
              ],
              default: {
                $let: {
                  vars: {
                    nextStatusLog: {
                      $filter: {
                        input: '$logs',
                        as: 'log',
                        cond: {
                          $and: [
                            { $in: ['$$log.status', NEXT_ORDER_STATUS[status] || []] },
                            { $lte: ['$$log.date', to] },
                          ],
                        },
                      },
                    },
                  },
                  in: {
                    $ifNull: [{ $first: '$$nextStatusLog.date' }, to],
                  },
                },
              },
            },
          },
        },
      },
      {
        $addFields: {
          diffDay: {
            $divide: [{ $subtract: ['$nextStatusDate', '$statusDate'] }, 1000 * 60 * 60 * 24],
          },
        },
      },
      {
        $project: {
          _id: 1,
          diffDay: 1,
          lineItemIds: 1,
          status: 1,
        },
      },
      {
        $facet: Object.fromEntries(
          Object.entries(STATUS_TIME_RANGES[status] || TIME_RANGES).map(([key, range]) => [
            key,
            [
              {
                $match: {
                  diffDay: {
                    ...(range.max ? { $gt: range.min, $lte: range.max } : { $gte: range.min }),
                  },
                },
              },
              {
                $group: {
                  _id: null,
                  count: { $sum: 1 },
                  notChange: { $sum: { $cond: [{ $eq: ['$status', status] }, 1, 0] } },
                  ids: { $push: '$_id' },
                },
              },
            ],
          ]),
        ),
      },
    ];

    const data = await this.orderRepository.raw(pipeline);

    // eslint-disable-next-line unicorn/no-array-reduce
    return Object.entries(STATUS_TIME_RANGES[status] || TIME_RANGES).reduce<
      Promise<Record<string, { count: number; cacheKey: string; notChange: number }>>
    >(
      async (acc, [key]) => {
        const rangeData = data[0]?.[key as keyof (typeof data)[0]] as
          | Array<{
              count: number;
              ids: string[];
              notChange: number;
            }>
          | undefined;

        const code = genCode(8);

        const cacheKey = `orders:${code}`;
        const result = await acc;

        if (rangeData?.length === 0) {
          result[key] = {
            count: 0,
            notChange: 0,
            cacheKey: code,
          };

          return result;
        }

        await this.redisCacheService.pushToList(cacheKey, rangeData![0].ids, 60 * 10);

        result[key] = {
          count: rangeData![0].count || 0,
          notChange: rangeData![0].notChange || 0,
          cacheKey: code,
        };

        return result;
      },
      Promise.resolve({} as Record<string, { count: number; cacheKey: string; notChange: number }>),
    );
  }

  async getOrderStatusSummary(getTotalOrderBeforeDateDto: GetTotalOrderBeforeDateDto) {
    const { date, departmentId, providerId } = getTotalOrderBeforeDateDto;

    let userIds: string[] = [];

    if (departmentId) {
      userIds = await this.userRepository.findAll(
        {
          departmentId,
        },
        {
          select: ['_id'],
        },
      );
    }

    const filterQuery: FilterQuery<OrderEntity> = {
      createdAt: {
        $lt: date,
      },
      partnerEnv: { $ne: 'test' },
      ...(userIds.length > 0 && {
        userId: { $in: userIds },
      }),
      ...(providerId && {
        providerId,
      }),
    };
    const statusCountList = [
      OrderStatus.Pending,
      OrderStatus.Processing,
      OrderStatus.InProduction,
      OrderStatus.ShipOut,
      OrderStatus.ShipmentReceived,
      OrderStatus.Manifest,
      OrderStatus.USArrival,
      OrderStatus.CarrierReceived,
      OrderStatus.Delivered,
    ];

    const pipeline = [
      {
        $match: filterQuery,
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          status: '$_id',
          count: 1,
        },
      },
    ];

    const result: Array<{ status: OrderStatus; count: number }> = await this.orderRepository.raw(pipeline);

    // eslint-disable-next-line unicorn/no-array-reduce
    return statusCountList.reduce(
      (acc, status) => {
        const found = result.find((r) => r.status === status);
        acc[status] = found ? found.count : 0;

        return acc;
      },
      {} as Record<OrderStatus, number>,
    );
  }

  // async getSummary(getSummaryDto: GetSummaryDto, user: UserDocument) {
  //   const chinaProviderIds = (
  //     await this.providerRepository.findAll({
  //       country: 'China',
  //     })
  //   ).map((p) => p._id);

  //   const from = new Date('2024-10-15');
  //   const to = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

  //   const filterQuery: FilterQuery<OrderEntity> = {
  //     providerIds: { $in: chinaProviderIds },
  //     createdAt: {
  //       $gt: from,
  //       $lt: to,
  //     },
  //     status: {
  //       $in: [
  //         OrderStatus.Processing,
  //         OrderStatus.ShipOut,
  //         OrderStatus.ShipmentReceived,
  //         OrderStatus.Manifest,
  //         OrderStatus.USArrival,
  //         OrderStatus.CarrierReceived,
  //       ],
  //     },
  //   };

  //   return await this.orderRepository.raw([
  //     {
  //       $match: filterQuery,
  //     },
  //     {
  //       $facet: {
  //         lateShipOut: [
  //           {
  //             // 3 days still in processing
  //             $match: {
  //               status: OrderStatus.Processing,
  //             },
  //           },
  //           {
  //             $group: {
  //               _id: null,
  //               total: { $sum: 1 },
  //             },
  //           },
  //         ],
  //         lateShipmentReceived: [
  //           {
  //             $match: {
  //               status: OrderStatus.ShipmentReceived,
  //               createdAt: {
  //                 $lt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
  //               },
  //             },
  //           },
  //           {
  //             $group: {
  //               _id: null,
  //               total: { $sum: 1 },
  //             },
  //           },
  //         ],
  //       },
  //     },
  //   ]);
  // }

  async getTrackingStatus(orderId: string) {
    console.log('🚀 ~ OrderService ~ getTrackingStatus ~ orderId:', orderId);
    const order = await this.orderRepository.findOne(
      {
        $or: [
          {
            externalId: orderId,
          },
          {
            'tracking.trackingNumber': orderId,
          },
        ],
      },
      {
        select: ['tracking.trackingNumber', 'trackingStatus', 'externalId'],
      },
    );
    console.log('🚀 ~ OrderService ~ getTrackingStatus ~ order:', order);

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return {
      orderId: order.externalId,
      trackingNumber: order.tracking?.trackingNumber,
      trackingStatus: order.trackingStatus,
    };
  }
}
