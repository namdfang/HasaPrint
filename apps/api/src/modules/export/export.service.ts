/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable quote-props */
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { BadRequestException, Injectable } from '@nestjs/common';
import Bottleneck from 'bottleneck';
import type { FilterQuery } from 'mongoose';
import type {
  Export,
  ExportDropShipOrdersDto,
  ExportPaymentsDto,
  ExportStockOrdersDto,
  ExportTopupsDto,
  ExportTrackingsDto,
  GetOrdersDto,
  PageQueryDto,
} from 'shared';
import { ExportStatus, ExportType } from 'shared';

import { ApiConfigService } from '@/shared/services';

import type { UserDocument } from '../user/user.entity';
import type { ExportEntity } from './export.entity';
import { ExportRepository } from './export.repository';
@Injectable()
export class ExportService {
  downloadLimiter = new Bottleneck();

  uploadLimiter = new Bottleneck();

  sendToProviderLimiter = new Bottleneck();

  constructor(
    private readonly configService: ApiConfigService,
    private exportRepository: ExportRepository,
    private readonly amqpConnection: AmqpConnection,
  ) {}

  async exportOrders(getOrdersDto: GetOrdersDto, user: UserDocument): Promise<string> {
    const {
      from,
      to,
      status,
      storeId,
      externalId,
      productId,
      providerId,
      trackingNumber,
      archived,
      shippingType,
      externalIds,
      trackingStatus,
      referrerId,
      referrerEmail,
    } = getOrdersDto;
    console.log('🚀 ~ ExportService ~ exportOrders ~ externalIds:', externalIds);

    if (!from || !to) {
      throw new BadRequestException('Invalid date range');
    }

    const orderExport = await this.exportRepository.create({
      from,
      to,
      userId: user._id,
      type: ExportType.Order,
      status: ExportStatus.Pending,
      meta: {
        filter: {
          status,
          storeId,
          externalId,
          productId,
          providerId,
          trackingNumber,
          archived,
          shippingType,
          externalIds,
          trackingStatus,
          referrerId,
          referrerEmail,
        },
      },
    });

    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.export.order',
      {
        exportId: orderExport._id.toString(),
      },
    );

    return 'Request to export orders is sent successfully';
  }

  async exportDropShipOrders(exportDropShipOrderDto: ExportDropShipOrdersDto, user: UserDocument): Promise<string> {
    const { from, to, status, orderId, trackingNumber, orderIds, trackingStatus } = exportDropShipOrderDto;

    if (!from || !to) {
      throw new BadRequestException('Invalid date range');
    }

    const orderExport = await this.exportRepository.create({
      from,
      to,
      userId: user._id,
      type: ExportType.DropShipOrder,
      status: ExportStatus.Pending,
      meta: {
        filter: {
          status,
          orderId,
          trackingNumber,
          orderIds,
          trackingStatus,
        },
      },
    });

    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.export.dropship-order',
      {
        exportId: orderExport._id.toString(),
      },
    );

    return 'Request to export orders is sent successfully';
  }

  async exportStockOrders(exportStockOrderDto: ExportStockOrdersDto, user: UserDocument): Promise<string> {
    const { from, to, status, orderId, trackingNumber, orderIds, trackingStatus } = exportStockOrderDto;

    if (!from || !to) {
      throw new BadRequestException('Invalid date range');
    }

    const orderExport = await this.exportRepository.create({
      from,
      to,
      userId: user._id,
      type: ExportType.StockOrder,
      status: ExportStatus.Pending,
      meta: {
        filter: {
          status,
          orderId,
          trackingNumber,
          orderIds,
          trackingStatus,
        },
      },
    });

    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.export.stock-order',
      {
        exportId: orderExport._id.toString(),
      },
    );

    return 'Request to export orders is sent successfully';
  }

  async exportPayments(exportPaymentsDto: ExportPaymentsDto, user: UserDocument): Promise<string> {
    const { from, to } = exportPaymentsDto;

    const paymentExport = await this.exportRepository.create({
      from,
      to,
      userId: user._id,
      type: ExportType.Payment,
      status: ExportStatus.Pending,
    });

    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.export.payment',
      {
        exportId: paymentExport._id.toString(),
      },
    );

    return 'Request to export payments is sent successfully';
  }

  async exportTrackings(exportTrackingsDto: ExportTrackingsDto, user: UserDocument): Promise<string> {
    const { from, to } = exportTrackingsDto;

    const trackingExport = await this.exportRepository.create({
      from,
      to,
      userId: user._id,
      type: ExportType.Tracking,
      status: ExportStatus.Pending,
    });

    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.export.tracking',
      {
        exportId: trackingExport._id.toString(),
      },
    );

    return 'Request to export trackings is sent successfully';
  }

  async exportTopups(exportTopupsDto: ExportTopupsDto, user: UserDocument): Promise<string> {
    const { from, to } = exportTopupsDto;

    const topupExport = await this.exportRepository.create({
      from,
      to,
      userId: user._id,
      type: ExportType.Topup,
      status: ExportStatus.Pending,
    });

    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.export.topup',
      {
        exportId: topupExport._id.toString(),
      },
    );

    return 'Request to export topups is sent successfully';
  }

  async getExports({
    pageQueryDto,
    user,
  }: {
    pageQueryDto: PageQueryDto;
    user: UserDocument;
  }): Promise<{ data: Export[]; total: number }> {
    const { page, limit } = pageQueryDto;
    const filterQuery: FilterQuery<ExportEntity> = {
      userId: user._id,
    };

    const { data, total } = await this.exportRepository.findAllAndCount(
      {
        ...filterQuery,
      },
      {
        paging: {
          skip: limit * (page - 1),
          limit,
        },
        sort: {
          createdAt: -1,
        },
      },
    );

    const bucketName = process.env.AWS_S3_IMAGES_BUCKET_NAME || '';
    const stripBucket = (path: string) =>
      bucketName && path.startsWith(bucketName + '/') ? path.slice(bucketName.length + 1) : path;

    return {
      data: data.map((exportRecord) => ({
        ...exportRecord,
        url: exportRecord.url ? `${this.configService.cdn.url}/${stripBucket(exportRecord.url)}` : '...',
      })),
      total,
    };
  }
}
