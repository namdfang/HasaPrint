/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-redundant-type-constituents */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable sonarjs/cognitive-complexity */
/* eslint-disable quote-props */
import { AmqpConnection, RabbitPayload, RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { Controller } from '@nestjs/common';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
// import fs from 'fs';
import {
  DROPSHIP_ORDER_EXPORT_HEADERS,
  DROPSHIP_ORDER_TYPE,
  ExportStatus,
  FileType,
  MAX_LIMIT,
  ORDER_EXPORT_HEADERS,
  OrderStatus,
  RoleType,
  STOCK_ORDER_EXPORT_HEADERS,
  STOCK_ORDER_TYPE,
  TRACKING_EXPORT_HEADERS,
  TRANSACTION_EXPORT_HEADERS,
  TransactionMethod,
  TransactionType,
} from 'shared';
import * as XLSX from 'xlsx';

import { ApiConfigService } from '@/shared/services';

import { DropShipOrderService } from '../dropship-order/dropship-order.service';
import type { OrderDocument } from '../order/order.entity';
import { OrderService } from '../order/order.service';
import type { TrackingDocument } from '../tracking/tracking.entity';
import { TrackingService } from '../tracking/tracking.service';
import type { TransactionDocument } from '../transaction/transaction.entity';
import { TransactionService } from '../transaction/transaction.service';
import { UploadService } from '../upload/upload.service';
import { UserService } from '../user/user.service';
import { ExportRepository } from './export.repository';
import { StockOrderService } from '../stock-order/stock-order.service';

dayjs.extend(utc);
dayjs.extend(timezone);

@Controller()
export class ExportConsumer {
  constructor(
    private readonly userService: UserService,
    private orderService: OrderService,
    private dropshipOrderService: DropShipOrderService,
    private stockOrderService: StockOrderService,
    private trackingService: TrackingService,
    private readonly transactionService: TransactionService,
    private uploadService: UploadService,
    private exportRepository: ExportRepository,
    private readonly amqpConnection: AmqpConnection,
    private readonly configService: ApiConfigService,
  ) {}

  @RabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.order',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.order',
  })
  async handleExportOrder(@RabbitPayload() data: { exportId: string }): Promise<void> {
    const { exportId } = data;
    console.log('🚀 ~ ExportConsumer ~ handleExportPayment ~ exportId:', exportId);

    const recordExport = await this.exportRepository.findOneById(exportId);

    if (!recordExport) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      return;
    }

    const user = await this.userService.getUserById(recordExport.userId);

    try {
      const filter = recordExport.meta?.filter || {};
      console.log('🚀 ~ ExportConsumer ~ handleExportOrder ~ filter:', filter);
      const ordersData: { data: OrderDocument[]; total: number } = await this.orderService.getOrders(
        {
          from: new Date(recordExport.from),
          to: new Date(recordExport.to),
          page: 1,
          limit: MAX_LIMIT,
          ...filter,
          isExport: true,
        },
        user,
      );
      console.log('🚀 ~ ExportConsumer ~ handleExportOrder ~ ordersData:', ordersData.data.length);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ordersExports: any = [];

      let totalQuantity = 0;
      let totalMoney = 0;
      let totalItem = 0;

      for (const order of ordersData.data) {
        for (let i = 0; i < order.lineItems!.length; i++) {
          const lineItem = order.lineItems![i];
          const options = lineItem.variantLabel.split(' / ');
          const quantity = lineItem.quantity;

          totalQuantity += quantity;
          //kế toán không cần tính tiền cho các đơn đã refunded
          totalMoney +=
            order.status === OrderStatus.Refunded &&
            (user.role?.name === RoleType.Accountant || (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin))
              ? 0
              : lineItem.total;
          totalItem += 1;

          ordersExports.push({
            externalId: order.externalId || '',
            orderCode: order.code || '',
            store: order.store?.name || '',
            labelService: order.labelService,
            shippingMethod: order.shippingMethod,
            shippingType: order.shippingType,
            status: order.status,
            trackingStatus: order.trackingStatus,
            idPaid: order.isPaid ? 'Paid' : 'Unpaid',
            firstName: order.shippingAddress?.firstName || '',
            lastName: order.shippingAddress?.lastName || '',
            email: order.shippingAddress?.email || '',
            phone: order.shippingAddress?.phone || '',
            country: order.shippingAddress?.country || '',
            region: order.shippingAddress?.region || '',
            addressLine1: order.shippingAddress?.addressLine1 || '',
            addressLine2: order.shippingAddress?.addressLine2 || '',
            city: order.shippingAddress?.city || '',
            zip: order.shippingAddress?.zip || '',
            provider: order.provider?.name || '',
            providerCode: order.provider?.code || '',
            productName: lineItem.productTitle || '',
            variantId: lineItem.variantCode, // lineItem.variantId || '',
            variantSku: lineItem.variantSku || '',
            variantLabel: lineItem.variantLabel || '',
            printArea: '1 side',
            quantity,
            frontArtworkUrl: lineItem.frontArtwork?.url || '',
            backArtworkUrl: lineItem.backArtwork?.url || '',
            leftArtworkUrl: lineItem.leftArtwork?.url || '',
            rightArtworkUrl: lineItem.rightArtwork?.url || '',
            collarArtworkUrl: lineItem.collarArtwork?.url || '',
            mockupUrl1: (lineItem.mockups && lineItem.mockups[0]?.url) || '',
            mockupUrl2: (lineItem.mockups && lineItem.mockups[1]?.url) || '',
            shippingLabelUrl: order.labelFile?.url || '',
            trackingNumber: order.tracking?.trackingNumber || '',
            sellerNote: order.sellerNote || '',
            subTotalOrder: i === 0 ? order.subTotal || 0 : 0,
            factoryPrice: i === 0 ? order.baseCost || 0 : 0,
            orderTotal: order.total || '',
            //kế toán không cần tính tiền cho các đơn đã refunded
            // itemTotal:
            //   order.status === OrderStatus.Refunded &&
            //   (user.role?.name === RoleType.Accountant || (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin))
            //     ? 0
            //     : lineItem.subTotal || '',
            itemTotal: lineItem.total || 0,
            refundAmount: order.refundAmount || 0,
            refundPercentage: order.refundPercentage || 0,
            providerPrice: lineItem.providerPrice || '',
            extraItemFee: lineItem.extraItemFee || '',
            expeditedFee: lineItem.expeditedFee || '',
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            shippingFee: i === 0 ? order.shippingFee || '' : '',
            variantShippingFee: lineItem.shippingFee || '',
            variantBasePrice: lineItem.basePrice || '',
            variantOriginalPrice: lineItem.variantOriginalPrice || '',
            // @ts-expect-error barCodeUrl
            barCodeUrl: order.barCodeUrl || '',
            // @ts-expect-error qrCodeUrl
            qrCodeUrl: order.qrCodeUrl || '',
            createdAt: order.createdAt || '',
            updatedAt: order.updatedAt || '',
            sellerEmail: order.user?.email || '',
            sellerName: order.user?.fullName || '',
            department: order.user?.department?.name || '',
            erpUser: order.erpUser || '',
            erpShopCode: order.erpShopCode || '',
            erpDepartment: order.erpDepartment || '',
            providerOptionalSku: lineItem.providerOptionalSku || '',
            shipOutDate: order.shipOutDate || '',
            shipmentReceivedDate: order.shipmentReceivedDate || '',
            manifestDate: order.manifestDate || '',
            usArrivalDate: order.usArrivalDate || '',
            client: `${order.user?.fullName} (${order.user?.email})`,
            carrierReceiveDate: order.carrierReceiveDate || '',
            ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Accountant, RoleType.Logistics].includes(
              user.role?.name as RoleType,
            )
              ? {
                  pendingDate: order.logs.find((log: any) => log.status === OrderStatus.Pending)?.date || '',
                  deliveryDate: order.logs.find((log: any) => log.status === OrderStatus.Delivered)?.date || '',
                  cancelDate:
                    order.logs.find(
                      (log: any) => log.status === OrderStatus.Canceled || log.status === OrderStatus.Refunded,
                    )?.date || '',
                }
              : {}),
          });
        }
      }

      ordersExports.push({
        externalId: 'Total',
        quantity: totalQuantity,
        itemTotal: totalMoney,
      });

      const ws = XLSX.utils.json_to_sheet(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        ordersExports.map((exportedOrder: Record<string, unknown>) => this.renameOrder(exportedOrder)),
      );
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      XLSX.utils.sheet_add_json(ws, ordersExports, { origin: 'A2', skipHeader: true });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      const file = {
        originalname: `orders-${Date.now()}.xlsx`,
        buffer: excelBuffer,
        size: excelBuffer.length,
        mimetype: 'application/xlsx',
        encoding: 'binary',
        fieldname: 'file',
      };
      console.log('🚀 ~ ExportConsumer ~ handleExportOrder ~ file:', file);

      // fs.writeFileSync('file.xlsx', excelBuffer);

      const uploadedFile = await this.uploadService.uploadXLSX(file, FileType.ExportOrder);
      console.log('🚀 ~ ExportConsumer ~ handleExportOrder ~ uploadedFile:', uploadedFile);

      await this.exportRepository.updateOne(
        { _id: exportId },
        {
          total: ordersData.total,
          status: ExportStatus.Done,
          url: uploadedFile.url,
          meta: {
            ...recordExport.meta,
            export: {
              totalQuantity,
              totalMoney,
              totalItem,
              totalOrders: ordersData.total,
            },
          },
          summary: `Total Orders: ${ordersData.total} - Items: ${totalItem} - Total Quantity: ${totalQuantity} - Money: $${totalMoney.toFixed(2)}`,
        },
      );

      const notificationMessage =
        `Request export orders:\n` +
        `- From: ${recordExport.from}\n` +
        `- To: ${recordExport.to}\n` +
        `- Status: ${ExportStatus.Done}\n` +
        `- URL: ${this.configService.cdn.url}/${this.stripBucket(uploadedFile.url)}\n`;

      await this.amqpConnection.publish(
        process.env.RABBITMQ_MAIN_EXCHANGE!,
        process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
        {
          userId: user._id,
          message: notificationMessage,
        },
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      throw error;
    }
  }

  renameOrder(order: Record<string, unknown>) {
    const renamedOrder = {};

    for (const key in order) {
      if (key in ORDER_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedOrder[ORDER_EXPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder;
  }

  private stripBucket(path: string): string {
    const bucketName = process.env.AWS_S3_IMAGES_BUCKET_NAME || '';

    return bucketName && path.startsWith(bucketName + '/') ? path.slice(bucketName.length + 1) : path;
  }

  @RabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.dropship-order',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.dropship-order',
  })
  async handleExportDropShipOrder(@RabbitPayload() data: { exportId: string }): Promise<void> {
    const { exportId } = data;
    // console.log('🚀 ~ ExportConsumer ~ handleExportPayment ~ exportId:', exportId);

    const recordExport = await this.exportRepository.findOneById(exportId);

    if (!recordExport) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      return;
    }

    const user = await this.userService.getUserById(recordExport.userId);

    try {
      const filter = recordExport.meta?.filter || {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ordersData: { data: any[]; total: number } = await this.dropshipOrderService.getDropShipOrders(
        {
          from: new Date(recordExport.from),
          to: new Date(recordExport.to),
          page: 1,
          limit: MAX_LIMIT,
          ...filter,
        },
        user,
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ordersExports: Array<
        Record<Exclude<keyof typeof DROPSHIP_ORDER_EXPORT_HEADERS, 'fulfillmentFee'>, unknown | string> & {
          fulfillmentFee?: unknown | string;
        }
      > = [];

      let totalQuantity = 0;
      let totalMoney = 0;
      let totalItem = 0;

      const formatDate = (date: Date | string | undefined) => {
        if (!date) {
          return '';
        }

        return dayjs(date).tz('Asia/Bangkok').format('DD/MM/YYYY');
      };

      for (const order of ordersData.data) {
        totalQuantity += order.lineItems.reduce((acc: any, item: any) => acc + item.quantity, 0);
        totalItem += order.lineItems.length;
        totalMoney += order.total;

        for (const item of order.lineItems) {
          ordersExports.push({
            orderId: order.orderId || '',
            title: item.title || '',
            status: order.status || '',
            idPaid: order.isPaid ? 'Paid' : 'Unpaid',
            firstName: order.shippingAddress?.firstName || '',
            lastName: order.shippingAddress?.lastName || '',
            email: order.shippingAddress?.email || '',
            phone: order.shippingAddress?.phone || '',
            country: order.shippingAddress?.country || '',
            region: order.shippingAddress?.region || '',
            addressLine1: order.shippingAddress?.addressLine1 || '',
            addressLine2: order.shippingAddress?.addressLine2 || '',
            city: order.shippingAddress?.city || '',
            zip: order.shippingAddress?.zip || '',
            quantity: item.quantity || '',
            shippingLabelUrl: order.labelFile?.url || '',
            trackingNumber: order.tracking?.trackingNumber || '',
            sellerNote: order.sellerNote || '',
            createdAt: order.createdAt.toISOString() || '',
            updatedAt: order.updatedAt.toISOString() || '',
            imageLink: item.imageLink || '',
            externalLink: item.externalLink || '',
            productPrice: item.productPrice || '',
            weight: item.weight || '',
            dimensions: item.dimensions || '',
            shipFee: item.shipFee || '',
            localTracking: item.localTracking || '',
            variantId: item.variant || '',
            sku: item.sku || '',
            color: item.color || '',
            // eslint-disable-next-line unicorn/explicit-length-check
            size: item.size || '',
            baseCost:
              user.role?.name === RoleType.Accountant ||
              (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin) ||
              user.role?.name === RoleType.Logistics
                ? item.baseCost || 0
                : 0,
            orderTotal: order.total || '',
            refundAmount: order.refundAmount || 0,
            labelFee: order.labelFee || '',
            scanFee: order.scanFee || '',
            createdDate: order.createdDate || '',
            ...((!process.env.IS_PROD ||
              [RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant, RoleType.Logistics].includes(user.role?.name as RoleType)) && {
              fulfillmentFee: order.fulfillmentFee || 0,
            }),
            department: order.user?.department?.name || '',
            erpUser: order.erpUser || '',
            erpShopCode: order.erpShopCode || '',
            erpDepartment: order.erpDepartment || '',
            cnyPrice: item.cnyPrice || '',
            type: order.type === DROPSHIP_ORDER_TYPE.SYSTEM ? 'Direct' : 'External',
            sellerEmail: order.user?.email || '',
            ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics, RoleType.Accountant].includes(user.role?.name as RoleType)
              ? {
                  processingDate:
                    formatDate(order.logs.find((log: any) => log.status === OrderStatus.Processing)?.date) || '',
                  shipOutDate: formatDate(order.shipOutDate) || '',
                  shipmentReceivedDate: formatDate(order.shipmentReceivedDate) || '',
                  fulfillDate: formatDate(order.fulfillDate) || '',
                  manifestDate: formatDate(order.manifestDate) || '',
                  usArrivalDate: formatDate(order.usArrivalDate) || '',
                  inTransitDate: formatDate(order.inTransitDate) || '',
                  deliveredDate: formatDate(order.deliveredDate) || '',
                  carrierReceiveDate: formatDate(order.carrierReceiveDate) || '',
                  cancelDate:
                    formatDate(order.logs.find((log: any) => log.status === OrderStatus.Canceled)?.date) || '',
                  refundDate:
                    formatDate(order.logs.find((log: any) => log.status === OrderStatus.Refunded)?.date) || '',
                }
              : {
                  shipOutDate: '',
                  shipmentReceivedDate: '',
                  fulfillDate: '',
                  inTransitDate: '',
                  deliveredDate: '',
                  manifestDate: '',
                  usArrivalDate: '',
                  carrierReceiveDate: '',
                  cancelDate: '',
                  refundDate: '',
                  processingDate: '',
                }),
            purchaseAccount: item.purchaseAccount || '',
            purchaseOrderId: item.purchaseOrderIds?.join(';') || '',
          });
        }
      }

      // ordersExports.push({
      //   orderId: 'Total',
      //   quantity: totalQuantity,
      //   orderTotal: totalMoney,
      // });

      const ws = XLSX.utils.json_to_sheet(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        ordersExports.map((exportedOrder: Record<string, unknown>) => this.renameDropShipOrder(exportedOrder)),
      );
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      XLSX.utils.sheet_add_json(ws, ordersExports, { origin: 'A2', skipHeader: true });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      const file = {
        originalname: `orders-${Date.now()}.xlsx`,
        buffer: excelBuffer,
        size: excelBuffer.length,
        mimetype: 'application/xlsx',
        encoding: 'binary',
        fieldname: 'file',
      };

      const uploadedFile = await this.uploadService.uploadXLSX(file, FileType.ExportOrder);

      await this.exportRepository.updateOne(
        { _id: exportId },
        {
          total: ordersData.total,
          status: ExportStatus.Done,
          url: uploadedFile.url,
          meta: {
            ...recordExport.meta,
            export: {
              totalQuantity,
              totalMoney,
              totalItem,
              totalOrders: ordersData.total,
            },
          },
          summary: `Total Orders: ${ordersData.total} - Items: ${totalItem} - Total Quantity: ${totalQuantity} - Money: $${totalMoney.toFixed(2)}`,
        },
      );

      const notificationMessage =
        `Request export orders:\n` +
        `- From: ${recordExport.from}\n` +
        `- To: ${recordExport.to}\n` +
        `- Status: ${ExportStatus.Done}\n` +
        `- URL: ${this.configService.cdn.url}/${this.stripBucket(uploadedFile.url)}\n`;

      await this.amqpConnection.publish(
        process.env.RABBITMQ_MAIN_EXCHANGE!,
        process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
        {
          userId: user._id,
          message: notificationMessage,
        },
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      throw error;
    }
  }

  @RabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.stock-order',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.stock-order',
  })
  async handleExportStockOrder(@RabbitPayload() data: { exportId: string }): Promise<void> {
    const { exportId } = data;
    // console.log('🚀 ~ ExportConsumer ~ handleExportPayment ~ exportId:', exportId);

    const recordExport = await this.exportRepository.findOneById(exportId);

    if (!recordExport) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      return;
    }

    const user = await this.userService.getUserById(recordExport.userId);

    try {
      const filter = recordExport.meta?.filter || {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ordersData: { data: any[]; total: number } = await this.stockOrderService.getStockOrders(
        {
          from: new Date(recordExport.from),
          to: new Date(recordExport.to),
          page: 1,
          limit: MAX_LIMIT,
          ...filter,
        },
        user,
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ordersExports: Array<
        Record<Exclude<keyof typeof STOCK_ORDER_EXPORT_HEADERS, 'fulfillmentFee'>, unknown | string> & {
          fulfillmentFee?: unknown | string;
        }
      > = [];

      let totalQuantity = 0;
      let totalMoney = 0;
      let totalItem = 0;

      for (const order of ordersData.data) {
        totalQuantity += order.lineItems.reduce((acc: any, item: any) => acc + item.quantity, 0);
        totalItem += order.lineItems.length;
        totalMoney += order.total;

        for (const item of order.lineItems) {
          ordersExports.push({
            orderId: order.orderId || '',
            title: item.title || '',
            status: order.status || '',
            idPaid: order.isPaid ? 'Paid' : 'Unpaid',
            firstName: order.shippingAddress?.firstName || '',
            lastName: order.shippingAddress?.lastName || '',
            email: order.shippingAddress?.email || '',
            phone: order.shippingAddress?.phone || '',
            country: order.shippingAddress?.country || '',
            region: order.shippingAddress?.region || '',
            addressLine1: order.shippingAddress?.addressLine1 || '',
            addressLine2: order.shippingAddress?.addressLine2 || '',
            city: order.shippingAddress?.city || '',
            zip: order.shippingAddress?.zip || '',
            quantity: item.quantity || '',
            shippingLabelUrl: order.labelFile?.url || '',
            trackingNumber: order.tracking?.trackingNumber || '',
            sellerNote: order.sellerNote || '',
            createdAt: order.createdAt.toISOString() || '',
            updatedAt: order.updatedAt.toISOString() || '',
            imageLink: item.imageLink || '',
            externalLink: item.externalLink || '',
            productPrice: item.productPrice || '',
            weight: item.weight || '',
            dimensions: item.dimensions || '',
            shipFee: item.shipFee || '',
            localTracking: item.localTracking || '',
            variantId: item.variant || '',
            sku: item.sku || '',
            color: item.color || '',
            // eslint-disable-next-line unicorn/explicit-length-check
            size: item.size || '',
            baseCost:
              user.role?.name === RoleType.Accountant ||
              (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin) ||
              user.role?.name === RoleType.Logistics
                ? item.baseCost || 0
                : 0,
            orderTotal: order.total || '',
            refundAmount: order.refundAmount || 0,
            labelFee: order.labelFee || '',
            scanFee: order.scanFee || '',
            createdDate: order.createdDate || '',
            ...((!process.env.IS_PROD ||
              [RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant, RoleType.Logistics].includes(user.role?.name as RoleType)) && {
              fulfillmentFee: order.fulfillmentFee || 0,
            }),
            department: order.user?.department?.name || '',
            sellerEmail: order.user?.email || '',
          });
        }
      }

      // ordersExports.push({
      //   orderId: 'Total',
      //   quantity: totalQuantity,
      //   orderTotal: totalMoney,
      // });

      const ws = XLSX.utils.json_to_sheet(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        ordersExports.map((exportedOrder: Record<string, unknown>) => this.renameStockOrder(exportedOrder)),
      );
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      XLSX.utils.sheet_add_json(ws, ordersExports, { origin: 'A2', skipHeader: true });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      const file = {
        originalname: `orders-${Date.now()}.xlsx`,
        buffer: excelBuffer,
        size: excelBuffer.length,
        mimetype: 'application/xlsx',
        encoding: 'binary',
        fieldname: 'file',
      };

      const uploadedFile = await this.uploadService.uploadXLSX(file, FileType.ExportOrder);

      await this.exportRepository.updateOne(
        { _id: exportId },
        {
          total: ordersData.total,
          status: ExportStatus.Done,
          url: uploadedFile.url,
          meta: {
            ...recordExport.meta,
            export: {
              totalQuantity,
              totalMoney,
              totalItem,
              totalOrders: ordersData.total,
            },
          },
          summary: `Total Orders: ${ordersData.total} - Items: ${totalItem} - Total Quantity: ${totalQuantity} - Money: $${totalMoney.toFixed(2)}`,
        },
      );

      const notificationMessage =
        `Request export orders:\n` +
        `- From: ${recordExport.from}\n` +
        `- To: ${recordExport.to}\n` +
        `- Status: ${ExportStatus.Done}\n` +
        `- URL: ${this.configService.cdn.url}/${this.stripBucket(uploadedFile.url)}\n`;

      await this.amqpConnection.publish(
        process.env.RABBITMQ_MAIN_EXCHANGE!,
        process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
        {
          userId: user._id,
          message: notificationMessage,
        },
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      throw error;
    }
  }

  renameStockOrder(order: Record<string, unknown>) {
    const renamedOrder = {};

    for (const key in order) {
      if (key in STOCK_ORDER_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedOrder[STOCK_ORDER_EXPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder;
  }

  renameDropShipOrder(order: Record<string, unknown>) {
    const renamedOrder = {};

    for (const key in order) {
      if (key in DROPSHIP_ORDER_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedOrder[DROPSHIP_ORDER_EXPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder;
  }

  @RabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.payment',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.payment',
  })
  async handleExportPayment(@RabbitPayload() data: { exportId: string }): Promise<void> {
    const { exportId } = data;
    const recordExport = await this.exportRepository.findOneById(exportId);

    if (!recordExport) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      return;
    }

    const user = await this.userService.getUserById(recordExport.userId);

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const paymentsData: { data: Array<TransactionDocument & { orderIds: string[] }>; total: number } =
        await this.transactionService.getTransactions(
          {
            from: new Date(recordExport.from),
            to: new Date(recordExport.to),
            types: [TransactionType.Charge, TransactionType.Refund],
            page: 1,
            limit: MAX_LIMIT,
          },
          user,
        );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const paymentsExports: any = [];
      let metaTotal = paymentsData.data.length > 0 ? 0 : null;

      for (const payment of paymentsData.data) {
        paymentsExports.push({
          code: payment.code || '',
          sellerNote: payment.sellerNote || '',
          systemNote: payment.systemNote || '',
          externalId: payment.externalId || '',
          amount: payment.amount || '',
          balanceBefore: payment.balanceBefore || '',
          balanceAfter: payment.balanceAfter || '',
          imageId: payment.imageId || '',
          orderIds: payment.orderIds.map((id) => id.toString()).join(';') || '',
          storeCode: payment.storeCode || '',
          status: payment.status,
          method: payment.method,
          type: payment.type,
          topupType: payment.topupType || '',
          currency: payment.currency || '',
          userId: payment.userId || '',
          email: payment.user?.email || '',
          processById: payment.processById || '',
          createdAt: payment.createdAt?.toISOString() || '',
          updatedAt: payment.updatedAt?.toISOString() || '',
        });
        metaTotal += payment.amount;
      }

      const ws = XLSX.utils.json_to_sheet(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        paymentsExports.map((exportedPayment: Record<string, unknown>) => this.renamePayment(exportedPayment)),
      );

      if (metaTotal !== null) {
        paymentsExports.push({
          code: 'Total',
          amount: metaTotal,
        });
      }

      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      XLSX.utils.sheet_add_json(ws, paymentsExports, { origin: 'A2', skipHeader: true });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      const file = {
        originalname: `payments-${Date.now()}.xlsx`,
        buffer: excelBuffer,
        size: excelBuffer.length,
        mimetype: 'application/xlsx',
        encoding: 'binary',
        fieldname: 'file',
      };

      const uploadedFile = await this.uploadService.uploadXLSX(file, FileType.ExportPayment);

      await this.exportRepository.updateOne(
        { _id: exportId },
        { total: paymentsData.total, status: ExportStatus.Done, url: uploadedFile.url, meta: { total: metaTotal } },
      );

      const notificationMessage =
        `Request export payments:\n` +
        `- From: ${recordExport.from}\n` +
        `- To: ${recordExport.to}\n` +
        `- Status: ${ExportStatus.Done}\n` +
        `- URL: ${this.configService.cdn.url}/${this.stripBucket(uploadedFile.url)}\n`;

      await this.amqpConnection.publish(
        process.env.RABBITMQ_MAIN_EXCHANGE!,
        process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
        {
          userId: user._id,
          message: notificationMessage,
        },
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      throw error;
    }
  }

  renamePayment(payment: Record<string, unknown>) {
    const renamedPayment = {};

    for (const key in payment) {
      if (key in TRANSACTION_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedPayment[TRANSACTION_EXPORT_HEADERS[key]] = payment[key];
      }
    }

    return renamedPayment;
  }

  @RabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE!,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.topup',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.topup',
  })
  // eslint-disable-next-line sonarjs/cognitive-complexity
  async handleExportTopup(@RabbitPayload() data: { exportId: string }): Promise<void> {
    const { exportId } = data;
    const recordExport = await this.exportRepository.findOneById(exportId);

    if (!recordExport) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      return;
    }

    const user = await this.userService.getUserById(recordExport.userId);

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      // types=Topup&types=CreditTopup&method=TransactionType.CreditTopup
      const topupsData: { data: Array<TransactionDocument & { orderIds: string[] }>; total: number } =
        await this.transactionService.getTransactions(
          {
            from: new Date(recordExport.from),
            to: new Date(recordExport.to),
            types: [TransactionType.Topup, TransactionType.CreditTopup],
            method: TransactionMethod.Wallet,
            page: 1,
            limit: MAX_LIMIT,
          },
          user,
        );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const topupsExports: any = [];
      let metaTotal = topupsData.data.length > 0 ? 0 : null;

      for (const topup of topupsData.data) {
        topupsExports.push({
          code: topup.code || '',
          sellerNote: topup.sellerNote || '',
          systemNote: topup.systemNote || '',
          externalId: topup.externalId || '',
          amount: topup.amount || '',
          balanceBefore: topup.balanceBefore || '',
          balanceAfter: topup.balanceAfter || '',
          imageId: topup.imageId || '',
          orderIds: topup.orderIds.map((id) => id.toString()).join(';') || '',
          storeCode: topup.storeCode || '',
          status: topup.status,
          method: topup.method,
          type: topup.type,
          topupType: topup.topupType || '',
          currency: topup.currency || '',
          userId: topup.userId || '',
          email: topup.user?.email || '',
          processById: topup.processById || '',
          createdAt: topup.createdAt?.toISOString() || '',
          updatedAt: topup.updatedAt?.toISOString() || '',
        });
        metaTotal += topup.amount;
      }

      const ws = XLSX.utils.json_to_sheet(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        topupsExports.map((exportedTopup: Record<string, unknown>) => this.renameTopup(exportedTopup)),
      );

      // Add metaTotal row
      if (metaTotal !== null) {
        topupsExports.push({
          code: 'Total',
          amount: metaTotal,
        });
      }

      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      XLSX.utils.sheet_add_json(ws, topupsExports, { origin: 'A2', skipHeader: true });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      const file = {
        originalname: `topups-${Date.now()}.xlsx`,
        buffer: excelBuffer,
        size: excelBuffer.length,
        mimetype: 'application/xlsx',
        encoding: 'binary',
        fieldname: 'file',
      };

      const uploadedFile = await this.uploadService.uploadXLSX(file, FileType.ExportTopup);

      await this.exportRepository.updateOne(
        { _id: exportId },
        { total: topupsData.total, status: ExportStatus.Done, url: uploadedFile.url, meta: { total: metaTotal } },
      );

      const notificationMessage =
        `Request export topups:\n` +
        `- From: ${recordExport.from}\n` +
        `- To: ${recordExport.to}\n` +
        `- Status: ${ExportStatus.Done}\n` +
        `- URL: ${this.configService.cdn.url}/${this.stripBucket(uploadedFile.url)}\n`;

      await this.amqpConnection.publish(
        process.env.RABBITMQ_MAIN_EXCHANGE!,
        process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
        {
          userId: user._id,
          message: notificationMessage,
        },
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      throw error;
    }
  }

  renameTopup(topup: Record<string, unknown>) {
    const renamedTopup = {};

    for (const key in topup) {
      if (key in TRANSACTION_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedTopup[TRANSACTION_EXPORT_HEADERS[key]] = topup[key];
      }
    }

    return renamedTopup;
  }

  @RabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.tracking',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.export.tracking',
  })
  // eslint-disable-next-line sonarjs/cognitive-complexity
  async handleExportTracking(@RabbitPayload() data: { exportId: string }): Promise<void> {
    const { exportId } = data;
    const recordExport = await this.exportRepository.findOneById(exportId);

    if (!recordExport) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      return;
    }

    const user = await this.userService.getUserById(recordExport.userId);

    try {
      const filter = recordExport.meta?.filter || {};
      const trackingsData: { data: TrackingDocument[]; total: number } = await this.trackingService.getTrackings(
        {
          from: new Date(recordExport.from),
          to: new Date(recordExport.to),
          page: 1,
          limit: MAX_LIMIT,
          ...filter,
        },
        user,
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const trackingsExports: any = [];
      const metaTotal = trackingsData.data.length > 0 ? 0 : null;

      for (const tracking of trackingsData.data) {
        trackingsExports.push({
          trackingNumber: tracking.trackingNumber,
          orderId: tracking.orderId,
          status: tracking.status,
          detail: tracking.detail,
          lastFetchedAt: tracking.lastFetchedAt,
          carrier: tracking.carrier,
          userId: tracking.userId,
          providerId: tracking.providerId,
          weight: tracking.weight,
          note: tracking.note,
          price: tracking.price,
        });
      }

      const ws = XLSX.utils.json_to_sheet(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        trackingsExports.map((exportedTracking: Record<string, unknown>) => this.renameTracking(exportedTracking)),
      );

      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      XLSX.utils.sheet_add_json(ws, trackingsExports, { origin: 'A2', skipHeader: true });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      const file = {
        originalname: `trackings-${Date.now()}.xlsx`,
        buffer: excelBuffer,
        size: excelBuffer.length,
        mimetype: 'application/xlsx',
        encoding: 'binary',
        fieldname: 'file',
      };

      const uploadedFile = await this.uploadService.uploadXLSX(file, FileType.ExportTracking);

      await this.exportRepository.updateOne(
        { _id: exportId },
        { total: trackingsData.total, status: ExportStatus.Done, url: uploadedFile.url, meta: { total: metaTotal } },
      );

      const notificationMessage =
        `Request export trackings:\n` +
        `- From: ${recordExport.from}\n` +
        `- To: ${recordExport.to}\n` +
        `- Status: ${ExportStatus.Done}\n` +
        `- URL: ${this.configService.cdn.url}/${this.stripBucket(uploadedFile.url)}\n`;

      await this.amqpConnection.publish(
        process.env.RABBITMQ_MAIN_EXCHANGE!,
        process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
        {
          userId: user._id,
          message: notificationMessage,
        },
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      await this.exportRepository.updateOne({ _id: exportId }, { status: ExportStatus.Error });

      throw error;
    }
  }

  renameTracking(tracking: Record<string, unknown>) {
    const renamedTracking = {};

    for (const key in tracking) {
      if (key in TRACKING_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedTracking[TRACKING_EXPORT_HEADERS[key]] = tracking[key];
      }
    }

    return renamedTracking;
  }
}
