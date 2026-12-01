/* eslint-disable unicorn/no-nested-ternary */
/* eslint-disable sonarjs/no-duplicated-branches */
/* eslint-disable unicorn/no-array-reduce */
/* eslint-disable no-await-in-loop */
/* eslint-disable sonarjs/cognitive-complexity */
/* eslint-disable unicorn/no-await-expression-member */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable quote-props */
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import {
  BadRequestException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';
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
import type { FilterQuery, PipelineStage, UpdateQuery } from 'mongoose';
import mongoose, { Model } from 'mongoose';
import { nanoid } from 'nanoid';
import pLimit from 'p-limit';
import type {
  CancelStockOrdersDto,
  CreateLineItemDto,
  CreateStockLineItemDto,
  CreateStockOrderDto,
  DeleteStockOrdersDto,
  ExcelImportOrderItemInfo,
  ExcelImportOrderItemInfoDto,
  ExcelImportOrderItemWeight,
  ExcelImportOrderItemWeightDto,
  ExcelImportOrderPrice,
  ExcelImportOrderPriceDto,
  ExcelImportOrderTracking,
  ExcelImportStatusStockOrder,
  ExcelImportStockOrder,
  ExcelImportStockOrderDto,
  GetStockOrdersDto,
  GetStockOrderStatisticsDto,
  ImageType,
  ImportOrdersDto,
  ImportOrderTrackingsDto,
  ImportStockOrdersDto,
  ImportStockOrderTrackingsDto,
  PayStockOrdersDto,
  ShippingAddress,
  StockOrderLog,
  UpdateNoteDto,
  UpdateOrderTrackingDto,
  UpdateShippingAddressDto,
  UpdateStockOrderInfoDto,
} from 'shared';
import {
  BETA_STOCK_FULFILLMENT_FEE,
  BETA_STOCK_SHIP_FEE,
  BULK_UPDATE_STATUS_STOCK_ORDERS_HEADERS,
  Countries,
  ExcelImportBulkStatusStockOrderZod,
  ExcelImportOrderItemInfoZod,
  ExcelImportOrderItemWeightZod,
  ExcelImportOrderPriceZod,
  ExcelImportStockOrderZod,
  FileType,
  LineItemStatus,
  myId,
  myNanoid,
  ORDER_TRACKING_IMPORT_HEADERS,
  ProductVariantLogTypeZod,
  ProviderType,
  REVERSED_BULK_UPDATE_STATUS_STOCK_ORDERS_HEADERS,
  REVERSED_ORDER_TRACKING_IMPORT_HEADERS,
  REVERSED_STOCK_ORDER_IMPORT_HEADERS,
  REVERSED_STOCK_ORDER_ITEM_INFO_IMPORT_HEADERS,
  REVERSED_STOCK_ORDER_ITEM_WEIGHT_IMPORT_HEADERS,
  REVERSED_STOCK_ORDER_PRICE_IMPORT_HEADERS,
  RoleType,
  Status,
  STOCK_ORDER_IMPORT_HEADERS,
  STOCK_ORDER_ITEM_INFO_IMPORT_HEADERS,
  STOCK_ORDER_PRICE_IMPORT_HEADERS,
  STOCK_ORDER_TYPE,
  StockOrderStatus,
  TrackingStatus,
  TransactionMethod,
  TransactionStatus,
  TransactionType,
  UAT_STOCK_FULFILLMENT_FEE,
  UAT_STOCK_SHIP_FEE,
} from 'shared';

import { CounterService } from '@/modules/counter/counter.service';
import { ApiConfigService } from '@/shared/services';
import { applyDateFilters, genCode, getAdminScope, isAdminRole, parseUrls } from '@/utils';
import { getTrackingDate } from '@/utils/get-tracking-date';

import { FileRepository } from '../file/file.repository';
import { ProductRepository } from '../product/product.repository';
import type { ProductVariantDocument } from '../product-variant/product-variant.entity';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { ProductVariantLogRepository } from '../product-variant/product-variant-log.repository';
import { ProviderRepository } from '../provider/provider.repository';
import type { StockLineItemDocument } from '../stock-order-item/stock-order-item.entity';
import { StockLineItemEntity } from '../stock-order-item/stock-order-item.entity';
import { StockLineItemRepository } from '../stock-order-item/stock-order-item.repository';
import type { TransactionEntity } from '../transaction/transaction.entity';
import { TransactionRepository } from '../transaction/transaction.repository';
import { TransactionService } from '../transaction/transaction.service';
import type { ImageEntity } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UploadService } from '../upload/upload.service';
import type { UserDocument } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { UserService } from '../user/user.service';
import type { StockOrderDocument } from './stock-order.entity';
import { StockOrderEntity } from './stock-order.entity';
import { StockOrderRepository } from './stock-order.repository';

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
};

const IGNORE_TRACKING_STATUS = [TrackingStatus.Created, TrackingStatus.InTransit, TrackingStatus.NotFound];

@Injectable()
export class StockOrderService {
  private trackingStatusAxios: AxiosInstance;

  downloadLimiter = new Bottleneck();

  uploadLimiter = new Bottleneck();

  sendToProviderLimiter = new Bottleneck();

  private ocrAxios: AxiosInstance;

  constructor(
    @InjectModel(StockOrderEntity.name)
    private stockOrderModel: Model<StockOrderDocument>,
    @InjectModel(StockLineItemEntity.name)
    private stockLineItemModel: Model<StockLineItemDocument>,
    private stockOrderRepository: StockOrderRepository,
    private productVariantRepository: ProductVariantRepository,
    private stockLineItemRepository: StockLineItemRepository,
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
    private readonly transactionService: TransactionService,
    private readonly amqpConnection: AmqpConnection,
    private productRepository: ProductRepository,
    private productVariantLogRepository: ProductVariantLogRepository,
  ) {
    this.downloadLimiter.updateSettings({
      maxConcurrent: 80, // Number(this.configService.bottleneck.downloadImagesMaxConcurrent),
    });
    this.downloadLimiter.on('failed', (error, jobInfo) => {
      const id = jobInfo.options.id;
      console.warn(`Job ${id} failed: ${error}`);

      if (jobInfo.retryCount === Number(this.configService.bottleneck.downloadImagesMaxRetry)) {
        // console.log(`Retrying download job ${id} in 500ms!`);

        return 500;
      }
    });

    this.uploadLimiter.updateSettings({
      maxConcurrent: Number(this.configService.bottleneck.downloadImagesMaxConcurrent),
    });
    this.uploadLimiter.on('failed', (error, jobInfo) => {
      const id = jobInfo.options.id;
      console.warn(`Job ${id} failed: ${error}`);

      if (jobInfo.retryCount === Number(this.configService.bottleneck.uploadImagesMaxRetry)) {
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

  // Block import / creating new StockOrders base on time
  checkStockOrderBlocking(): void {
    // Set the timezone to Hanoi (Vietnam)
    // const now = dayjs().tz('Asia/Ho_Chi_Minh');
    // Check if the current time is after 17:30
    // if (now.hour() < 8 || (now.hour() === 17 && now.minute() >= 30) || now.hour() > 17) {
    //   throw new ForbiddenException('StockOrder import is not allowed after 18:55 in the Hanoi time zone.');
    // }
    // return;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async getStatistics(
    getStockOrderStatisticsDto: GetStockOrderStatisticsDto,
    user: UserDocument,
  ): Promise<Record<string, number>> {
    const { status, from, to, email, providerId, departmentId, search, orderIds, type, referrerId } =
      getStockOrderStatisticsDto;

    let filterQuery: FilterQuery<StockOrderDocument> = {
      deletedAt: {
        $exists: false,
      },
    };

    if (referrerId) {
      filterQuery.referrerId = referrerId;
    }

    if (user.role?.name === RoleType.Referrer) {
      filterQuery.referrerId = user._id;
    }

    let userIds: string[] = [];

    // Seller manager can see all StockOrders of users in their department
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
      // FIXME: temporary allow sellers view all StockOrders of their department
      if (!process.env.IS_PROD && (user.role?.name === RoleType.SellerManager || user.role?.name === RoleType.Seller)) {
        const sellers = await this.userRepository.findAll(
          {
            departmentId: user.departmentId,
          },
          {
            select: ['_id'],
          },
        );
        userIds = sellers.map((seller) => seller._id);
      } else if (
        user.role?.name &&
        ![RoleType.Admin, RoleType.SuperAdmin, RoleType.Shipment, RoleType.Logistics, RoleType.Provider, RoleType.Accountant].includes(
          user.role.name,
        )
      ) {
        userIds = [user._id];
      }
    }

    if ((userIds.length > 0 || departmentId) && user.role?.name !== RoleType.Referrer) {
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

    if (type) {
      filterQuery.type = type === STOCK_ORDER_TYPE.CUSTOM ? type : { $ne: STOCK_ORDER_TYPE.CUSTOM };
    }

    if (orderIds && orderIds.length > 0) {
      filterQuery.orderId = {
        $in: orderIds.split(','),
      };
    }

    if (user.role?.name === RoleType.Provider) {
      filterQuery.providerId = {
        $eq: user.providerId,
      };

      filterQuery.status = {
        $nin: [StockOrderStatus.Pending],
        // isPaid: true,
      };
    }

    if (providerId) {
      filterQuery = {
        ...filterQuery,
        providerId,
      };
    }

    if (user.role?.name === RoleType.Referrer) {
      filterQuery.referrerId = user._id;
    }

    if (from && to) {
      applyDateFilters(filterQuery, from, to);
    }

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

    // Admin con: chi thay don cua seller trong pham vi quan ly (dropship/stock item khong co productId nen chi ap ve seller).
    const adminScope = getAdminScope(user);

    if (adminScope?.userIds) {
      const cur = filterQuery.userId;
      const curIds: string[] | null = cur ? (cur.$in ? cur.$in : [cur]).map(String) : null;
      filterQuery.userId = { $in: curIds ? curIds.filter((id) => adminScope.userIds!.includes(id)) : adminScope.userIds };
    }


    console.log(filterQuery);

    const mainPipeline = [
      {
        $match: filterQuery,
      },
      ...(email ? emailFilterPipeline : []),
      {
        $facet: {
          totalStockOrder: [
            {
              $count: 'totalStockOrder',
            },
          ],
          totalMoney: [
            {
              $match: {
                status: {
                  $nin: [StockOrderStatus.Pending, StockOrderStatus.Canceled, StockOrderStatus.Refunded],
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
              },
            },
            {
              $lookup: {
                from: 'stockOrderItems',
                localField: 'lineItemIds',
                foreignField: '_id',
                as: 'lineItems',
              },
            },
            { $unwind: '$lineItems' },
            {
              $group: {
                _id: null,
                totalItem: { $sum: 1 },
                totalQuantity: { $sum: '$lineItems.quantity' },
              },
            },
          ],
        },
      },
    ];

    console.log('\u001B[36m 🚀 INFO: 🔥 mainPipeline 👇\n \u001B[0m', JSON.stringify(mainPipeline));

    const resultArray: Array<{
      totalStockOrder: Array<{ totalStockOrder: number } | undefined>;
      totalMoney: Array<{ totalMoney: number } | undefined>;
      statusCounts: Array<{
        _id: StockOrderStatus;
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
    }> = await this.stockOrderRepository.raw(mainPipeline);
    console.log('🚀 ~ StockOrderService ~ resultArray:', JSON.stringify(resultArray[0]));

    const result = resultArray[0];

    const statistic: Record<string, number> = {};
    // let totalCount = 0;

    let trackingMissingQuery = {
      status: {
        $in: [
          StockOrderStatus.Pending,
          StockOrderStatus.ShipmentReceived,
          StockOrderStatus.Fulfillment,
          StockOrderStatus.Manifest,
          StockOrderStatus.USArrival,
          StockOrderStatus.InTransit,
          StockOrderStatus.Delivered,
        ],
      },
      'tracking.trackingNumber': {
        $exists: false,
      },
    };

    let scanMissingQuery = {
      status: {
        $in: [StockOrderStatus.ShipmentReceived],
      },
      'tracking.trackingNumber': {
        $exists: true,
      },
      scanTracking: true,
    };

    trackingMissingQuery = {
      ...filterQuery,
      ...trackingMissingQuery,
    };

    scanMissingQuery = {
      ...filterQuery,
      ...scanMissingQuery,
    };

    const trackingMissingCount = await this.stockOrderRepository.getTotal(trackingMissingQuery);
    const scanMissingCount = await this.stockOrderRepository.getTotal(scanMissingQuery);

    statistic[StockOrderStatus.TrackingMissing] = trackingMissingCount;
    statistic[StockOrderStatus.ScanMissing] = scanMissingCount;

    for (const countStatus of result.statusCounts) {
      const { _id: statusName, count } = countStatus;
      statistic[statusName] = count;
      // totalCount += count;
    }

    statistic.total = result.totalStockOrder[0] ? result.totalStockOrder[0].totalStockOrder : 0;
    statistic.totalMoney = result.totalMoney[0] ? result.totalMoney[0].totalMoney : 0;

    statistic.totalItem = result.total[0] ? result.total[0]?.totalItem : 0;
    statistic.totalQuantity = result.total[0] ? result.total[0]?.totalQuantity : 0;

    return statistic;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async getStockOrders(
    getStockOrdersDto: GetStockOrdersDto,
    user: UserDocument,
  ): Promise<{
    total: number;
    data: StockOrderDocument[];
  }> {
    const {
      limit,
      page,
      status,
      from,
      to,
      search,
      departmentId,
      email,
      sort,
      order: sortOrder,
      orderId,
      trackingNumber,
      orderIds,
      type,
      referrerId,
      referrerEmail,
    } = getStockOrdersDto;

    let filterQuery: FilterQuery<StockOrderEntity> = {
      deletedAt: {
        $exists: false,
      },
    };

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
    }

    if (user.role?.name === RoleType.Referrer) {
      filterQuery.referrerId = user._id;
    }

    if (status) {
      if (status === StockOrderStatus.TrackingMissing) {
        const trackingMissingQuery = {
          status: {
            $in: [
              StockOrderStatus.Pending,
              StockOrderStatus.ShipmentReceived,
              StockOrderStatus.Fulfillment,
              StockOrderStatus.Manifest,
              StockOrderStatus.USArrival,
              StockOrderStatus.InTransit,
              StockOrderStatus.Delivered,
            ],
          },
          'tracking.trackingNumber': {
            $exists: false,
          },
        };

        filterQuery = {
          ...filterQuery,
          ...trackingMissingQuery,
        };
      } else if (status === StockOrderStatus.ScanMissing) {
        const scanMissingQuery = {
          status: {
            $in: [StockOrderStatus.ShipmentReceived],
          },
          'tracking.trackingNumber': {
            $exists: true,
          },
          scanTracking: true,
        };

        filterQuery = {
          ...filterQuery,
          ...scanMissingQuery,
        };
      } else {
        filterQuery.status = status;
      }
    }

    if (user.role?.name === RoleType.Provider) {
      filterQuery.providerId = {
        ...filterQuery.providerId,
        $eq: user.providerId,
      };

      filterQuery.status = {
        // $nin: [StockOrderStatus.Pending, StockOrderStatus.Refunded, StockOrderStatus.Canceled],
        ...(filterQuery.status
          ? { $eq: filterQuery.status }
          : {
              $in: [StockOrderStatus.Pending],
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
      // FIXME: temporary allow sellers view all StockOrders of their department
      if (!process.env.IS_PROD && (user.role?.name === RoleType.SellerManager || user.role?.name === RoleType.Seller)) {
        const users = await this.userRepository.findAll(
          {
            departmentId: user.departmentId,
          },
          {
            select: ['_id'],
          },
        );
        userIds = users.map((seller) => seller._id);
      } else if (
        user.role?.name &&
        ![RoleType.Admin, RoleType.SuperAdmin, RoleType.Shipment, RoleType.Logistics, RoleType.Provider, RoleType.Accountant].includes(
          user.role.name,
        )
      ) {
        userIds = [user._id];
      }
    }

    if (userIds.length > 0) {
      filterQuery.userId = {
        $in: userIds,
      };
    }

    if (orderIds && orderIds.length > 0) {
      filterQuery.orderId = {
        $in: orderIds.split(','),
      };
    }

    console.log('🚀 ~ StockOrderService ~ userIds:', userIds, process.env.IS_PROD);

    applyDateFilters(filterQuery, from, to);

    if (email) {
      const userStockOrder = await this.userRepository.findOne({
        email,
      });

      filterQuery.userId = userStockOrder?._id;
    }

    if (search) {
      filterQuery.$or = [
        {
          code: search,
        },
        {
          _id: search,
        },
        {
          orderId: search,
        },
      ];
    }

    if (orderId) {
      filterQuery.orderId = orderId;
    }

    if (type) {
      filterQuery.type = type === STOCK_ORDER_TYPE.CUSTOM ? type : { $ne: STOCK_ORDER_TYPE.CUSTOM };
    }

    if (trackingNumber) {
      filterQuery['tracking.trackingNumber'] = trackingNumber;
    }

    // For Folinas Accountant
    const moreSelects: Partial<Record<keyof StockOrderEntity, unknown>> = {};
    const moreItemSelects: Partial<Record<keyof StockLineItemEntity, unknown>> = {};

    if (
      (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin) ||
      user.role?.name === RoleType.Manager ||
      user.role?.name === RoleType.Accountant ||
      user.role?.name === RoleType.Logistics ||
      user.role?.name === RoleType.Fulfillment ||
      user.role?.name === RoleType.Support
    ) {
      moreItemSelects.baseCost = 1;

      moreSelects.refundNote = 1;
    }

    const stockOrderQueryResults = await this.stockOrderModel.aggregate([
      {
        $match: filterQuery,
      },
      { $sort: { [sort || 'createdAt']: sortOrder === 'asc' ? 1 : -1 } },
      { $skip: limit * (page - 1) },
      { $limit: limit },
      {
        $project: {
          orderId: 1,
          status: 1,
          createdAt: 1,
          updatedAt: 1,
          sellerNote: 1,
          total: 1,
          lineItemIds: 1,
          isPaid: 1,
          labelFileId: 1,
          storeId: 1,
          userId: 1,
          externalLink: 1,
          weight: 1,
          dimension: 1,
          color: 1,
          size: 1,
          tracking: 1,
          shippingAddress: 1,
          trackingStatus: 1,
          scanTracking: 1,
          productPrice: 1,
          shipFee: 1,
          labelFee: 1,
          logs: 1,
          scanFee: 1,
          fulfillmentFee: 1,
          createdDate: 1,
          adjustmentFee: 1,
          type: 1,
          refundPercentage: 1,
          refundAmount: 1,
          erpUser: 1,
          erpShopCode: 1,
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
            { $project: { email: 1, departmentId: 1 } },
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
              $unwind: '$department',
            },
          ],
        },
      },
      {
        $unwind: '$user',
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
          from: 'stockOrderItems',
          localField: 'lineItemIds',
          foreignField: '_id',
          as: 'lineItems',
          pipeline: [
            {
              $project: {
                externalLink: 1,
                imageLink: 1,
                sellerNote: 1,
                quantity: 1,
                title: 1,
                color: 1,
                size: 1,
                variant: 1,
                weight: 1,
                dimension: 1,
                productPrice: 1,
                shipFee: 1,
                barcode: 1,
                localTracking: 1,
                cnyPrice: 1,
                sku: 1,
                ...moreItemSelects,
              },
            },
          ],
        },
      },
    ]);

    const stockOrders: StockOrderDocument[] = stockOrderQueryResults;
    const total = await this.stockOrderModel.count(filterQuery);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    stockOrders.map((StockOrder: any) => {
      // eslint-disable-next-line unicorn/no-negated-condition
      if (StockOrder.labelFileId !== null) {
        parseUrls(StockOrder.labelFile);
      } else {
        if (StockOrder.tracking?.shippingLabelUrl) {
          StockOrder.labelFile = {
            url: StockOrder.tracking.shippingLabelUrl,
          };
        }
      }
    });

    return {
      data: stockOrders,
      total,
    };
  }

  async getOrdersWithLabelInfo(
    getStockOrdersDto: GetStockOrdersDto,
    user: UserDocument,
  ): Promise<{
    total: number;
    data: StockOrderDocument[];
  }> {
    const { limit, page, trackingNumberIn, order: sortOrder, sort } = getStockOrdersDto;
    const trackingNumbers = trackingNumberIn?.split(',') || [];

    const filterQuery: FilterQuery<StockOrderEntity> = {
      deletedAt: {
        $exists: false,
      },
    };

    if (trackingNumberIn) {
      filterQuery['tracking.trackingNumber'] = {
        $in: trackingNumbers,
      };
    }

    // filterQuery.trackingStatus = {
    //   $in: [OrderStatus.InProduction, OrderStatus.ShipmentReceived, OrderStatus.Manifest, OrderStatus.Delivered],
    // };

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
          baseCost: 1,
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
            { $project: { email: 1, departmentId: 1, fullName: 1 } },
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
              $unwind: '$department',
            },
          ],
        },
      },
      {
        $unwind: '$user',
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
          from: 'stockOrderItems',
          localField: 'lineItemIds',
          foreignField: '_id',
          as: 'lineItems',
          pipeline: [
            {
              $project: {
                externalLink: 1,
                imageLink: 1,
                sellerNote: 1,
                quantity: 1,
                title: 1,
                color: 1,
                size: 1,
                variant: 1,
                weight: 1,
                dimension: 1,
                productPrice: 1,
                shipFee: 1,
                barcode: 1,
                localTracking: 1,
                sku: 1,
              },
            },
          ],
        },
      },
    ];

    const orderQueryResults = await this.stockOrderModel.aggregate(mainPipeline as PipelineStage[]);

    const orders: StockOrderDocument[] = orderQueryResults;
    const total = await this.stockOrderModel.count(filterQuery);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    orders.map((order: any) => {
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

    const mappedOrders: StockOrderDocument[] = orders.map((order) => {
      let weight = order.lineItems?.reduce((acc, item) => item.weight * item.quantity + acc, 0);

      if (weight !== undefined) {
        weight = weight / 1000;
      }

      return {
        ...order,
        weight: `${weight} kg`,
      };
    });

    const toShipInfo = mappedOrders.map((item) => ({
      fileName: item.tracking?.trackingNumber,
      labelUrl: item.labelFile?.url,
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

      const tracking = mappedOrders.find((item) => item.tracking?.trackingNumber === dataOcr?.tracking_id);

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
      // @ts-expect-error data
      data: results.filter((item) => item !== null),
      total,
    };
  }

  private async checkProvider(variants: ProductVariantDocument[]) {
    const providerIdsSet = new Set<string>();

    for (const variant of variants) {
      providerIdsSet.add(variant.providerId);

      if (providerIdsSet.size > 1) {
        throw new BadRequestException('Cannot create StockOrder with multiple providers');
      }
    }

    const provider = await this.providerRepository.findOne({
      _id: variants[0].providerId,
    });

    if (!provider) {
      throw new BadRequestException('Provider not found');
    }

    if (provider.type !== ProviderType.Stock) {
      throw new BadRequestException('Provider is not Stock');
    }

    return provider;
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

  private async checkForExistingStockOrder(orderId: string, user: UserDocument): Promise<void> {
    const existingStockOrder = await this.stockOrderRepository.findOne(
      {
        orderId,
        userId: user._id,
      },
      {
        select: ['_id'],
      },
    );

    if (existingStockOrder) {
      throw new BadRequestException(`StockOrder with external ID ${orderId} already exists`);
    }
  }

  private async processLabelFile(labelFileId: string | null): Promise<{
    trackingInfo: {
      trackingNumber: string;
      carrierCode: string;
    } | null;
    labelShippingAddress: ShippingAddress | null;
  }> {
    if (!labelFileId) {
      return { trackingInfo: null, labelShippingAddress: null };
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

    return { trackingInfo, labelShippingAddress };
  }

  private async processLineItems(
    lineItems: CreateStockLineItemDto[],
    user: UserDocument,
    newStockOrderId: string,
  ): Promise<{
    newLineItems: StockLineItemEntity[];
  }> {
    const newLineItems: StockLineItemEntity[] = await Promise.all(
      lineItems.map(async (lineItem) => {
        const defaultLineItemStatus = LineItemStatus.Pending;

        const productVariant = await this.productVariantRepository.findOne({
          sku: lineItem.sku,
        });

        const provider = await this.providerRepository.findOne({
          _id: productVariant?.providerId,
        });

        const totalShipFee =
          provider?.country === Countries.CHINA ? ((productVariant?.weight || 0) / 1000) * BETA_STOCK_SHIP_FEE : 0;

        return {
          userId: user._id,
          orderId: newStockOrderId,
          status: defaultLineItemStatus,
          sellerNote: lineItem.sellerNote,
          quantity: lineItem.quantity,
          externalLink: lineItem.externalLink || '',
          imageLink: lineItem.imageLink,
          title: lineItem.title,
          color: lineItem.color,
          size: lineItem.size,
          sku: lineItem.sku,
          variant: genCode(),
          weight: lineItem.weight || 0,
          productPrice: productVariant?.price || 0,
          weight: productVariant?.weight || 0,
          baseCost: 0,
          shipFee: totalShipFee || 0,
          localTracking: lineItem.localTracking || '',
          // total: 0,
          // sku: lineItem.sku,
        };
      }),
    );

    return {
      newLineItems,
    };
  }

  async processVariantsLineItem(lineItems: StockLineItemEntity[], user: UserDocument) {
    const filter = {
      sku: {
        $in: lineItems.map((item) => item.sku),
      },
    };
    const variants = await this.productVariantRepository.findAll(filter);

    if (variants.length !== lineItems.length) {
      throw new BadRequestException('Invalid variantId');
    }

    const errors = await Promise.all(
      variants.map(async (variant) => {
        const lineItem = lineItems.find((item) => item.sku === variant.sku);

        if (variant.stockQuantity && variant.stockQuantity < (lineItem?.quantity || 0)) {
          return `VariantId ${variant.sku} does not have enough quantity | received: ${lineItem?.quantity} | current: ${variant.stockQuantity}`;
        }

        const productBySellerId = await this.productRepository.findOne({
          _id: variant.productId,
          sellerId: user._id,
        });

        if (!productBySellerId) {
          return `Product not found`;
        }

        return null;
      }),
    );

    const errorMessage = errors.filter(Boolean).join(' && ');

    if (errorMessage) {
      throw new BadRequestException(errorMessage);
    }

    return await this.checkProvider(variants);
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async createStockOrder(createStockOrderDto: CreateStockOrderDto, user: UserDocument): Promise<StockOrderDocument> {
    const session = await this.connection.startSession();
    session.startTransaction();

    const {
      lineItems,
      shippingAddress,
      orderId,
      sellerNote,
      labelFileId,
      createdDate,
      scanTracking,
      isCombined,
      erpUserId,
      erpUser,
      erpDepartment,
      erpShopCode,
      marketplaceOrderIds,
    } = createStockOrderDto;

    try {
      this.checkStockOrderBlocking();

      await this.checkForExistingStockOrder(orderId, user);

      const newStockOrderId = myId();

      const { newLineItems } = await this.processLineItems(lineItems, user, newStockOrderId);

      const provider = await this.processVariantsLineItem(newLineItems, user);

      const { trackingInfo, labelShippingAddress } = await this.processLabelFile(labelFileId);

      const createdLineItems = await this.stockLineItemRepository.createMany(newLineItems, { session });
      const createdLineItemIds = createdLineItems.map((item) => item._id);
      const totalWeight = createdLineItems.reduce((acc, item) => acc + (item.weight / 1000) * item.quantity, 0);
      const totalQuantity = createdLineItems.reduce((acc, item) => acc + item.quantity, 0);
      const totalProductPrice = createdLineItems.reduce((acc, item) => acc + item.productPrice * item.quantity, 0);

      const scanFee = process.env.IS_PROD ? 1.5 : 0.8;
      const fulfillmentFee = process.env.IS_PROD
        ? new Big(BETA_STOCK_FULFILLMENT_FEE).plus(new Big(0.35).mul(Math.max(0, totalQuantity - 2))).toNumber()
        : UAT_STOCK_FULFILLMENT_FEE;
      const totalShipFee = provider.country === Countries.CHINA ? totalWeight * BETA_STOCK_SHIP_FEE : 0;
      // eslint-disable-next-line unicorn/no-nested-ternary
      const labelFee =
        trackingInfo?.trackingNumber || provider.country === Countries.UNITED_STATES
          ? 0
          : totalWeight < 350
            ? 5.99
            : 7.99;

      const stockOrderData: StockOrderEntity = {
        _id: newStockOrderId,
        orderId,
        shippingAddress: labelShippingAddress || shippingAddress,
        userId: user._id,
        status: StockOrderStatus.Pending,
        tracking: trackingInfo || undefined,
        logs: [
          {
            status: StockOrderStatus.Pending,
            date: new Date(),
            statusChanged: true,
            updatedById: user._id,
          },
        ],
        sellerNote,
        lineItemIds: createdLineItemIds,
        isPaid: false,
        labelFileId,
        createdDate,
        scanTracking,
        labelFee,
        subTotal: 0,
        total: new Big(totalShipFee)
          .plus(labelFee)
          .plus(scanTracking ? scanFee : 0)
          .plus(totalProductPrice)
          .plus(fulfillmentFee)
          .round(2, 3)
          .toNumber(),
        scanFee: scanTracking ? scanFee : 0,
        fulfillmentFee,
        referrerId: user.referrerId || undefined,
        isCombined,
        erpUserId,
        erpUser,
        erpDepartment,
        erpShopCode,
        marketplaceOrderIds,
      };

      console.log('\u001B[36m 🚀 INFO: 🔥 stockOrderData 👇\n \u001B[0m', stockOrderData);

      console.log(stockOrderData);
      const createdStockOrder = await this.stockOrderRepository.create(stockOrderData, { session });

      await this.stockLineItemRepository.updateMany(
        { _id: { $in: createdLineItemIds } },
        { orderId: createdStockOrder._id },
        { session },
      );

      await session.commitTransaction();

      return createdStockOrder;
    } catch (error) {
      console.log('🚀 ~ StockOrderService ~ error:', error as Error);
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      // @ts-expect-error code is not exist in error
      if (error.code === 11_000) {
        console.log(error);

        throw new BadRequestException(`StockOrder with external ID \`${orderId}\` already exists`);
      }

      // this.logger.error((error as Error).message);
      console.log((error as Error).message);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  private renameStockOrder(stockOrder: ExcelImportStockOrder) {
    const renamedStockOrder = {};

    for (const key in stockOrder) {
      if (key in REVERSED_STOCK_ORDER_IMPORT_HEADERS) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedStockOrder[REVERSED_STOCK_ORDER_IMPORT_HEADERS[key]] = stockOrder[key];
      }
    }

    return { ...renamedStockOrder } as ExcelImportStockOrder;
  }

  private reverseRenameStockOrder(StockOrder: ExcelImportStockOrder) {
    const renamedStockOrder = {};

    for (const key in StockOrder) {
      if (key in STOCK_ORDER_IMPORT_HEADERS) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedStockOrder[STOCK_ORDER_IMPORT_HEADERS[key]] = StockOrder[key];
      }
    }

    return renamedStockOrder as ExcelImportStockOrder;
  }

  private async downloadFile(url: string, type: ImageType | FileType, orderId: string): Promise<IFile> {
    const response = await axios.get(url, {
      responseType: 'arraybuffer',
    });

    const { headers, data } = response;

    // if (!(headers['content-type'] as string).startsWith('image/')) {
    //   throw new BadRequestException('Invalid image link');
    // }

    const file: IFile = {
      encoding: 'base64',
      buffer: data,
      fieldname: 'file',
      mimetype: headers['content-type'],
      originalname: orderId + `${type === FileType.LabelFile ? '.pdf' : 'png'}`,
      size: Buffer.byteLength(data as Buffer), // Number.parseInt(headers['content-length'] as string, 10),
    };

    return file;
  }

  private async downloadAndUploadImage(url: string, type: ImageType, orderId: string, user: UserDocument) {
    const file = await this.downloadLimiter.schedule(() => this.downloadFile(url, type, orderId));

    return await this.uploadService.uploadImage(type, file, user);
  }

  private async uploadDriveImage(url: string, type: ImageType, orderId: string, user: UserDocument) {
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
      objectId: orderId,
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

  private async uploadAnyDriveImage(url: string, type: ImageType, orderId: string, user: UserDocument) {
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
      objectId: orderId,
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

  async uploadTiktokMockupImage(url: string, type: ImageType, orderId: string, user: UserDocument) {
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
      objectId: orderId,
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
    orderId: string,
    user: UserDocument,
    stockOrder: ExcelImportStockOrder,
  ) {
    const file = await this.downloadLimiter.schedule(() => this.downloadFile(url, type, orderId));

    // Only accept pdf files

    const fileType = await fromBuffer(file.buffer);

    if (!fileType) {
      throw new BadRequestException('File type is not recognized');
    }

    if (fileType.mime !== 'application/pdf') {
      throw new BadRequestException('File type is not pdf');
    }

    return await this.uploadService.uploadFile(
      type,
      file,
      user,
      {
        firstName: stockOrder.name || 'N/A',
        phone: stockOrder.phone || 'N/A',
        addressLine1: stockOrder.addressLine1 || 'N/A',
        city: stockOrder.city || 'N/A',
        region: stockOrder.region || 'N/A',
        country: stockOrder.country || 'N/A',
        zip: stockOrder.zip || 'N/A',
      },
      stockOrder.trackingNumber ? stockOrder.trackingNumber.replaceAll(/\s/g, '') : '',
      stockOrder.shippingLabelUrl || url,
    );
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private async formatSingleStockOrder(
    formattedStockOrders: CreateStockOrderDto[],
    importStockOrder: ExcelImportStockOrder,
    user: UserDocument,
    erpResults: Array<{
      orderId: string;
      erpUser: string;
      erpDepartment: string;
      erpUserId: string;
      erpShopCode: string;
    }>,
  ) {
    console.log('\u001B[36m 🚀 INFO: 🔥 formattedStockOrders 👇\n \u001B[0m', formattedStockOrders);

    const parseResult = ExcelImportStockOrderZod.safeParse(importStockOrder);

    if (!parseResult.success) {
      // eslint-disable-next-line no-console
      console.log('Invalid import data:', parseResult.error);

      throw new Error(
        'Invalid: ' +
          parseResult.error.errors.map((error) => '`' + error.path.join('.') + '` ' + error.message).join('; '),
      );
    }

    let marketplaceOrderIds = parseResult.data.marketplaceOrderIds?.split(';').map((id) => id.trim());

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

    if (
      !process.env.IS_PROD &&
      user.email !== 'thomffngoai@printverse.press' &&
      marketplaceOrderIds &&
      marketplaceOrderIds.length > 0
    ) {
      for (const orderId of marketplaceOrderIds) {
        const erpResult = erpResults.find((result: any) => result.orderId === orderId);

        if (erpResult) {
          if (erpUserId && erpUserId !== erpResult.erpUserId) {
            throw new BadRequestException('ERP user is not same ' + orderId);
          }

          if (erpShopCode && erpShopCode !== erpResult.erpShopCode) {
            throw new BadRequestException('ERP shop code is not same ' + orderId);
          }

          erpUserId = erpResult.erpUserId;
          console.log('🚀 ~ OrderService ~ erpUserId:', erpUserId);
          erpUser = erpResult.erpUser;
          erpDepartment = erpResult.erpDepartment;
          erpShopCode = erpResult.erpShopCode;
        } else {
          throw new BadRequestException('ERP order not found ' + orderId);
        }
      }
    }

    let labelFile;

    if (importStockOrder.shippingLabelUrl && importStockOrder.trackingNumber) {
      let newLabelUrl = importStockOrder.shippingLabelUrl;

      if (importStockOrder.shippingLabelUrl.includes('google')) {
        const imageId = UploadService.getGDriveFileId(newLabelUrl);

        newLabelUrl = 'https://drive.google.com/uc?export=download&id=' + imageId;
      }

      // eslint-disable-next-line no-await-in-loop
      try {
        labelFile = await this.downloadAndUploadFile(
          newLabelUrl,
          FileType.LabelFile,
          importStockOrder.trackingNumber,
          user,
          importStockOrder,
        );
      } catch (error: any) {
        throw new InternalServerErrorException('Failed to download and upload label file - ' + error.message);
      }
    }

    // let code = genCode(8);
    // let existItem = await this.stockLineItemRepository.exists({
    //   variant: code,
    // });

    // while (existItem) {
    //   code = genCode(8);
    //   // eslint-disable-next-line no-await-in-loop
    //   existItem = await this.stockLineItemRepository.exists({
    //     variant: code,
    //   });
    // }

    const existedStockOrder = formattedStockOrders.find((o) => o.orderId === importStockOrder.orderId);

    if (existedStockOrder) {
      const weight = 0;
      const shipFee = new Big(weight)
        .div(1000)
        .mul(process.env.IS_PROD ? 15 : 14)
        .round(2, 3)
        .toNumber();
      existedStockOrder.lineItems.push({
        quantity: Number(importStockOrder.quantity),
        externalLink: importStockOrder.externalLink || '',
        imageLink: importStockOrder.imageLink,
        title: importStockOrder.title,
        color: importStockOrder.color,
        size: importStockOrder.size,
        variant: '',
        sku: importStockOrder.sku,
        weight,
        productPrice: importStockOrder.productPrice || 0,
        shipFee,
        baseCost: 0,
        localTracking: importStockOrder.localTracking || '',
        // total: 0,
      });
    } else {
      const shippingAddress = {
        firstName: importStockOrder.name || 'N/A',
        phone: importStockOrder.phone || 'N/A',
        addressLine1: importStockOrder.addressLine1 || 'N/A',
        city: importStockOrder.city || 'N/A',
        region: importStockOrder.region || 'N/A',
        zip: importStockOrder.zip || 'N/A',
        country: importStockOrder.country || 'N/A',
      };

      const weight = 0;
      const shipFee = new Big(weight)
        .div(1000)
        .mul(process.env.IS_PROD ? 15 : 14)
        .round(2, 3)
        .toNumber();

      formattedStockOrders.push({
        orderId: importStockOrder.orderId,
        labelFileId: labelFile?._id || null,
        shippingAddress,
        sellerNote: '',
        lineItems: [
          {
            quantity: Number(importStockOrder.quantity),
            sellerNote: '',
            externalLink: importStockOrder.externalLink || '',
            imageLink: importStockOrder.imageLink,
            title: importStockOrder.title,
            color: importStockOrder.color,
            size: importStockOrder.size,
            variant: '',
            sku: importStockOrder.sku,
            weight,
            productPrice: importStockOrder.productPrice || 0,
            shipFee,
            baseCost: 0,
            localTracking: importStockOrder.localTracking || '',
            // total: 0,
          },
        ],
        createdDate: parseResult.data.createdDate,
        scanTracking: parseResult.data.scanTracking || false,
        fulfillmentFee: process.env.IS_PROD ? BETA_STOCK_FULFILLMENT_FEE : UAT_STOCK_FULFILLMENT_FEE,
        total: process.env.IS_PROD ? 1.5 : 1,
        type: importStockOrder.type,

        isCombined,
        marketplaceOrderIds,
        erpUserId,
        erpUser,
        erpDepartment,
        erpShopCode,
      });
    }
  }

  formatMarketplaceOrderIds = (order: ExcelImportStockOrder) => {
    let marketplaceOrderIds: string[] = [];

    if (order.orderId.length >= 18 && !order.orderId.startsWith('PO')) {
      if (order.orderId.includes('-')) {
        const orderIds = order.orderId.split('-');

        for (const orderId of orderIds) {
          marketplaceOrderIds.push(orderId.trim());
        }
      } else {
        marketplaceOrderIds.push(order.orderId);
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
  private async formatStockOrders(
    importStockOrderRows: ExcelImportStockOrder[],
    user: UserDocument,
  ): Promise<CreateStockOrderDto[]> {
    const promises = [];
    const formattedStockOrders: CreateStockOrderDto[] = [];

    for (const item of importStockOrderRows) {
      this.formatMarketplaceOrderIds(item);

      console.log('🚀 ~ OrderService ~ formatOrders ~ item:', item.marketplaceOrderIds);
    }

    let allMarketplaceOrderIds = importStockOrderRows.flatMap((item) => item.marketplaceOrderIds?.split(';'));
    allMarketplaceOrderIds = allMarketplaceOrderIds.filter((item) => item !== '');
    allMarketplaceOrderIds = [...new Set(allMarketplaceOrderIds)];
    console.log('🚀 ~ OrderService ~ formatOrders ~ allMarketplaceOrderIds:', allMarketplaceOrderIds);

    let erpResults: any;

    if (!process.env.IS_PROD && allMarketplaceOrderIds.length > 0) {
      try {
        const data = (
          await axios.get(`${process.env.ERP_API_URL}/tiktok-orders/check-orders`, {
            params: {
              orderIds: allMarketplaceOrderIds.join(','),
            },
          })
        ).data;
        console.log('🚀 ~ OrderService ~ formatOrders ~ data:', data);

        if (data.success !== true) {
          throw new BadRequestException('Fail to check ERP orders: ' + data.message);
        }

        erpResults = data.data;

        if (!Array.isArray(erpResults)) {
          throw new BadRequestException('Fail to check ERP orders: ' + 'Not an array');
        }
      } catch (error) {
        console.log('🚀 ~ OrderService ~ formatOrders ~ error:', error);

        throw new BadRequestException('Fail to check ERP orders: ' + (error as Error).message);
      }
    }

    for (const stockOrder of importStockOrderRows) {
      promises.push(
        // eslint-disable-next-line @typescript-eslint/no-misused-promises, no-async-promise-executor
        new Promise(async (resolve) => {
          try {
            await this.formatSingleStockOrder(formattedStockOrders, stockOrder, user, erpResults);
            resolve(true);
          } catch (error) {
            stockOrder.result = 'Format Error: ' + (error as Error).message;
            resolve((error as Error).message);
          }
        }),
      );
    }

    await Promise.all(promises);
    console.log('\u001B[36m 🚀 INFO: 🔥 formattedStockOrders 👇\n \u001B[0m', formattedStockOrders);

    return formattedStockOrders;
  }

  async importStockOrders(importStockOrdersDto: ImportStockOrdersDto, user: UserDocument): Promise<Buffer> {
    this.checkStockOrderBlocking();

    const { fileContent } = importStockOrdersDto;

    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const d3Object = csvParse(fileContent.trim());

    // eslint-disable-next-line sonarjs/no-unused-collection
    let stockOrders: ExcelImportStockOrderDto[] = [];

    for (const stockOrder of d3Object) {
      const renamedStockOrder = this.renameStockOrder(stockOrder as unknown as ExcelImportStockOrder);

      stockOrders.push(renamedStockOrder);
    }

    stockOrders = stockOrders.filter((item) => item.orderId);
    // stockOrders = stockOrders.map((item) => ({ ...item, weight: Number.parseFloat(item.weight?.replace(',', '.')) }));

    const formattedStockOrders = await this.formatStockOrders(stockOrders, user);

    // await Promise.all(formattedStockOrders.map((StockOrder) => this.createStockOrder(StockOrder, user, StockOrderType.Import)));

    for (const stockOrder of formattedStockOrders) {
      try {
        if (
          formattedStockOrders.some(
            (item) => item.orderId === stockOrder.orderId && item.scanTracking !== stockOrder.scanTracking,
          )
        ) {
          stockOrders.find((item) => item.orderId === stockOrder.orderId)!.result = 'Scan tracking different';
        } else if (
          !process.env.IS_PROD &&
          formattedStockOrders.some((item) => item.orderId === stockOrder.orderId && item.scanTracking === false)
        ) {
          // Set result for all items with same orderId
          for (const item of stockOrders.filter((i) => i.orderId === stockOrder.orderId)) {
            item.result = 'Order is not support scan tracking is false';
          }
        } else {
          const newStockOrder = await this.createStockOrder(stockOrder, user);
          stockOrders.find((item) => item.orderId === stockOrder.orderId)!.result = 'Success: ' + newStockOrder.orderId;
        }
        // eslint-disable-next-line no-await-in-loop
      } catch (error) {
        stockOrders.find((item) => item.orderId === stockOrder.orderId)!.result = 'Error: ' + (error as Error).message;
      }
    }

    const renamedStockOrders = stockOrders.map((item) => this.reverseRenameStockOrder(item));

    const csvString = csvFormat(renamedStockOrders);

    return Buffer.from(csvString, 'utf8');
  }

  renameStockOrderShipOut(StockOrder: ExcelImportStatusStockOrder) {
    const renamedStockOrder = {};

    const normalizedHeaders = Object.fromEntries(
      Object.entries(REVERSED_BULK_UPDATE_STATUS_STOCK_ORDERS_HEADERS).map(([k, v]) => [k.trim().toLowerCase(), v]),
    );

    for (const key in StockOrder) {
      if (key.trim().toLowerCase() in normalizedHeaders) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedStockOrder[normalizedHeaders[key.trim().toLowerCase()]] = StockOrder[key];
      }
    }

    return renamedStockOrder as ExcelImportStatusStockOrder;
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

  formatShipOutsDataCSV(fileContent: string) {
    const rows = csvParse(fileContent.trim());

    const stockOrders: ExcelImportStatusStockOrder[] = [];

    for (const row of rows) {
      for (const key of Object.keys(row)) {
        if (row[key] === '') {
          delete row[key];
        }
      }

      const renamedStockOrder = this.renameStockOrderShipOut(row as unknown as ExcelImportStatusStockOrder);

      const formattedStockOrder = ExcelImportBulkStatusStockOrderZod.safeParse(renamedStockOrder);

      if (!formattedStockOrder.success) {
        throw new BadRequestException(formattedStockOrder.error.issues[0].message);
      }

      stockOrders.push(formattedStockOrder.data);
    }

    // return StockOrders.filter((item) => item.StockOrderId);
    return stockOrders.filter(Boolean);
  }

  async updateBulkStockOrdersByTrackingNumber(
    toUpdate: ExcelImportStatusStockOrder[],
    existingOrdersMap: Map<string, StockOrderDocument>,
    status: StockOrderStatus,
    user: UserDocument,
    newDate: Date,
    batchSize = 500,
  ) {
    const updateOperations = toUpdate
      .map((item) => {
        const orderDocument = existingOrdersMap.get(item.trackingNumber as string);

        if (!orderDocument) {
          return null;
        }

        let orderStatus: StockOrderStatus | undefined;
        let updateField = '';
        let customMessage = '';
        const statusChanged = true;

        switch (status) {
          case StockOrderStatus.Pending: {
            orderStatus = StockOrderStatus.Pending;
            updateField = 'pendingDate';

            customMessage = `Order ${orderStatus} at ` + item.date.toLocaleDateString('vi-VN');

            break;
          }

          case StockOrderStatus.ShipmentReceived: {
            orderStatus = StockOrderStatus.ShipmentReceived;
            updateField = 'shipmentReceivedDate';

            customMessage = `Order ${orderStatus} at ` + item.date.toLocaleDateString('vi-VN');

            break;
          }

          case StockOrderStatus.Fulfillment: {
            orderStatus = StockOrderStatus.Fulfillment;
            updateField = 'fulfillDate';

            customMessage = `Order ${orderStatus} at ` + item.date.toLocaleDateString('vi-VN');

            break;
          }

          case StockOrderStatus.Manifest: {
            orderStatus = StockOrderStatus.Manifest;
            updateField = 'manifestDate';

            customMessage = `Order ${orderStatus} at ` + item.date.toLocaleDateString('vi-VN');

            break;
          }

          case StockOrderStatus.USArrival: {
            orderStatus = StockOrderStatus.USArrival;
            updateField = 'usArrivalDate';

            break;
          }

          case StockOrderStatus.InTransit: {
            orderStatus = StockOrderStatus.InTransit;
            updateField = 'inTransitDate';

            break;
          }

          case StockOrderStatus.Delivered: {
            orderStatus = StockOrderStatus.Delivered;
            updateField = 'deliveredDate';

            break;
          }
          // No default
        }

        if (!orderStatus || !updateField) {
          throw new BadRequestException('Cannot map order status');
        }

        return {
          updateOne: {
            filter: { _id: orderDocument._id },
            update: {
              $set: {
                [updateField]: item.date,
                status: orderStatus,
              },
              // ...(type !== BulkImportUpdateOrderType.UpdateShipOutDate && {

              // }),
              $push: {
                logs: {
                  status: orderStatus,
                  message: customMessage || `Order ${orderStatus} at ` + item.date.toLocaleDateString('vi-VN'),
                  date: newDate,
                  statusChanged,
                  updatedById: user._id,
                },
              },
            },
          },
        };
      })
      .filter((update) => update !== null);

    const result: any = {};

    for (let i = 0; i < updateOperations.length; i += batchSize) {
      const batch = updateOperations.slice(i, i + batchSize);
      console.log('🚀 ~ OrderService ~ batch:', batch);

      if (batch.length > 0) {
        try {
          // @ts-expect-error batch
          // eslint-disable-next-line no-await-in-loop
          const batchResult = await this.stockOrderModel.bulkWrite(batch);

          for (const op of batch) {
            // @ts-expect-error trackingNumber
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
            // @ts-expect-error orderId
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

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async updateBulkStockOrdersByStockOrderId(
    toUpdate: ExcelImportStatusStockOrder[],
    existingStockOrdersMap: Map<string, StockOrderDocument>,
    status: StockOrderStatus,
    user: UserDocument,
    batchSize = 500,
  ) {
    const updateOperations = toUpdate
      .map((item) => {
        const stockOrderDocument = existingStockOrdersMap.get(item.orderId as unknown as string);

        if (!stockOrderDocument) {
          return null;
        }

        // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
        let stockOrderStatus: StockOrderStatus | undefined;
        let updateField = '';

        // if (status === StockOrderStatus.ShipmentReceived) {
        //   stockOrderStatus = StockOrderStatus.ShipmentReceived;
        //   updateField = 'shipmentReceivedDate';
        // }

        // if (status === StockOrderStatus.Fulfillment) {
        //   stockOrderStatus = StockOrderStatus.Fulfillment;
        //   updateField = 'FulfillmentDate';
        // }

        if (
          status === StockOrderStatus.ShipmentReceived ||
          status === StockOrderStatus.Fulfillment ||
          status === StockOrderStatus.Manifest ||
          status === StockOrderStatus.USArrival ||
          status === StockOrderStatus.InTransit ||
          status === StockOrderStatus.Delivered ||
          status === StockOrderStatus.Pending
        ) {
          stockOrderStatus = status;
          updateField = `${status}Date`;
        }

        console.log('\u001B[36m 🚀 INFO: 🔥 .map 🔥 stockOrderStatus 👇\n \u001B[0m', stockOrderStatus);

        if (!stockOrderStatus || !updateField) {
          throw new BadRequestException('Cannot map StockOrder status');
        }

        return {
          updateOne: {
            filter: { _id: stockOrderDocument._id },
            update: {
              $set: { [updateField]: item.date, status: stockOrderStatus },
              $push: {
                logs: {
                  status: stockOrderStatus,
                  message: `StockOrder ${stockOrderStatus} at ` + item.date.toLocaleDateString('vi-VN'),
                  date: new Date(),
                  statusChanged: true,
                  updatedById: user._id,
                },
              },
            },
          },
        };
      })
      .filter((update) => update !== null);

    const result: any = {};

    for (let i = 0; i < updateOperations.length; i += batchSize) {
      const batch = updateOperations.slice(i, i + batchSize);

      if (batch.length > 0) {
        try {
          // @ts-expect-error batch
          // eslint-disable-next-line no-await-in-loop
          const batchResult = await this.stockOrderModel.bulkWrite(batch);

          for (const op of batch) {
            // @ts-expect-error StockOrderId
            const item = toUpdate.find((StockOrder) => StockOrder.StockOrderId === op.StockOrderId);

            if (item) {
              item.result = 'Success';
            }
          }

          result.modifiedCount = (result.modifiedCount || 0) + batchResult.modifiedCount;
          result.matchedCount = (result.matchedCount || 0) + batchResult.matchedCount;
          result.upsertedCount = (result.upsertedCount || 0) + batchResult.upsertedCount;
          result.upsertedIds = { ...result.upsertedIds, ...batchResult.upsertedIds };
        } catch (error) {
          console.error('🚀 ~ StockOrderService ~ bulkWrite error:', error);

          for (const op of batch) {
            // @ts-expect-error StockOrderId
            const item = toUpdate.find((StockOrder) => StockOrder.StockOrderId === op.StockOrderId);

            if (item) {
              item.result = `Failed: ${(error as Error).message}`;
            }
          }
        }
      }
    }

    return result;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async importStatusStockOrders(
    importStockOrderTrackingsDto: ImportStockOrderTrackingsDto,
    user: UserDocument,
  ): Promise<Buffer> {
    const { fileContent } = importStockOrderTrackingsDto;

    const rows: ExcelImportStatusStockOrder[] = this.formatShipOutsDataCSV(fileContent);

    try {
      // Theo StockOrder ID hoặc tracking number dựa trên dòng đầu tiên
      const followedBy = rows[0].orderId ? 'orderId' : 'trackingNumber';

      if (followedBy === 'orderId') {
        const existingStockOrders = await this.stockOrderRepository.findAll(
          {
            orderId: { $in: rows.map((item) => item.orderId) },
            status: { $nin: [StockOrderStatus.Canceled, StockOrderStatus.Refunded] },
          },
          {
            select: ['_id', 'orderId', 'tracking.trackingNumber', 'status'],
          },
        );

        const existingStockOrdersMap = new Map(existingStockOrders.map((order) => [order.orderId, order]));

        const seenStockOrderIds = new Set<string>();

        // eslint-disable-next-line unicorn/no-array-reduce
        const validStockOrders: ExcelImportStatusStockOrder[] = [];

        for (const item of rows) {
          // item.result = 'Order ID feature is not supported';
          const stockOrder = existingStockOrdersMap.get(item.orderId as unknown as string);

          if (seenStockOrderIds.has(item.orderId as unknown as string)) {
            item.result = 'Duplicated Order ID';
          } else if (stockOrder) {
            // if (
            //   stockOrder.status === StockOrderStatus.ShipmentReceived ||
            //   stockOrder.status === StockOrderStatus.Fulfillment ||
            //   stockOrder.status === StockOrderStatus.Manifest ||
            //   stockOrder.status === StockOrderStatus.USArrival ||
            //   stockOrder.status === StockOrderStatus.InTransit
            // ) {
            //   console.log('stockOrder: 9999999999999999', stockOrder);
            //   // StockOrderStatus.InProduction
            //   validStockOrders.push(item);
            //   seenStockOrderIds.add(item.orderId as unknown as string);
            // } else {
            //   item.result = `StockOrder is not able to update (${item.status})`;
            // }
            switch (item.status) {
              case StockOrderStatus.ShipmentReceived: {
                if (stockOrder.status === StockOrderStatus.Pending) {
                  validStockOrders.push(item);
                  seenStockOrderIds.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to ShipmentReceived (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.Fulfillment: {
                if (stockOrder.status === StockOrderStatus.ShipmentReceived) {
                  validStockOrders.push(item);
                  seenStockOrderIds.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to Fulfillment (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.Manifest: {
                if (stockOrder.status === StockOrderStatus.Fulfillment) {
                  validStockOrders.push(item);
                  seenStockOrderIds.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to Manifest (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.USArrival: {
                if (stockOrder.status === StockOrderStatus.Manifest) {
                  validStockOrders.push(item);
                  seenStockOrderIds.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to USArrival (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.InTransit: {
                if (stockOrder.status === StockOrderStatus.USArrival) {
                  validStockOrders.push(item);
                  seenStockOrderIds.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to InTransit (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.Delivered: {
                if (stockOrder.status === StockOrderStatus.InTransit) {
                  validStockOrders.push(item);
                  seenStockOrderIds.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to Delivered (current status is ${stockOrder.status})`;
                }

                break;
              }
              // No default
            }
          } else {
            item.result = 'StockOrder not found';
          }
        }

        const groupedOrders = validStockOrders.reduce(
          (acc, order) => {
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            if (!acc[order.status]) {
              acc[order.status] = [];
            }

            acc[order.status].push(order);

            return acc;
          },
          {} as Record<StockOrderStatus, ExcelImportStatusStockOrder[]>,
        );

        for (const [groupStatus, orders] of Object.entries(groupedOrders)) {
          // eslint-disable-next-line no-await-in-loop
          await this.updateBulkStockOrdersByStockOrderId(
            orders,
            existingStockOrdersMap,
            groupStatus as StockOrderStatus,
            user,
          );
        }
      } else {
        const existingStockOrders = await this.stockOrderRepository.findAll(
          {
            'tracking.trackingNumber': { $in: rows.map((item) => item.trackingNumber) },
            status: { $nin: [StockOrderStatus.Canceled, StockOrderStatus.Refunded] },
          },
          {
            select: ['_id', 'tracking', 'status'],
          },
        );

        console.log('\u001B[36m 🚀 INFO: 🔥 existingStockOrders 👇\n \u001B[0m', existingStockOrders);

        const existingStockOrdersMap = new Map(
          existingStockOrders
            .filter((stockOrder) => stockOrder.tracking?.trackingNumber as string)
            .map((stockOrder) => [stockOrder.tracking?.trackingNumber as string, stockOrder]),
        );
        const seenTrackingNumbers = new Set<string>();
        const validStockOrders: ExcelImportStatusStockOrder[] = [];

        for (const item of rows) {
          const stockOrder = existingStockOrdersMap.get(item.trackingNumber as string);

          if (seenTrackingNumbers.has(item.trackingNumber as string)) {
            item.result = 'Duplicated tracking number';
          } else if (stockOrder) {
            switch (item.status) {
              case StockOrderStatus.ShipmentReceived: {
                if (stockOrder.status === StockOrderStatus.Pending) {
                  validStockOrders.push(item);
                  seenTrackingNumbers.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to ShipmentReceived (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.Fulfillment: {
                if (stockOrder.status === StockOrderStatus.ShipmentReceived) {
                  validStockOrders.push(item);
                  seenTrackingNumbers.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to Fulfillment (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.Manifest: {
                if (stockOrder.status === StockOrderStatus.Fulfillment) {
                  validStockOrders.push(item);
                  seenTrackingNumbers.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to Manifest (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.USArrival: {
                if (stockOrder.status === StockOrderStatus.Manifest) {
                  validStockOrders.push(item);
                  seenTrackingNumbers.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to USArrival (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.InTransit: {
                if (stockOrder.status === StockOrderStatus.USArrival) {
                  validStockOrders.push(item);
                  seenTrackingNumbers.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to InTransit (current status is ${stockOrder.status})`;
                }

                break;
              }

              case StockOrderStatus.Delivered: {
                if (stockOrder.status === StockOrderStatus.InTransit) {
                  validStockOrders.push(item);
                  seenTrackingNumbers.add(item.trackingNumber as string);
                } else {
                  item.result = `StockOrder is not able to Delivered (current status is ${stockOrder.status})`;
                }

                break;
              }
              // No default
            }
          } else {
            item.result = 'StockOrder not found';
          }
        }

        const newDate = new Date();

        // eslint-disable-next-line unicorn/no-array-reduce
        const groupedOrders = validStockOrders.reduce(
          (acc, order) => {
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            if (!acc[order.status]) {
              acc[order.status] = [];
            }

            acc[order.status].push(order);

            return acc;
          },
          {} as Record<StockOrderStatus, ExcelImportStatusStockOrder[]>,
        );

        for (const [groupStatus, orders] of Object.entries(groupedOrders)) {
          // eslint-disable-next-line no-await-in-loop
          await this.updateBulkStockOrdersByTrackingNumber(
            orders,
            existingStockOrdersMap,
            groupStatus as StockOrderStatus,
            user,
            newDate,
          );
        }
      }
    } catch (error) {
      console.log('🚀 ~ StockOrderService ~ importStockOrderTrackings ~ error:', error);
    }

    const renamedStockOrders = rows.map((item) =>
      this.renameRow<typeof REVERSED_BULK_UPDATE_STATUS_STOCK_ORDERS_HEADERS>(
        item,
        BULK_UPDATE_STATUS_STOCK_ORDERS_HEADERS,
      ),
    );

    const csvString = csvFormat(renamedStockOrders);

    return Buffer.from(csvString, 'utf8');
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async getStockOrderDetail(id: string, user: UserDocument) {
    const stockOrderFields = [
      'orderId',
      'lineItemIds',
      'lineItems',
      'labelFileId',
      'labelFile',
      'providerId',
      'shippingAddress',
      'status',
      'sellerNote',
      'logs',
      'total',
      'subTotal',
      'createdAt',
      'updatedAt',
      'userId',
      'type',
    ] satisfies Array<keyof StockOrderDocument>;

    type BaseStockOrder = Pick<StockOrderDocument, (typeof stockOrderFields)[number]>;

    const lineItemFields = [
      'quantity',
      'sellerNote',
      'externalLink',
      'imageLink',
      'title',
      'color',
      'size',
      'variant',
      'sku',
      'barcode',
      'localTracking',
    ] satisfies Array<keyof StockLineItemDocument>;

    type MyLineItem = Pick<StockLineItemDocument, (typeof lineItemFields)[number]>;

    type MyStockOrder = BaseStockOrder & { lineItems: MyLineItem[] };

    const filterQuery: FilterQuery<StockOrderEntity> = {
      _id: id,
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
      ].includes(user.role!.name)
    ) {
      // FIXME: temporary allow sellers view all orders of their department
      if (!process.env.IS_PROD && (user.role?.name === RoleType.SellerManager || user.role?.name === RoleType.Seller)) {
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

    const StockOrderQuery = await this.stockOrderModel.aggregate([
      {
        $match: filterQuery,
      },
      {
        $project: {
          orderId: 1,
          lineItemIds: 1,
          lineItems: 1,
          labelFileId: 1,
          labelFile: 1,
          shippingAddress: 1,
          shippingStatus: 1,
          status: 1,
          tracking: 1,
          sellerNote: 1,
          logs: 1,
          total: 1,
          subTotal: 1,
          createdAt: 1,
          updatedAt: 1,
          userId: 1,
          isPaid: 1,
          fulfillmentFee: 1,
          adjustmentFee: 1,
          type: 1,
        },
      },
      {
        $lookup: {
          from: 'stockOrderItems',
          localField: 'lineItemIds',
          foreignField: '_id',
          as: 'lineItems',
          pipeline: [
            {
              $project: {
                externalLink: 1,
                quantity: 1,
                sellerNote: 1,
                imageLink: 1,
                title: 1,
                color: 1,
                size: 1,
                variant: 1,
                weight: 1,
                dimension: 1,
                productPrice: 1,
                ...((user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin) ||
                user.role?.name === RoleType.Accountant ||
                user.role?.name === RoleType.Logistics
                  ? { baseCost: 1 }
                  : {}),
                shipFee: 1,
                sku: 1,
                barcode: 1,
                localTracking: 1,
                cnyPrice: 1,
              },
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
    ]);

    const stockOrder = StockOrderQuery[0] as unknown as MyStockOrder | null;

    if (!stockOrder) {
      throw new NotFoundException('StockOrder not found');
    }

    if (stockOrder.labelFile) {
      parseUrls(stockOrder.labelFile);
    }

    const fullLogs = stockOrder.logs;
    // StockOrder.logs = fullLogs.filter((log) => log.statusChanged === true);

    if ((user.role?.name !== RoleType.Admin && user.role?.name !== RoleType.SuperAdmin)) {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      stockOrder.fullLogs = fullLogs;
    }

    return stockOrder;
  }

  async calculateStockOrdersPayment(
    payStockOrdersDto: PayStockOrdersDto,
    user: UserDocument,
  ): Promise<{
    totalAmount: number;
    orders: Array<{
      orderId: string;
      message?: string;
      total?: number;
    }>;
  }> {
    const orderIds = payStockOrdersDto.orderIds;

    const filterQuery: FilterQuery<StockOrderEntity> = {
      _id: { $in: orderIds },
      userId: user._id,
    };

    // Trưởng phòng có thể pay đơn cho các thành viên trong phòng đó
    let userIds: string[] = [];

    if (!process.env.IS_PROD && (user.role?.name === RoleType.SellerManager || (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin))) {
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
    } else {
      filterQuery.userId = user._id;
    }

    delete filterQuery.userId;
    const stockOrders = await this.stockOrderRepository.findAll(filterQuery, {
      select: ['total', 'isPaid', 'status'],
    });

    const result: Array<{ orderId: string; message?: string; total?: number }> = [];
    let totalAmount = new Big(0);

    for (const stockOrder of stockOrders) {
      if (stockOrder.status !== StockOrderStatus.Pending) {
        result.push({
          orderId: stockOrder._id,
          message: 'StockOrder is not Pending - can not pay',
        });
        continue;
      }

      if (stockOrder.isPaid) {
        result.push({
          orderId: stockOrder._id,
          message: 'StockOrder is already paid',
        });
      } else {
        result.push({
          orderId: stockOrder._id,
          total: stockOrder.total,
        });

        totalAmount = totalAmount.add(stockOrder.total);
      }
    }

    return {
      totalAmount: totalAmount.round(2, 3).toNumber(),
      orders: result,
    };
  }

  async payStockOrders(payStockOrdersDto: PayStockOrdersDto, user: UserDocument) {
    const paymentSummary = await this.calculateStockOrdersPayment(payStockOrdersDto, user);

    const orderIds: string[] = paymentSummary.orders
      .filter((stockOrder) => stockOrder.total && stockOrder.total > 0)
      .map((stockOrder) => stockOrder.orderId);

    if (paymentSummary.totalAmount > user.balance) {
      throw new BadRequestException('Insufficient balance');
    }

    const transaction = await this.transactionService.payStockOrders(
      orderIds,
      new Big(paymentSummary.totalAmount),
      user,
    );

    return {
      totalAmount: paymentSummary.totalAmount,
      orders: paymentSummary.orders,
      transaction,
    };
  }

  async updateStatus(id: string, status: StockOrderStatus, user: UserDocument): Promise<StockOrderDocument> {
    const stockOrder = await this.stockOrderRepository.findOneById(id);

    if (!stockOrder) {
      throw new NotFoundException('StockOrder not found');
    }

    if (stockOrder.status === StockOrderStatus.Canceled) {
      throw new BadRequestException('StockOrder is already canceled');
    }

    const newLog: StockOrderLog = { status, updatedById: user._id, date: new Date(), statusChanged: true };
    const updatedStockOrder = await this.stockOrderRepository.findOneByIdAndUpdate(id, {
      status,
      $push: { logs: newLog },
    });

    return updatedStockOrder!;
  }

  async updateSellerNote(id: string, updateNoteDto: UpdateNoteDto, user: UserDocument): Promise<StockOrderDocument> {
    const { note } = updateNoteDto;
    const StockOrder = await this.stockOrderRepository.findOneByIdAndUpdate(id, {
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

    if (!StockOrder) {
      throw new NotFoundException('StockOrder not found');
    }

    return StockOrder;
  }

  async updateSystemNote(id: string, updateNoteDto: UpdateNoteDto, user: UserDocument): Promise<StockOrderDocument> {
    const { note } = updateNoteDto;
    const StockOrder = await this.stockOrderRepository.findOneByIdAndUpdate(id, {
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

    if (!StockOrder) {
      throw new NotFoundException('StockOrder not found');
    }

    return StockOrder;
  }

  async refundStockOrder(
    stockOrder: StockOrderDocument,
    user: UserDocument,
    refundPercentage?: number,
    refundAmount?: number,
    refundNote?: string,
  ): Promise<string> {
    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      let totalRefundAmount = 0;

      if (refundAmount) {
        totalRefundAmount = refundAmount;
        refundPercentage = undefined;
      } else if (refundPercentage) {
        totalRefundAmount = Number(new Big(stockOrder.total).mul(refundPercentage).div(100).toNumber().toFixed(2));
      }

      if (totalRefundAmount > stockOrder.total) {
        throw new BadRequestException('Error: Refund amount is greater than the total amount');
      }

      if (
        stockOrder.status !== StockOrderStatus.Pending &&
        stockOrder.status !== StockOrderStatus.ShipmentReceived &&
        stockOrder.status !== StockOrderStatus.Fulfillment &&
        stockOrder.status !== StockOrderStatus.USArrival &&
        stockOrder.status !== StockOrderStatus.Manifest &&
        stockOrder.status !== StockOrderStatus.InTransit &&
        stockOrder.status !== StockOrderStatus.Delivered &&
        stockOrder.status !== StockOrderStatus.TrackingHold
      ) {
        throw new BadRequestException(`StockOrder ${stockOrder.orderId} is not processing - can't refund`);
      }

      if (!stockOrder.isPaid) {
        throw new BadRequestException(`StockOrder ${stockOrder.orderId} is not paid`);
      }

      console.log('stockOrder:', stockOrder);
      const cancelCode = myNanoid(4);
      await this.stockOrderRepository.updateOne(
        { _id: stockOrder._id },
        {
          cancelCode,
          status: StockOrderStatus.Refunded,
          refundPercentage,
          refundNote,
          refundAmount: totalRefundAmount,
          $push: {
            logs: {
              date: new Date(),
              status: StockOrderStatus.Refunded,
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

      const targetUser = await this.userRepository.findOne({ _id: stockOrder.userId });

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
        systemNote: `Refunded ${user.email} : ${totalRefundAmount}`,
        referenceIds: [stockOrder._id],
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
              status: StockOrderStatus.Refunded,
              statusChanged: true,
              message: `Refunded ${targetUser.email} : ${totalRefundAmount}`,
              updatedById: user._id,
              hidden: true,
            },
          },
        },
        { session },
      );

      const lineItemIds: string[] = stockOrder.lineItemIds;

      const lineItems = await this.stockLineItemRepository.findAll({ _id: { $in: lineItemIds } }, { session });

      const quantitySku = lineItems.map((item) => ({ sku: item.sku, quantity: item.quantity }));

      await Promise.all(
        quantitySku.map(async (item) => {
          const variant = await this.productVariantRepository.findOne({ sku: item.sku });

          if (variant && variant.stockQuantity) {
            const newStockQuantity = variant.stockQuantity + item.quantity;
            await this.productVariantRepository.updateOne(
              { sku: item.sku },
              { $set: { stockQuantity: newStockQuantity } },
              { session },
            );

            await this.productVariantLogRepository.create(
              {
                productVariantId: variant._id,
                before: variant.stockQuantity.toString(),
                after: newStockQuantity.toString(),
                userId: user._id,
                field: 'stockQuantity',
                type: ProductVariantLogTypeZod.Enum.Refund,
                note: refundNote,
              },
              { session },
            );
          }
        }),
      );

      await this.userService.deleteUserInfoCache(user._id);

      await session.commitTransaction();

      return 'Refund processed successfully';
    } catch (error) {
      console.log('🚀 ~ StockOrderService ~ refundStockOrder ~ error:', error);
      await session.abortTransaction();

      throw new BadRequestException(`Failed to refund StockOrder: ${stockOrder.orderId}`);
    }
  }

  async adminCancelStockOrders(cancelStockOrdersDto: CancelStockOrdersDto, user: UserDocument): Promise<string[]> {
    const { orderIds, refund, refundPercentage, refundAmount, refundNote } = cancelStockOrdersDto;
    console.log('🚀 ~ StockOrderService ~ cancelStockOrdersDto:', cancelStockOrdersDto);

    const filterQuery: FilterQuery<StockOrderEntity> = {
      _id: { $in: orderIds },
      status: {
        $in: [
          StockOrderStatus.Pending,
          StockOrderStatus.Canceled,
          StockOrderStatus.ShipmentReceived,
          StockOrderStatus.Fulfillment,
          StockOrderStatus.USArrival,
          StockOrderStatus.Manifest,
          StockOrderStatus.InTransit,
          StockOrderStatus.Delivered,
          StockOrderStatus.TrackingHold,
        ],
      },
    };

    if (
      !isAdminRole(user) &&
      user.role?.name !== RoleType.Manager &&
      user.role?.name !== RoleType.Logistics
    ) {
      filterQuery.userId = user._id;
    }

    const orders: StockOrderDocument[] = await this.stockOrderRepository.findAll(filterQuery);

    if (refund) {
      if (!refundPercentage && !refundAmount) {
        throw new BadRequestException('Refund percentage or amount is required');
      }

      if (!refundNote) {
        throw new BadRequestException('Refund note is required');
      }

      const refundPromises = orders
        .filter((order) => order.isPaid)
        .map((order) => this.refundStockOrder(order, user, refundPercentage, refundAmount, refundNote));
      await Promise.all(refundPromises);

      return ['Refund Stock orders successfully'];
    }

    const cancelCode = myNanoid(4);
    const updateQuery = {
      status: StockOrderStatus.Canceled,
      cancelCode,
      $push: {
        logs: {
          date: new Date(),
          status: StockOrderStatus.Canceled,
          statusChanged: true,
          message: 'Canceled By: ' + user.email,
          updatedById: user._id,
          hidden: true,
        },
      },
    };

    try {
      await this.stockOrderRepository.updateMany(filterQuery, updateQuery);

      await Promise.all(
        // eslint-disable-next-line @typescript-eslint/require-await
        orders.map(async (StockOrder) => {
          const notificationMessage =
            `StockOrder Cancelled:\n` +
            `- Total Price: ${StockOrder.total}\n` +
            `- Cancelled By: ${user.email}\n` +
            `- External ID: ${StockOrder.orderId}\n` +
            `- Details: ${this.configService.webUrl}/StockOrders/list?idStockOrderDetail=${StockOrder._id}\n`;

          return this.amqpConnection.publish(
            process.env.RABBITMQ_MAIN_EXCHANGE!,
            process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
            {
              userId: StockOrder.userId,
              message: notificationMessage,
            },
          );
        }),
      );

      return ['Cancel StockOrders successfully'];
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
  }
  // Cancel StockOrders

  async cancelStockOrders(cancelStockOrdersDto: CancelStockOrdersDto, user: UserDocument): Promise<string[]> {
    const StockOrderIds = cancelStockOrdersDto.orderIds;

    const filterQuery: FilterQuery<StockOrderEntity> = {
      _id: { $in: StockOrderIds },
      status: {
        $in: [StockOrderStatus.Pending],
      },
      isPaid: false,
    };

    if (
      !isAdminRole(user) &&
      user.role?.name !== RoleType.Manager &&
      user.role?.name !== RoleType.Logistics
    ) {
      filterQuery.userId = user._id;
    }

    const orders: StockOrderDocument[] = await this.stockOrderRepository.findAll(filterQuery, {
      select: {
        _id: 1,
        orderId: 1,
        userId: 1,
        status: 1,
        isPaid: 1,
      },
    });

    if (orders.length !== StockOrderIds.length) {
      throw new BadRequestException('Some orders not found');
    }

    const cancelCode = myNanoid(4);
    const updateQuery = {
      status: StockOrderStatus.Canceled,
      cancelCode,
      $push: {
        logs: {
          date: new Date(),
          status: StockOrderStatus.Canceled,
          statusChanged: true,
          message: 'Canceled By: ' + user.email,
          updatedById: user._id,
          hidden: true,
        },
      },
    };

    try {
      await this.stockOrderRepository.updateMany(filterQuery, updateQuery);

      await Promise.all(
        // eslint-disable-next-line @typescript-eslint/require-await
        orders.map(async (StockOrder) => {
          const notificationMessage =
            `StockOrder Cancelled:\n` +
            `- Total Price: ${StockOrder.total}\n` +
            `- Cancelled By: ${user.email}\n` +
            `- External ID: ${StockOrder.orderId}\n` +
            `- Details: ${this.configService.webUrl}/StockOrders/list?idStockOrderDetail=${StockOrder._id}\n`;

          return this.amqpConnection.publish(
            process.env.RABBITMQ_MAIN_EXCHANGE!,
            process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
            {
              userId: StockOrder.userId,
              message: notificationMessage,
            },
          );
        }),
      );

      return ['Cancel StockOrders successfully'];
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
  }

  async deleteStockOrders(deleteStockOrdersDto: DeleteStockOrdersDto): Promise<string> {
    const { orderIds } = deleteStockOrdersDto;

    try {
      const promises = [];

      const StockOrders = await this.stockOrderRepository.findAll({ _id: { $in: orderIds } });

      for (const StockOrderId of orderIds) {
        promises.push(
          this.stockOrderRepository.updateOne(
            { _id: StockOrderId },
            {
              $set: {
                orderId: StockOrders.find((o) => o._id === StockOrderId)!.orderId + '-deleted',
                deletedAt: new Date(),
              },
            },
          ),
        );
      }

      await Promise.all(promises);

      return 'StockOrder deleted successfully';
    } catch (error) {
      throw new BadRequestException(error);
    }
  }

  ignoreStockOrderTrackingStatus(currentStatus: TrackingStatus, fetchingStatus: string) {
    const keyOfErrorStatus = Object.keys(TRACKING_STATUS_MAP).find(
      (key) => TRACKING_STATUS_MAP[key] === TrackingStatus.Error,
    );

    // if currentStatus in created / in transit / not found / not available and currentStatus is error
    return Boolean(
      (IGNORE_TRACKING_STATUS as unknown as TrackingStatus[]).includes(currentStatus) &&
        fetchingStatus === keyOfErrorStatus,
    );
  }

  async updateToInProduction(
    StockOrderIds: string[],
    newStatus: StockOrderStatus,
    user: UserDocument,
  ): Promise<string[]> {
    const validStockOrders = await this.stockOrderRepository.findAll({
      _id: { $in: StockOrderIds },
      status: {
        $in: [StockOrderStatus.Pending],
      },
    });

    const validStockOrderIds = validStockOrders.map((StockOrder) => StockOrder._id);

    await this.stockOrderRepository.updateMany(
      { _id: { $in: validStockOrderIds } },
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

  async updateStatusStockOrders(
    StockOrderIds: string[],
    oldStatus: StockOrderStatus,
    newStatus: StockOrderStatus,
    user: UserDocument,
  ): Promise<string[]> {
    const invalidStockOrders = await this.stockOrderRepository.findAll({
      _id: { $in: StockOrderIds },
      status: {
        $ne: oldStatus,
      },
    });

    await this.stockOrderRepository.updateMany(
      { _id: { $in: StockOrderIds }, status: oldStatus },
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

    return invalidStockOrders.map((StockOrder) => StockOrder._id);
  }

  async updateShippingAddress(updateShippingAddressDto: UpdateShippingAddressDto, user: UserDocument): Promise<string> {
    const stockOrder = await this.stockOrderRepository.findOneById(updateShippingAddressDto.orderId);

    if (!stockOrder || ![StockOrderStatus.Pending].includes(stockOrder.status)) {
      throw new BadRequestException('StockOrder not found');
    }

    try {
      await this.stockOrderRepository.findOneByIdAndUpdate(stockOrder._id, {
        $set: {
          shippingAddress: updateShippingAddressDto.shippingAddress,
        },
        $push: {
          logs: {
            status: stockOrder.status,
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

  async getSummary() {
    const chinaProviderIds = (
      await this.providerRepository.findAll({
        country: 'China',
      })
    ).map((p) => p._id);

    const from = new Date('2024-10-15');
    const to = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

    const filterQuery: FilterQuery<StockOrderEntity> = {
      providerIds: { $in: chinaProviderIds },
      createdAt: {
        $gt: from,
        $lt: to,
      },
      status: {
        $in: [StockOrderStatus.Manifest, StockOrderStatus.USArrival],
      },
    };

    return await this.stockOrderRepository.raw([
      {
        $match: filterQuery,
      },
      {
        $facet: {
          lateShipOut: [
            {
              // 3 days still in processing
              $match: {
                status: StockOrderStatus.Pending,
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
              },
            },
          ],
        },
      },
    ]);
  }

  renameOrderPrice(order: ExcelImportOrderPrice) {
    const renamedOrder = {};

    const normalizedHeaders = Object.fromEntries(
      Object.entries(REVERSED_STOCK_ORDER_PRICE_IMPORT_HEADERS).map(([k, v]) => [k.trim().toLowerCase(), v]),
    );

    for (const key in order) {
      if (key.trim().toLowerCase() in normalizedHeaders) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[normalizedHeaders[key.trim().toLowerCase()]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrderPrice;
  }

  cleanUpdatePriceDataFromCSV(fileContent: string) {
    const d3Object = csvParse(fileContent.trim());

    const rows: ExcelImportOrderPrice[] = [];

    for (const order of d3Object) {
      const renamedOrder = this.renameOrderPrice(order as unknown as ExcelImportOrderPrice);
      rows.push(renamedOrder);
    }

    return rows.filter((item) => item.orderId);
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async updateManyOrderPrice(
    toUpdate: ExcelImportOrderPrice[],
    orderDocument: any,
    user: UserDocument,
    batchSize = 500,
  ) {
    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      let labelFee = 0;
      const totalProductPrice = toUpdate.reduce((acc, item) => {
        const itemDocument = orderDocument.items.find((i: any) => i.variant === item.variant);
        const price = new Big(item.productPrice);

        return new Big(acc).plus(new Big(price).mul(itemDocument.quantity)).toNumber();
      }, 0);

      const totalWeight = toUpdate.reduce((acc, item) => {
        const itemDocument = orderDocument.items.find((i: any) => i.variant === item.variant);

        return new Big(acc).plus(new Big(item.weight).mul(itemDocument.quantity)).toNumber();
      }, 0);

      const totalShipFee = toUpdate.reduce((acc, item) => {
        const shipFeeDefault = process.env.IS_PROD ? UAT_STOCK_SHIP_FEE : UAT_STOCK_SHIP_FEE;
        const itemDocument = orderDocument.items.find((i: any) => i.variant === item.variant);

        const totalShipFeeItem = new Big(item.weight).div(1000).mul(shipFeeDefault).toNumber();

        return new Big(acc).plus(new Big(totalShipFeeItem).mul(itemDocument.quantity)).round(2, 3).toNumber();
      }, 0);

      const totalQuantity = orderDocument.items.reduce((acc: number, item: any) => acc + item.quantity, 0);

      if (orderDocument.tracking?.trackingNumber) {
        labelFee = 0;
      } else if (totalWeight <= 350) {
        labelFee = 5.99;
      } else {
        labelFee = 7.99;
      }

      const scanFee = process.env.IS_PROD ? 1.5 : 0.8;
      const fulfillmentFee = process.env.IS_PROD
        ? new Big(Math.max(totalQuantity - 2, 0))
            .mul(0.35)
            .plus(process.env.IS_PROD ? BETA_STOCK_FULFILLMENT_FEE : UAT_STOCK_FULFILLMENT_FEE)
            .toNumber()
        : 1;

      const total = new Big(totalProductPrice)
        .plus(labelFee)
        .plus(totalShipFee)
        .plus(orderDocument.scanTracking ? scanFee : 0)
        .plus(fulfillmentFee)
        .round(2, 3)
        .toNumber();

      const oldTotal =
        orderDocument.total -
        (orderDocument.status === StockOrderStatus.ShipmentReceived ? orderDocument.adjustmentFee : 0);

      const status = [StockOrderStatus.ShipmentReceived, StockOrderStatus.Pending].includes(orderDocument.status)
        ? StockOrderStatus.ShipmentReceived
        : total > oldTotal
          ? StockOrderStatus.ShipmentReceived
          : StockOrderStatus.Completed;

      const adjustmentFee = total > oldTotal && orderDocument.isPaid ? total - oldTotal : 0;

      if (total < oldTotal && orderDocument.isPaid) {
        await this.transactionService.refundMoney(
          new Big(oldTotal - total).round(2, 3),
          orderDocument.userId,
          user._id,
        );
      }

      // Update order total with transaction
      await this.stockOrderRepository.findOneByIdAndUpdate(
        orderDocument._id,
        {
          $set: {
            labelFee,
            total,
            scanFee: orderDocument.scanTracking ? scanFee : 0,
            adjustmentFee,
            fulfillmentFee,
            status,
          },
          $push: {
            logs: {
              status,
              date: new Date(),
              updatedById: user._id,
              message: status,
              statusChanged: true,
            },
          },
        },
        { session },
      );

      const updateOperations = toUpdate
        .map((item) => {
          if (!orderDocument) {
            return null;
          }

          const shipFeeDefault = process.env.IS_PROD ? UAT_STOCK_SHIP_FEE : UAT_STOCK_SHIP_FEE;
          const totalShipFeeItem = new Big(item.weight).div(1000).mul(shipFeeDefault).round(2, 3).toNumber();

          return {
            updateOne: {
              filter: { orderId: orderDocument._id, variant: item.variant },
              update: {
                $set: {
                  // total: item.total,
                  weight: item.weight || 0,
                  dimension: item.dimension || '',
                  productPrice: item.productPrice || 0,
                  baseCost: item.baseCost || 0,
                  shipFee: totalShipFeeItem || 0,
                  cnyPrice: item.cnyPrice || 0,
                },
              },
            },
            orderId: orderDocument._id,
            variant: item.variant,
          };
        })
        .filter((update) => update !== null);

      const result: any = {};

      // Process updates in batches with transaction
      for (let i = 0; i < updateOperations.length; i += batchSize) {
        const batch = updateOperations.slice(i, i + batchSize);

        if (batch.length > 0) {
          const batchResult = await this.stockLineItemModel.bulkWrite(batch, { session });

          for (const op of batch) {
            const item = toUpdate.find((order) => order.orderId === op.orderId);

            if (item) {
              item.result = 'Success';
            }
          }

          result.modifiedCount = (result.modifiedCount || 0) + batchResult.modifiedCount;
          result.matchedCount = (result.matchedCount || 0) + batchResult.matchedCount;
          result.upsertedCount = (result.upsertedCount || 0) + batchResult.upsertedCount;
          result.upsertedIds = { ...result.upsertedIds, ...batchResult.upsertedIds };
        }
      }

      // Commit transaction if everything succeeded
      await session.commitTransaction();

      return result;
    } catch (error) {
      // Rollback transaction on error
      await session.abortTransaction();

      console.error('Failed to update order prices:', error);

      // Mark all items as failed
      for (const item of toUpdate) {
        item.result = `Failed: ${(error as Error).message}`;
      }

      throw error;
    } finally {
      // End session
      await session.endSession();
    }
  }

  reverseRenameOrderPrice(order: ExcelImportOrderPrice) {
    console.log('\u001B[36m 🚀 INFO: 🔥 reverseRenameOrderPrice 🔥 order 👇\n \u001B[0m', order);

    const renamedOrder = {};

    for (const key in order) {
      if (key in STOCK_ORDER_PRICE_IMPORT_HEADERS) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[STOCK_ORDER_PRICE_IMPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrderPrice;
  }

  async importOrderPrices(importOrderPricesDto: ImportOrdersDto, user: UserDocument): Promise<Buffer> {
    const { fileContent } = importOrderPricesDto;

    const rows: ExcelImportOrderPriceDto[] = this.cleanUpdatePriceDataFromCSV(fileContent);
    let orders: Record<string, ExcelImportOrderPrice[]> = {};
    const results: ExcelImportOrderPriceDto[] = [];

    try {
      const existingOrders = await this.stockOrderRepository.raw([
        {
          $match: {
            orderId: { $in: rows.map((item) => item.orderId) },
          },
        },
        {
          $lookup: {
            from: 'stockOrderItems',
            localField: 'lineItemIds',
            foreignField: '_id',
            as: 'items',
            pipeline: [
              {
                $project: {
                  variant: 1,
                  quantity: 1,
                },
              },
            ],
          },
        },
      ]);

      const existingOrdersMap = new Map(existingOrders.map((order: any) => [order.orderId, order]));

      // eslint-disable-next-line unicorn/no-array-reduce
      orders = rows.reduce<Record<string, ExcelImportOrderPrice[]>>((acc, item) => {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        if (acc[item.orderId]) {
          acc[item.orderId].push(item);
        } else {
          acc[item.orderId] = [item];
        }

        return acc;
      }, {});

      // eslint-disable-next-line unicorn/no-array-reduce
      const validItems = Object.entries(orders).reduce<Record<string, ExcelImportOrderPrice[]>>(
        (acc, [orderId, items]) => {
          const orderDocument: any = existingOrdersMap.get(orderId);
          console.log('🚀 ~ StockOrderService ~ importOrderPrices ~ orderDocument:', orderDocument);
          const variants = items.map((item) => item.variant);

          if (!orderDocument) {
            for (const item of items) {
              results.push({
                ...item,
                result: 'Order not found',
              });
            }
          } else if (
            variants.length !== orderDocument.items.length ||
            variants.some((variant) => !orderDocument.items.some((item: any) => item.variant === variant))
          ) {
            for (const item of items) {
              results.push({
                ...item,
                result: 'Order has different variants',
              });
            }
          } else if (
            orderDocument.status === StockOrderStatus.Pending ||
            orderDocument.status === StockOrderStatus.ShipmentReceived ||
            orderDocument.status === StockOrderStatus.Fulfillment ||
            orderDocument.status === StockOrderStatus.Manifest ||
            orderDocument.status === StockOrderStatus.USArrival ||
            orderDocument.status === StockOrderStatus.InTransit ||
            orderDocument.status === StockOrderStatus.Delivered ||
            orderDocument.status === StockOrderStatus.TrackingHold ||
            orderDocument.status === StockOrderStatus.Completed ||
            orderDocument.status === StockOrderStatus.Refunded ||
            orderDocument.status === StockOrderStatus.Canceled
          ) {
            for (const item of items) {
              const parseResult = ExcelImportOrderPriceZod.safeParse({
                ...item,
                isProd: process.env.IS_PROD !== undefined,
              });

              if (parseResult.success) {
                // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
                if (acc[orderId]) {
                  acc[orderId].push(parseResult.data);
                } else {
                  acc[orderId] = [parseResult.data];
                }
              }
            }
          } else {
            for (const item of items) {
              results.push({
                ...item,
                result: 'Order is not pending',
              });
            }
          }

          return acc;
        },
        {},
      );

      for (const [orderId, items] of Object.entries(validItems)) {
        // eslint-disable-next-line no-await-in-loop
        await this.updateManyOrderPrice(
          items,
          existingOrders.find((order: any) => order.orderId === orderId),
          user,
        );

        for (const item of items) {
          results.push({
            ...item,
            result: 'Success',
          });
        }
      }

      // await this.updateManyOrderPrice(validOrders, existingOrdersMap, user);
    } catch (error) {
      console.log('🚀 ~ OrderService ~ importOrderTrackings ~ error:', error);
    }

    const renamedOrders = results.map((item) => this.reverseRenameOrderPrice(item));

    const csvString = csvFormat(renamedOrders);
    // console.log('🚀 ~ OrderService ~ importOrderTrackings ~ csvString:', csvString);

    return Buffer.from(csvString, 'utf8');
  }

  reverseRenameOrderItemInfo(order: ExcelImportOrderItemInfoDto) {
    console.log('\u001B[36m 🚀 INFO: 🔥 reverseRenameOrderItemInfo 🔥 order 👇\n \u001B[0m', order);

    const renamedOrder = {};

    for (const key in order) {
      if (key in STOCK_ORDER_ITEM_INFO_IMPORT_HEADERS) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[STOCK_ORDER_ITEM_INFO_IMPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrderItemInfo;
  }

  renameOrderItemInfo(order: ExcelImportOrderItemInfoDto) {
    const renamedOrder = {};

    const normalizedHeaders = Object.fromEntries(
      Object.entries(REVERSED_STOCK_ORDER_ITEM_INFO_IMPORT_HEADERS).map(([k, v]) => [k.trim().toLowerCase(), v]),
    );

    for (const key in order) {
      if (key.trim().toLowerCase() in normalizedHeaders) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[normalizedHeaders[key.trim().toLowerCase()]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrderItemInfoDto;
  }

  cleanUpdateItemInfoDataFromCSV(fileContent: string) {
    const d3Object = csvParse(fileContent.trim());

    const rows: ExcelImportOrderItemInfoDto[] = [];

    for (const order of d3Object) {
      const renamedOrder = this.renameOrderItemInfo(order as unknown as ExcelImportOrderItemInfoDto);
      rows.push(renamedOrder);
    }

    return rows.filter((item) => item.orderId);
  }

  async updateManyOrderItemInfo(
    toUpdate: ExcelImportOrderItemInfo[],
    orderDocument: any,
    user: UserDocument,
    batchSize = 500,
  ) {
    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const updateOperations = toUpdate
        .map((item) => {
          if (!orderDocument) {
            return null;
          }

          return {
            updateOne: {
              filter: { orderId: orderDocument._id, variant: item.variant },
              update: {
                $set: {
                  ...(orderDocument.isPaid ? {} : { externalLink: item.productLink }),
                  ...([StockOrderStatus.ShipmentReceived].includes(orderDocument.status) ? { sku: item.sku } : {}),
                  ...([
                    StockOrderStatus.ShipmentReceived,
                    StockOrderStatus.Fulfillment,
                    StockOrderStatus.ShipmentReceived,
                  ].includes(orderDocument.status)
                    ? { localTracking: item.localTracking }
                    : {}),
                },
              },
            },
            orderId: orderDocument._id,
            variant: item.variant,
          };
        })
        .filter((update) => update !== null);

      console.log('🚀 ~ StockOrderService ~ updateOperations:', JSON.stringify(updateOperations, null, 2));

      const result: any = {};

      // Process updates in batches with transaction
      for (let i = 0; i < updateOperations.length; i += batchSize) {
        const batch = updateOperations.slice(i, i + batchSize);

        if (batch.length > 0) {
          const batchResult = await this.stockLineItemModel.bulkWrite(batch, { session });

          for (const op of batch) {
            const item = toUpdate.find((order) => order.orderId === op.orderId);

            if (item) {
              item.result = 'Success';
            }
          }

          result.modifiedCount = (result.modifiedCount || 0) + batchResult.modifiedCount;
          result.matchedCount = (result.matchedCount || 0) + batchResult.matchedCount;
          result.upsertedCount = (result.upsertedCount || 0) + batchResult.upsertedCount;
          result.upsertedIds = { ...result.upsertedIds, ...batchResult.upsertedIds };
        }
      }

      // Commit transaction if everything succeeded
      await session.commitTransaction();

      return result;
    } catch (error) {
      // Rollback transaction on error
      await session.abortTransaction();

      console.error('Failed to update order prices:', error);

      // Mark all items as failed
      for (const item of toUpdate) {
        item.result = `Failed: ${(error as Error).message}`;
      }

      throw error;
    } finally {
      // End session
      await session.endSession();
    }
  }

  async importOrderItemInfo(importOrderItemInfoDto: ImportOrdersDto, user: UserDocument): Promise<Buffer> {
    const { fileContent } = importOrderItemInfoDto;

    const rows: ExcelImportOrderItemInfoDto[] = this.cleanUpdateItemInfoDataFromCSV(fileContent);
    let orders: Record<string, ExcelImportOrderItemInfoDto[]> = {};
    const results: ExcelImportOrderItemInfoDto[] = [];

    try {
      const existingOrders = await this.stockOrderRepository.raw([
        {
          $match: {
            orderId: { $in: rows.map((item) => item.orderId) },
          },
        },
        {
          $lookup: {
            from: 'stockOrderItems',
            localField: 'lineItemIds',
            foreignField: '_id',
            as: 'items',
            pipeline: [
              {
                $project: {
                  variant: 1,
                  quantity: 1,
                },
              },
            ],
          },
        },
      ]);

      const existingOrdersMap = new Map(existingOrders.map((order: any) => [order.orderId, order]));

      // eslint-disable-next-line unicorn/no-array-reduce
      orders = rows.reduce<Record<string, ExcelImportOrderItemInfoDto[]>>((acc, item) => {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        if (acc[item.orderId]) {
          acc[item.orderId].push(item);
        } else {
          acc[item.orderId] = [item];
        }

        return acc;
      }, {});

      // eslint-disable-next-line unicorn/no-array-reduce
      const validItems = Object.entries(orders).reduce<Record<string, ExcelImportOrderItemInfoDto[]>>(
        (acc, [orderId, items]) => {
          const orderDocument: any = existingOrdersMap.get(orderId);
          console.log('🚀 ~ StockOrderService ~ importOrderPrices ~ orderDocument:', orderDocument);

          if (orderDocument) {
            for (const item of items) {
              const parseResult = ExcelImportOrderItemInfoZod.safeParse(item);

              if (parseResult.success) {
                // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
                if (acc[orderId]) {
                  acc[orderId].push(parseResult.data);
                } else {
                  acc[orderId] = [parseResult.data];
                }
              }
            }
          } else {
            for (const item of items) {
              results.push({
                ...item,
                result: 'Order not found',
              });
            }
          }

          return acc;
        },
        {},
      );

      for (const [orderId, items] of Object.entries(validItems)) {
        // eslint-disable-next-line no-await-in-loop
        await this.updateManyOrderItemInfo(
          items,
          existingOrders.find((order: any) => order.orderId === orderId),
          user,
        );

        for (const item of items) {
          results.push({
            ...item,
            result: 'Success',
          });
        }
      }

      // await this.updateManyOrderPrice(validOrders, existingOrdersMap, user);
    } catch (error) {
      console.log('🚀 ~ OrderService ~ importOrderTrackings ~ error:', error);
    }

    const renamedOrders = results.map((item) => this.reverseRenameOrderItemInfo(item));

    const csvString = csvFormat(renamedOrders);
    // console.log('🚀 ~ OrderService ~ importOrderTrackings ~ csvString:', csvString);

    return Buffer.from(csvString, 'utf8');
  }

  renameOrderItemWeight(order: ExcelImportOrderItemWeightDto) {
    const renamedOrder = {};

    const normalizedHeaders = Object.fromEntries(
      Object.entries(REVERSED_STOCK_ORDER_ITEM_WEIGHT_IMPORT_HEADERS).map(([k, v]) => [k.trim().toLowerCase(), v]),
    );

    for (const key in order) {
      if (key.trim().toLowerCase() in normalizedHeaders) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedOrder[normalizedHeaders[key.trim().toLowerCase()]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrderItemWeightDto;
  }

  cleanUpdateItemWeightDataFromCSV(fileContent: string) {
    const d3Object = csvParse(fileContent.trim());

    const rows: ExcelImportOrderItemWeightDto[] = [];

    for (const order of d3Object) {
      const renamedOrder = this.renameOrderItemWeight(order as unknown as ExcelImportOrderItemWeightDto);
      rows.push(renamedOrder);
    }

    return rows.filter((item) => item.orderId);
  }

  async updateManyOrderItemWeight(
    toUpdate: ExcelImportOrderItemWeight[],
    orderDocument: any,
    user: UserDocument,
    batchSize = 500,
  ) {
    console.log('🚀 ~ StockOrderService ~ toUpdate:', toUpdate);
    let adjustmentFees = 0;
    const session = await this.connection.startSession();
    session.startTransaction();

    const itemUpdates = await this.stockLineItemRepository.findAll({
      variant: { $in: toUpdate.map((item) => item.variant) },
      orderId: orderDocument._id,
    });
    console.log('🚀 ~ StockOrderService ~ itemUpdates:', itemUpdates);

    try {
      const updateOperations = toUpdate
        .map((item) => {
          if (!orderDocument) {
            return null;
          }

          const itemUpdate = itemUpdates.find((update) => update.variant === item.variant);

          if (!itemUpdate) {
            return null;
          }

          const newShipFee = new Big(item.weight)
            .div(1000)
            .mul(process.env.IS_PROD ? UAT_STOCK_SHIP_FEE : UAT_STOCK_SHIP_FEE)
            .toNumber();

          const newTotalItemShipFee = new Big(newShipFee).mul(itemUpdate.quantity).toNumber();
          const oldTotalItemShipFee = new Big(itemUpdate.shipFee).mul(itemUpdate.quantity).toNumber();

          const adjustmentFee = new Big(newTotalItemShipFee).sub(oldTotalItemShipFee).toNumber();
          adjustmentFees = new Big(adjustmentFees).add(adjustmentFee).toNumber();

          console.log(
            '🚀 ~ StockOrderService ~ updateManyOrderItemWeight ~ orderDocument.status:',
            orderDocument.status,
          );

          return {
            updateOne: {
              filter: { orderId: orderDocument._id, variant: item.variant },
              update: {
                $set: {
                  ...(adjustmentFee > 0
                    ? {
                        weight: item.weight,
                        shipFee: newShipFee,
                      }
                    : {}),
                },
              },
            },
            orderId: orderDocument._id,
            variant: item.variant,
          };
        })
        .filter((update) => update !== null);

      const result: any = {};

      console.log(
        '🚀 ~ StockOrderService ~ updateManyOrderItemWeight ~ updateOperations:',
        JSON.stringify(updateOperations, null, 2),
      );

      // Process updates in batches with transaction
      for (let i = 0; i < updateOperations.length; i += batchSize) {
        const batch = updateOperations.slice(i, i + batchSize);

        if (batch.length > 0) {
          const batchResult = await this.stockLineItemModel.bulkWrite(batch, { session });

          for (const op of batch) {
            const item = toUpdate.find((order) => order.orderId === op.orderId);

            if (item) {
              item.result = 'Success';
            }
          }

          result.modifiedCount = (result.modifiedCount || 0) + batchResult.modifiedCount;
          result.matchedCount = (result.matchedCount || 0) + batchResult.matchedCount;
          result.upsertedCount = (result.upsertedCount || 0) + batchResult.upsertedCount;
          result.upsertedIds = { ...result.upsertedIds, ...batchResult.upsertedIds };
        }
      }

      const itemsWeightByOrder: Array<{
        _id: string;
        totalWeight: number;
      }> = await this.stockLineItemRepository.raw([
        {
          $match: { orderId: orderDocument._id },
        },
        {
          $group: {
            _id: '$orderId',
            totalWeight: { $sum: { $multiply: ['$weight', '$quantity'] } },
          },
        },
      ]);

      const totalWeight = itemsWeightByOrder[0].totalWeight;
      const newLabelFee = orderDocument.tracking?.trackingNumber ? 0 : totalWeight > 350 ? 7.99 : 5.99;

      adjustmentFees = new Big(adjustmentFees).add(newLabelFee).sub(orderDocument.labelFee).round(2, 3).toNumber();

      await this.stockOrderRepository.updateOne(
        { _id: orderDocument._id },
        {
          $set: {
            labelFee: newLabelFee,
            ...(adjustmentFees > 0
              ? {
                  adjustmentFee: adjustmentFees,
                  total: new Big(orderDocument.total).add(adjustmentFees).round(2, 3).toNumber(),
                  status: StockOrderStatus.ShipmentReceived,
                }
              : {}),
          },
        },
      );

      // Commit transaction if everything succeeded
      await session.commitTransaction();

      return result;
    } catch (error) {
      // Rollback transaction on error
      await session.abortTransaction();

      console.error('Failed to update order prices:', error);

      // Mark all items as failed
      for (const item of toUpdate) {
        item.result = `Failed: ${(error as Error).message}`;
      }

      throw error;
    } finally {
      // End session
      await session.endSession();
    }
  }

  async importOrderItemWeight(importOrderItemInfoDto: ImportOrdersDto, user: UserDocument): Promise<Buffer> {
    const { fileContent } = importOrderItemInfoDto;

    const rows: ExcelImportOrderItemWeightDto[] = this.cleanUpdateItemWeightDataFromCSV(fileContent);
    let orders: Record<string, ExcelImportOrderItemWeightDto[]> = {};
    const results: ExcelImportOrderItemWeightDto[] = [];

    try {
      const existingOrders = await this.stockOrderRepository.raw([
        {
          $match: {
            orderId: { $in: rows.map((item) => item.orderId) },
          },
        },
        {
          $lookup: {
            from: 'stockOrderItems',
            localField: 'lineItemIds',
            foreignField: '_id',
            as: 'items',
            pipeline: [
              {
                $project: {
                  variant: 1,
                  quantity: 1,
                },
              },
            ],
          },
        },
      ]);

      const existingOrdersMap = new Map(existingOrders.map((order: any) => [order.orderId, order]));

      // eslint-disable-next-line unicorn/no-array-reduce
      orders = rows.reduce<Record<string, ExcelImportOrderItemWeightDto[]>>((acc, item) => {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        if (acc[item.orderId]) {
          acc[item.orderId].push(item);
        } else {
          acc[item.orderId] = [item];
        }

        return acc;
      }, {});

      // eslint-disable-next-line unicorn/no-array-reduce
      const validItems = Object.entries(orders).reduce<Record<string, ExcelImportOrderItemWeightDto[]>>(
        (acc, [orderId, items]) => {
          const orderDocument: any = existingOrdersMap.get(orderId);

          if (orderDocument) {
            if (orderDocument.type === STOCK_ORDER_TYPE.SYSTEM) {
              for (const item of items) {
                results.push({
                  ...item,
                  result: 'Update weight only apply for beta version',
                });
              }
            } else if (orderDocument.status === StockOrderStatus.ShipmentReceived) {
              for (const item of items) {
                const parseResult = ExcelImportOrderItemWeightZod.safeParse(item);
                const exist = orderDocument.items.find((i: any) => i.variant === item.variant);

                if (!exist) {
                  results.push({
                    ...item,
                    result: 'Item not found',
                  });
                } else if (parseResult.success) {
                  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
                  if (acc[orderId]) {
                    acc[orderId].push(parseResult.data);
                  } else {
                    acc[orderId] = [parseResult.data];
                  }
                }
              }
            } else {
              for (const item of items) {
                results.push({
                  ...item,
                  result: 'Update weight only apply for shipment received',
                });
              }
            }
          } else {
            for (const item of items) {
              results.push({
                ...item,
                result: 'Order not found',
              });
            }
          }

          return acc;
        },
        {},
      );

      for (const [orderId, items] of Object.entries(validItems)) {
        // eslint-disable-next-line no-await-in-loop
        await this.updateManyOrderItemWeight(
          items,
          existingOrders.find((order: any) => order.orderId === orderId),
          user,
        );

        for (const item of items) {
          results.push({
            ...item,
            result: 'Success',
          });
        }
      }
    } catch (error) {
      console.log('🚀 ~ OrderService ~ importOrderTrackings ~ error:', error);
    }

    const renamedOrders = results.map((item) => this.reverseRenameOrderItemInfo(item));

    const csvString = csvFormat(renamedOrders);

    return Buffer.from(csvString, 'utf8');
  }

  async updateManyOrderTracking(
    toUpdate: ExcelImportOrderTracking[],
    existingOrdersMap: Map<string, StockOrderDocument>, // Sử dụng Map thay vì mảng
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

    // Thực hiện các cập nhật hàng loạt theo batch
    const result: any = {};

    for (let i = 0; i < updateOperations.length; i += batchSize) {
      const batch = updateOperations.slice(i, i + batchSize);

      if (batch.length > 0) {
        try {
          // @ts-expect-error batch
          // eslint-disable-next-line no-await-in-loop
          const batchResult = await this.stockOrderModel.bulkWrite(batch);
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

  cleanDataFromCSV(fileContent: string) {
    const d3Object = csvParse(fileContent.trim());

    const trackingRows: ExcelImportOrderTracking[] = [];

    for (const order of d3Object) {
      const renamedOrder = this.renameOrderTracking(order as unknown as ExcelImportOrderTracking);
      trackingRows.push(renamedOrder);
    }

    return trackingRows.filter((item) => item.orderId);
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

  async importOrderTrackings(importOrderTrackingsDto: ImportOrderTrackingsDto, user: UserDocument): Promise<Buffer> {
    const { fileContent } = importOrderTrackingsDto;

    const trackingRows: ExcelImportOrderTracking[] = this.cleanDataFromCSV(fileContent);

    console.log('\u001B[36m 🚀 INFO: 🔥 importOrderTrackings 🔥 trackingRows 👇\n \u001B[0m', trackingRows);

    try {
      const existingOrders = await this.stockOrderRepository.findAll(
        {
          orderId: { $in: trackingRows.map((item) => item.orderId) },
        },
        {
          select: ['_id', 'orderId', 'tracking'],
        },
      );

      // Chuyển đổi existingOrders thành Map để truy xuất nhanh hơn
      const existingOrdersMap = new Map(existingOrders.map((order) => [order.orderId, order]));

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
        } else if (orderDocument.tracking?.trackingNumber && orderDocument.tracking.shippingLabelUrl) {
          item.result = 'Tracking number and shipping label url already exist (Import not allowed)';
        } else {
          acc.push(item);
          seenOrderIds.add(item.orderId);
        }

        return acc;
      }, []);

      // console.log('🚀 ~ OrderService ~ importOrderTrackings ~ validOrders:', validOrders);
      console.log('\u001B[36m 🚀 INFO: 🔥 validOrders 🔥 validOrders 👇\n \u001B[0m', validOrders);

      await this.updateManyOrderTracking(validOrders, existingOrdersMap, user);
    } catch (error) {
      console.log('🚀 ~ OrderService ~ importOrderTrackings ~ error:', error);
    }

    const renamedOrders = trackingRows.map((item) => this.reverseRenameOrderTracking(item));

    const csvString = csvFormat(renamedOrders);
    // console.log('🚀 ~ OrderService ~ importOrderTrackings ~ csvString:', csvString);

    return Buffer.from(csvString, 'utf8');
  }

  async updateTracking(
    id: string,
    updateOrderTrackingDto: UpdateOrderTrackingDto,
    user: UserDocument,
  ): Promise<boolean> {
    const { trackingNumber, shippingLabelUrl } = updateOrderTrackingDto;

    try {
      await this.stockOrderRepository.updateOne(
        { _id: id },
        {
          tracking: { trackingNumber, shippingLabelUrl },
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
    } catch (error) {
      console.error('Failed to update tracking:', error);

      throw error;
    }

    return true;
  }

  async refetchTracking(user: UserDocument): Promise<number> {
    const now = new Date();
    const ONE_HOUR_AGO = new Date(now.getTime() - ONE_HOUR);

    // eslint-disable-next-line unicorn/no-await-expression-member
    const trackingLimiter = pLimit(CONCURRENCY_LIMIT);

    const toUpdateTrackings = await this.stockOrderRepository.findAll(
      {
        // trackingStatus: {
        //   $in: [TrackingStatus.PickupHeld, TrackingStatus.Returned, TrackingStatus.AdditionalActions],
        // },
        // externalId: '576764231642550452',
        // trackingStatus: OrderStatus.Delivered,
        status: {
          $in: [StockOrderStatus.USArrival],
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

            if (this.ignoreStockOrderTrackingStatus(order.trackingStatus!, status)) {
              return null;
            }

            const mappedStatus = TRACKING_STATUS_MAP[status as (typeof KNOWN_STATUSES)[number]];
            console.log('🚀 ~ OrderService ~ trackingLimiter ~ mappedStatus:', mappedStatus, order.orderId);

            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            if (!mappedStatus) {
              throw new BadRequestException(`Invalid status: ${status}`);
            }

            let shouldUpdateStatus = false;
            let newOrderStatus: StockOrderStatus | undefined;
            // let trackingException: string | undefined;

            let deliveredDate: undefined | Date;
            let outForDeliveryDate: undefined | Date;

            switch (mappedStatus) {
              case TrackingStatus.Delivered: {
                newOrderStatus = StockOrderStatus.Delivered;
                deliveredDate = getTrackingDate(detail);

                break;
              }

              case TrackingStatus.Returned: {
                newOrderStatus = StockOrderStatus.TrackingHold;

                break;
              }

              case TrackingStatus.AdditionalActions: {
                newOrderStatus = StockOrderStatus.TrackingHold;

                break;
              }

              case TrackingStatus.PickupHeld: {
                newOrderStatus = StockOrderStatus.TrackingHold;

                break;
              }
              // No default
            }

            if (order.status === StockOrderStatus.USArrival) {
              shouldUpdateStatus = true;
            }

            let updateData: UpdateQuery<StockOrderEntity> = {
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
              } else if (newOrderStatus === StockOrderStatus.TrackingHold) {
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

            await this.stockOrderRepository.updateOne({ _id: order._id }, updateData);
          }
        } catch (error) {
          console.error(`Error fetching status for tracking ${order.tracking?.trackingNumber}:`, error);
        }
      }),
    );

    await Promise.all(updatePromises);

    return toUpdateTrackings.length;
  }

  async refreshSingleOrderTracking(orderId: string, _: UserDocument): Promise<StockOrderEntity | null> {
    const now = new Date();
    const order = await this.stockOrderRepository.findOne(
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

    if (status) {
      if (!Object.keys(TRACKING_STATUS_MAP).includes(status)) {
        throw new BadRequestException(`Invalid status: ${status}`);
      }

      // check ignore status
      if (this.ignoreStockOrderTrackingStatus(order.trackingStatus!, status)) {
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

      return await this.stockOrderRepository.findOneByIdAndUpdate(order._id, {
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

  async updateStockOrderInfo(itemId: string, updateStockOrderInfoDto: UpdateStockOrderInfoDto): Promise<void> {
    const { sku, externalLink, barcode, localTracking } = updateStockOrderInfoDto;

    const item = await this.stockLineItemRepository.findOne(
      { _id: itemId },
      {
        populate: {
          path: 'order',
          select: ['status', 'isPaid'],
        },
      },
    );

    console.log('🚀 ~ StockOrderService ~ updateStockOrderInfo ~ item:', item);

    if (!item) {
      throw new BadRequestException('Item not found');
    }

    try {
      await this.stockLineItemRepository.updateOne(
        { _id: itemId },
        {
          $set: {
            sku,
            ...(item.order?.isPaid
              ? {}
              : {
                  externalLink,
                }),
            barcode,
            ...([
              StockOrderStatus.Pending,
              StockOrderStatus.ShipmentReceived,
              StockOrderStatus.Fulfillment,
              StockOrderStatus.Manifest,
              StockOrderStatus.USArrival,
              StockOrderStatus.InTransit,
              StockOrderStatus.Delivered,
              StockOrderStatus.TrackingHold,
              StockOrderStatus.Completed,
              StockOrderStatus.Refunded,
              StockOrderStatus.Canceled,
            ].includes(item.order?.status as StockOrderStatus)
              ? {
                  localTracking,
                }
              : {}),
          },
        },
      );
    } catch (error) {
      console.error('Failed to update stock order info:', error);

      throw error;
    }
  }
}
