import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { FastifyReply } from 'fastify';
import {
  CalculateOrdersPaymentResDto,
  CancelOrdersDto,
  CreateOrderDto,
  CreateOrderResDto,
  DownloadLabelsDto,
  GetOrderCountByProviderDto,
  GetOrderCountByProviderResDto,
  GetOrderReviewResDto,
  GetOrdersDto,
  GetOrdersResDto,
  GetOrderStatisticsDto,
  GetOrderStatisticsResDto,
  GetProductStatisticsResDto,
  SyncOrbitBaseCostResDto,
  GetStatisticDashboardDto,
  GetStatisticsDto,
  GetStatsChartRangeDto,
  GetTopSellingProductsDto,
  GetTotalOrderBeforeDateDto,
  GetTotalPaidOrdersByDayDto,
  GetTotalPaidOrdersByDayResDto,
  IDsDto,
  ImageType,
  ImportOrdersDto,
  ManualSendToProviderDto,
  MatchOrderDto,
  OrderStatus,
  PayOrdersDto,
  GetDesignPushesResDto,
  CancelDesignPushResDto,
  RetryDesignPushDto,
  RetryDesignPushFileDto,
  RetryDesignPushResDto,
  ReplaceDesignDto,
  ReplaceDesignResDto,
  ResDto,
  ResizeDesignDto,
  ResizeDesignResDto,
  ReviewMediaSideZod,
  ReviewLineItemDto,
  ReviewLineItemResDto,
  RoleType,
  SendToProviderDto,
  TrackingsDto,
  UpdateLineItemArtworksDto,
  UpdateLineItemArtworksResDto,
  UpdateNoteDto,
  UpdateOrderResDto,
  UpdateOrderTrackingDto,
  UpdateRemoteNameBaseDto,
  UpdateRemoteNameBaseResDto,
  UpdateShippingAddressDto,
} from 'shared';
import { Readable } from 'stream';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { CacheRes } from '@/decorators/cache-res.decorator';
import { UserDocument } from '@/modules/user/user.entity';

import { OrderService } from './order.service';
import { OrbitBaseCostSyncJob } from '../cronjob/jobs/orbit-base-cost-sync.job';

@Controller('orders')
@ApiTags('orders')
export class OrderController {
  constructor(
    private readonly orderService: OrderService,
    private readonly orbitBaseCostSyncJob: OrbitBaseCostSyncJob,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @Auth([
    RoleType.Admin,
    RoleType.Manager,
    RoleType.ProductManager,
    // RoleType.Support,
    RoleType.Seller,
    // RoleType.Shipment,
    // RoleType.Logistics,
    // RoleType.Provider,
    // RoleType.Accountant,
  ])
  @ApiOperation({
    summary: 'Get orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetOrdersResDto,
  })
  async getOrders(@Query() getOrdersDto: GetOrdersDto, @AuthUser() user: UserDocument): Promise<GetOrdersResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getOrders',
        method: 'GET',
        url: '/orders',
        message: 'Get orders',
        userId: user._id,
        query: getOrdersDto,
      }),
    });

    return { success: true, ...(await this.orderService.getOrders(getOrdersDto, user)) };
  }

  @Get('/label-info')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Get orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetOrdersResDto,
  })
  async getOrdersWithLabelInfo(
    @Query() getOrdersDto: GetOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetOrdersResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getOrders',
        method: 'GET',
        url: '/orders/label-info',
        message: 'Get orders',
        userId: user._id,
        query: getOrdersDto,
      }),
    });

    return { success: true, ...(await this.orderService.getOrdersWithLabelInfo(getOrdersDto, user)) };
  }

  @Get('/statistic')
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  @Auth([
    RoleType.Admin,
    RoleType.Manager,
    RoleType.Support,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Provider,
    RoleType.Accountant,
    RoleType.Referrer,
  ])
  @ApiOperation({
    summary: 'Get order statistics',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetOrderStatisticsResDto,
  })
  async getStatistics(
    @Query() getOrderStatisticsDto: GetOrderStatisticsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetOrderStatisticsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatistics',
        method: 'GET',
        url: '/orders/statistic',
        message: 'Get order statistics',
        userId: user._id,
        query: getOrderStatisticsDto,
      }),
    });

    return { success: true, data: await this.orderService.getStatistics(getOrderStatisticsDto, user) };
  }

  @Get('/statistic-by-product')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Get product statistics (admin): breakdown by product and by user for the selected range/filters',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProductStatisticsResDto,
  })
  async getProductStatistics(
    @Query() getOrderStatisticsDto: GetOrderStatisticsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetProductStatisticsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProductStatistics',
        method: 'GET',
        url: '/orders/statistic-by-product',
        userId: user._id,
        query: getOrderStatisticsDto,
      }),
    });

    return { success: true, data: await this.orderService.getProductStatistics(getOrderStatisticsDto, user) };
  }

  @Post('/sync-orbit-base-cost')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Manually trigger orbit base-cost sync (Admin/SuperAdmin) — same logic as the hourly cron',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: SyncOrbitBaseCostResDto,
  })
  async syncOrbitBaseCost(@AuthUser() user: UserDocument): Promise<SyncOrbitBaseCostResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'syncOrbitBaseCost',
        method: 'POST',
        url: '/orders/sync-orbit-base-cost',
        userId: user._id,
      }),
    });

    return { success: true, data: await this.orbitBaseCostSyncJob.syncOrbitBaseCost() };
  }

  @Post('/refetch-trackings')
  @Auth([RoleType.Admin]) // RoleType.Logistics
  @ApiOperation({
    summary: 'Refetch tracking status',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async refetchTracking(@AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'refetchTracking',
        method: 'POST',
        url: '/orders/refetch',
        message: 'Refetch tracking status',
      }),
    });

    return { success: true, data: await this.orderService.refetchTracking(user) };
  }

  @Post('/refresh-single/:orderId')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Refresh single tracking status',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async refreshSingleOrderTracking(@Param('orderId') orderId: string, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'refetchTracking',
        method: 'POST',
        url: '/orders/refetch',
        message: 'Refetch tracking status',
      }),
    });

    return { success: true, data: await this.orderService.refreshSingleOrderTracking(orderId, user) };
  }

  @Get('/statistic-dashboard')
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  @Auth([
    RoleType.Admin,
    RoleType.Manager,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Provider,
    RoleType.Accountant,
  ])
  @ApiOperation({
    summary: 'Get order statistics',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetOrderStatisticsResDto,
  })
  async getStatisticDashboard(
    @Query() getStatisticDashboardDto: GetStatisticDashboardDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetOrderStatisticsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatisticsChart',
        method: 'GET',
        url: '/orders/statistic-dashboard',
        message: 'Get order statistics dashboard',
        userId: user._id,
        query: getStatisticDashboardDto,
      }),
    });

    return { success: true, data: await this.orderService.getStatisticDashboard(getStatisticDashboardDto, user) };
  }

  @Get('/statistic-department')
  @Auth([RoleType.Admin, RoleType.Manager])
  @ApiOperation({
    summary: 'Get order statistics  by department',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetOrderStatisticsResDto,
  })
  async getStatisticDepartments(
    @Query() getStatisticDto: GetStatisticsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetOrderStatisticsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatisticsDepartment',
        method: 'GET',
        url: '/orders/statistic-department',
        message: 'Get order statistics by department',
        userId: user._id,
        query: getStatisticDto,
      }),
    });

    return { success: true, data: await this.orderService.getStatisticsDepartment(getStatisticDto, user) };
  }

  @Post()
  @Auth([RoleType.SellerManager])
  @ApiOperation({
    summary: 'Create order manually',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateOrderResDto,
  })
  async createOrder(
    @Body() createOrderDto: CreateOrderDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateOrderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createOrder',
        method: 'POST',
        url: '/orders',
        message: 'Create order',
        userId: user._id,
        body: createOrderDto,
      }),
    });

    return { success: true, data: await this.orderService.createOrder(createOrderDto, user) };
  }

  @Post('/import')
  @Auth([RoleType.SellerManager, RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Orders import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importOrders(
    @Body() importOrdersDto: ImportOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importOrders',
        method: 'POST',
        url: '/orders/import',
        message: 'Orders import via Excel files',
        userId: user._id,
        body: importOrdersDto,
      }),
    });

    // if (
    //   !process.env.IS_PROD &&
    //   // !user.email.startsWith('thom') &&
    //   // !user.email.startsWith('pkdamazon') &&
    //   // !user.email.startsWith('long') &&
    //   // !user.email.startsWith('kd') &&
    //   !user.email.startsWith('namdfang')
    // ) {
    //   throw new BadRequestException('You are not authorized to import orders');
    // }

    // return { success: true, data: await this.orderService.importOrders(importOrdersDto, user) };

    const fileData = await this.orderService.importOrders(importOrdersDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=orders_import_result_${new Date().toISOString()}.csv`,
    );

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post('/download-labels')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Admin: download selected orders labels as a ZIP (each PDF named by externalId)' })
  @HttpCode(HttpStatus.OK)
  async downloadLabels(
    @Body() downloadLabelsDto: DownloadLabelsDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'downloadLabels',
        method: 'POST',
        url: '/orders/download-labels',
        userId: user._id,
        count: downloadLabelsDto.orderIds.length,
      }),
    });

    const { zip, skipped, total } = await this.orderService.downloadLabelsZip(downloadLabelsDto.orderIds, user);

    void response.header('Content-Type', 'application/zip');
    void response.header('Content-Disposition', `attachment; filename=labels_${new Date().toISOString().slice(0, 10)}.zip`);
    // Cho FE đọc số label bỏ qua để hiện toast tóm tắt
    void response.header('X-Skipped-Orders', JSON.stringify(skipped));
    void response.header('X-Total-Labels', String(total));
    void response.header('Access-Control-Expose-Headers', 'X-Skipped-Orders, X-Total-Labels, Content-Disposition');

    void response.send(zip);
  }

  @Post('/import-order-base-cost')
  @Auth([RoleType.Admin]) // RoleType.Admin
  @ApiOperation({
    summary: 'Orders import order base cost via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importOrdersBaseCost(
    @Body() importOrdersDto: ImportOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importOrders',
        method: 'POST',
        url: '/orders/import-order-base-cost',
        message: 'Orders import base cost via Excel files',
        userId: user._id,
        body: importOrdersDto,
      }),
    });

    const fileData = await this.orderService.importOrdersBaseCost(importOrdersDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=orders_import_result_${new Date().toISOString()}.csv`,
    );

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post('/import-trackings')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Logistics])
  @ApiOperation({
    summary: 'Trackings import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importOrderTrackings(
    @Body() importTrackingsDto: ImportOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importTrackings',
        method: 'POST',
        url: '/orders/import-trackings',
        message: 'Trackings import via Excel files',
        userId: user._id,
        body: importTrackingsDto,
      }),
    });

    // return { success: true, data: await this.orderService.importTrackings(importTrackingsDto, user) };

    const fileData = await this.orderService.importOrderTrackings(importTrackingsDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=trackings_import_result_${new Date().toISOString()}.csv`,
    );

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post('/import-ship-outs')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Logistics])
  @ApiOperation({
    summary: 'ShipOuts import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importOrderShipOuts(
    @Body() importShipOutsDto: ImportOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importShipOuts',
        method: 'POST',
        url: '/orders/import-shipOuts',
        message: 'ShipOuts import via Excel files',
        userId: user._id,
        body: importShipOutsDto,
      }),
    });

    // return { success: true, data: await this.orderService.importShipOuts(importShipOutsDto, user) };

    const fileData = await this.orderService.importOrderShipOuts(importShipOutsDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=shipOuts_import_result_${new Date().toISOString()}.csv`,
    );

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post('/:id/update-seller-note')
  @Auth([RoleType.Admin, RoleType.SellerManager, RoleType.Seller])
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateOrderResDto,
  })
  async updateSellerNote(
    @Param('id') id: string,
    @Body() updateNoteDto: UpdateNoteDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateSellerNote',
        method: 'POST',
        url: '/orders/:id/update-seller-note',
        message: 'Update seller note',
        userId: user._id,
        params: {
          id,
        },
        body: updateNoteDto,
      }),
    });

    return { success: true, data: await this.orderService.updateSellerNote(id, updateNoteDto, user) };
  }

  // @Post('/update-archived')
  // @Auth([RoleType.Admin, RoleType.Seller])
  // @HttpCode(HttpStatus.OK)
  // @ApiOkResponse({
  //   type: ResDto,
  // })
  // async archivedOrder(@Body() archivedOrdersDto: ArchivedOrdersDto, @AuthUser() user: UserDocument): Promise<ResDto> {
  //   this.logger.info({
  //     message: JSON.stringify({
  //       action: 'archivedOrder',
  //       method: 'POST',
  //       url: '/orders/update-archived',
  //       message: 'Archived order',
  //       userId: user._id,
  //       body: archivedOrdersDto,
  //     }),
  //   });

  //   return {
  //     success: true,
  //     data: await this.orderService.archiveOrder(archivedOrdersDto),
  //   };
  // }

  // @Delete('')
  // @Auth([RoleType.Admin])
  // @HttpCode(HttpStatus.OK)
  // @ApiOkResponse({
  //   type: ResDto,
  // })
  // async deleteOrders(@Body() deleteOrdersDto: DeleteOrdersDto, @AuthUser() user: UserDocument): Promise<ResDto> {
  //   this.logger.info({
  //     message: JSON.stringify({
  //       action: 'deleteOrders',
  //       method: 'DELETE',
  //       url: '/orders',
  //       message: 'Delete order',
  //       userId: user._id,
  //       body: deleteOrdersDto,
  //     }),
  //   });

  //   return {
  //     success: true,
  //     data: await this.orderService.deleteOrders(deleteOrdersDto),
  //   };
  // }

  @Post('/:id/update-system-note')
  @Auth([RoleType.Admin])
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateOrderResDto,
    description: 'update note',
  })
  async updateSystemNote(
    @Param('id') id: string,
    @Body() updateNoteDto: UpdateNoteDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateSystemNote',
        method: 'POST',
        url: `/orders/${id}/update-system-note`,
        message: 'Update note',
        userId: user._id,
        params: {
          id,
        },
        body: updateNoteDto,
      }),
    });

    return { success: true, data: await this.orderService.updateSystemNote(id, updateNoteDto, user) };
  }

  @Post(':id/status')
  @Auth([RoleType.Seller])
  @ApiOperation({
    summary: 'Update status',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateOrderResDto,
  })
  async updateStatus(@Body() status: OrderStatus, @Param('id') id: string, @AuthUser() user: UserDocument) {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateStatus',
        method: 'PUT',
        url: '/orders/:id/status',
        message: 'Update status',
        userId: user._id,
        params: {
          id,
        },
        body: status,
      }),
    });

    return { success: true, data: await this.orderService.updateStatus(id, status, user) };
  }

  formatDateBarcode(date: Date) {
    const strDate = new Date(date).toISOString().split(':')[0];

    return strDate.replaceAll(/\s/g, '_');
  }

  // ===== Soát đơn (proofing) — Admin only =====
  @Get(':orderId/review')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Get order proofing payload (designs + mockups + file sizes)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetOrderReviewResDto })
  async getOrderReview(@Param('orderId') orderId: string, @AuthUser() user: UserDocument) {
    this.logger.info({
      message: JSON.stringify({
        action: 'getOrderReview',
        method: 'GET',
        url: `/orders/${orderId}/review`,
        userId: user._id,
        params: { orderId },
      }),
    });

    return { success: true, data: await this.orderService.getOrderReview(orderId, user) };
  }

  @Post(':orderId/items/:lineItemId/review')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Review a single line item (approve / waiting design / manual fix)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ReviewLineItemResDto })
  async reviewLineItem(
    @Param('orderId') orderId: string,
    @Param('lineItemId') lineItemId: string,
    @Body() reviewLineItemDto: ReviewLineItemDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        action: 'reviewLineItem',
        method: 'POST',
        url: `/orders/${orderId}/items/${lineItemId}/review`,
        userId: user._id,
        params: { orderId, lineItemId },
        body: reviewLineItemDto,
      }),
    });

    return { success: true, data: await this.orderService.reviewLineItem(orderId, lineItemId, reviewLineItemDto, user) };
  }

  @Post(':orderId/items/:lineItemId/designs/:side/resize')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Resize a design to print-ready (temp candidate + base64 preview, not uploaded to CDN yet)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ResizeDesignResDto })
  async resizeDesign(
    @Param('orderId') orderId: string,
    @Param('lineItemId') lineItemId: string,
    @Param('side') side: string,
    @Body() resizeDesignDto: ResizeDesignDto,
    @AuthUser() user: UserDocument,
  ) {
    const parsedSide = ReviewMediaSideZod.parse(side);

    this.logger.info({
      message: JSON.stringify({
        action: 'resizeDesign',
        method: 'POST',
        url: `/orders/${orderId}/items/${lineItemId}/designs/${side}/resize`,
        userId: user._id,
        params: { orderId, lineItemId, side },
        body: resizeDesignDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.resizeDesign(
        orderId,
        lineItemId,
        parsedSide,
        resizeDesignDto.stretch,
        user,
        resizeDesignDto.mockupIndex,
      ),
    };
  }

  @Get(':orderId/design-pushes')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Design push detail per file (status, retry count, raw orbit response) for an order' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetDesignPushesResDto })
  async getOrderDesignPushes(@Param('orderId') orderId: string, @AuthUser() user: UserDocument) {
    this.logger.info({
      message: JSON.stringify({
        action: 'getOrderDesignPushes',
        method: 'GET',
        url: `/orders/${orderId}/design-pushes`,
        userId: user._id,
      }),
    });

    return { success: true, data: await this.orderService.getOrderDesignPushes(orderId) };
  }

  @Post(':orderId/design-pushes/retry')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Re-run the orbit design push for an approved order (recovers stuck/error pushes)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: RetryDesignPushResDto })
  async retryDesignPush(
    @Param('orderId') orderId: string,
    @Body() retryDesignPushDto: RetryDesignPushDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        action: 'retryDesignPush',
        method: 'POST',
        url: `/orders/${orderId}/design-pushes/retry`,
        userId: user._id,
        body: retryDesignPushDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.retryDesignPush(orderId, user, retryDesignPushDto.force ?? false),
    };
  }

  @Post(':orderId/design-pushes/retry-file')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Re-push a single design/mockup file (by orbit name) for an approved order' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: RetryDesignPushResDto })
  async retryDesignPushFile(
    @Param('orderId') orderId: string,
    @Body() retryDesignPushFileDto: RetryDesignPushFileDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        action: 'retryDesignPushFile',
        method: 'POST',
        url: `/orders/${orderId}/design-pushes/retry-file`,
        userId: user._id,
        body: retryDesignPushFileDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.retryDesignPushFile(
        orderId,
        retryDesignPushFileDto.name,
        user,
        retryDesignPushFileDto.force ?? false,
      ),
    };
  }

  @Post(':orderId/design-pushes/cancel-file')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Cancel an in-flight orbit push for a single file (aborts the upload, removes the record)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CancelDesignPushResDto })
  async cancelDesignPushFile(
    @Param('orderId') orderId: string,
    @Body() cancelDesignPushFileDto: RetryDesignPushFileDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        action: 'cancelDesignPushFile',
        method: 'POST',
        url: `/orders/${orderId}/design-pushes/cancel-file`,
        userId: user._id,
        body: cancelDesignPushFileDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.cancelDesignPushFile(orderId, cancelDesignPushFileDto.name, user),
    };
  }

  @Patch(':orderId/line-items/artworks')
  @Auth([RoleType.Admin, RoleType.Seller, RoleType.SellerManager])
  @ApiOperation({ summary: 'Replace original design/mockup of a line item by URL (only before InProduction)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: UpdateLineItemArtworksResDto })
  async updateLineItemArtworks(
    @Param('orderId') orderId: string,
    @Body() updateLineItemArtworksDto: UpdateLineItemArtworksDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateLineItemArtworks',
        method: 'PATCH',
        url: `/orders/${orderId}/line-items/artworks`,
        userId: user._id,
        body: updateLineItemArtworksDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.updateLineItemArtworks(orderId, updateLineItemArtworksDto, user),
    };
  }

  @Post('designs/resize-temp/:tempId/download')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Download the resized temp candidate as a ZIP (exact print bytes, before replacing)' })
  @HttpCode(HttpStatus.OK)
  async downloadResizeCandidate(
    @Param('tempId') tempId: string,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'downloadResizeCandidate',
        method: 'POST',
        url: `/orders/designs/resize-temp/${tempId}/download`,
        userId: user._id,
      }),
    });

    const { zip, fileName } = await this.orderService.getResizeCandidateZip(tempId);

    void response.header('Content-Type', 'application/zip');
    void response.header('Content-Disposition', `attachment; filename=${fileName}`);
    void response.header('Access-Control-Expose-Headers', 'Content-Disposition');
    void response.send(zip);
  }

  @Post(':orderId/items/:lineItemId/designs/:side/replace')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Commit a resized temp candidate (upload to CDN) and set it as the item design' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ReplaceDesignResDto })
  async replaceDesign(
    @Param('orderId') orderId: string,
    @Param('lineItemId') lineItemId: string,
    @Param('side') side: string,
    @Body() replaceDesignDto: ReplaceDesignDto,
    @AuthUser() user: UserDocument,
  ) {
    const parsedSide = ReviewMediaSideZod.parse(side);

    this.logger.info({
      message: JSON.stringify({
        action: 'replaceDesign',
        method: 'POST',
        url: `/orders/${orderId}/items/${lineItemId}/designs/${side}/replace`,
        userId: user._id,
        params: { orderId, lineItemId, side },
        body: replaceDesignDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.replaceDesign(
        orderId,
        lineItemId,
        parsedSide,
        replaceDesignDto.tempId,
        user,
        replaceDesignDto.mockupIndex,
        replaceDesignDto.push ?? false,
      ),
    };
  }

  @Patch(':orderId/items/:lineItemId/remote-name-base')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Refresh (random) or manually set the remote-name base of an item — cascades to mockup + all design sides already print-ready' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: UpdateRemoteNameBaseResDto })
  async updateRemoteNameBase(
    @Param('orderId') orderId: string,
    @Param('lineItemId') lineItemId: string,
    @Body() updateRemoteNameBaseDto: UpdateRemoteNameBaseDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateRemoteNameBase',
        method: 'PATCH',
        url: `/orders/${orderId}/items/${lineItemId}/remote-name-base`,
        userId: user._id,
        params: { orderId, lineItemId },
        body: updateRemoteNameBaseDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.updateRemoteNameBase(orderId, lineItemId, updateRemoteNameBaseDto, user),
    };
  }

  @Get(':orderId')
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  @Auth([
    RoleType.Admin,
    RoleType.Seller,
    RoleType.Manager,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Provider,
    RoleType.Accountant,
    RoleType.Support,
    RoleType.ProductManager,
  ])
  @ApiOperation({
    summary: 'Get order detail',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateOrderResDto,
  })
  async getOrder(@Param('orderId') orderId: string, @AuthUser() user: UserDocument) {
    this.logger.info({
      message: JSON.stringify({
        action: 'getOrder',
        method: 'GET',
        url: `/orders/${orderId}`,
        message: 'Get order detail',
        userId: user._id,
        params: {
          orderId,
        },
      }),
    });

    return { success: true, data: await this.orderService.getOrderDetail(orderId, user) };
  }

  @Post('calculate-orders-payment')
  @Auth([RoleType.Seller, RoleType.Admin])
  @ApiOperation({
    summary: 'Calculate orders payment',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CalculateOrdersPaymentResDto,
  })
  async calculateOrdersPayment(
    @Body() payOrdersDto: PayOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<CalculateOrdersPaymentResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'calculateOrdersPayment',
        method: 'POST',
        url: '/orders/calculate-orders-payment',
        message: 'Calculate orders payment',
        userId: user._id,
        body: payOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.calculateOrdersPayment(payOrdersDto, user) };
  }

  @Post('pay-orders')
  @Auth([RoleType.Seller]) // RoleType.Seller RoleType.Admin
  @ApiOperation({
    summary: 'Bulk paid orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async payOrders(@Body() payOrdersDto: PayOrdersDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'payOrders',
        method: 'POST',
        url: '/orders/pay-orders',
        message: 'Bulk paid orders',
        userId: user._id,
        body: payOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.payOrders(payOrdersDto, user) };
  }

  @Post('send-to-provider')
  @Auth([RoleType.Admin, RoleType.Fulfillment])
  @ApiOperation({
    summary: 'Send to provider',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async sendToProvider(@Body() sendToProviderDto: SendToProviderDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'sendToProvider',
        method: 'POST',
        url: '/orders/send-to-provider',
        message: 'Send to provider',
        userId: user._id,
        body: sendToProviderDto,
      }),
    });

    return { success: true, data: await this.orderService.sendToProvider(sendToProviderDto, user) };
  }

  @Post('bulk-send-to-stock-provider')
  @Auth([RoleType.Admin, RoleType.Fulfillment])
  @ApiOperation({
    summary: 'Send to stock provider',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async bulkSendToStockProvider(
    @Body() sendToProviderDto: SendToProviderDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'sendToProvider',
        method: 'POST',
        url: '/orders/bulk-send-to-stock-provider',
        message: 'Send to provider',
        userId: user._id,
        body: sendToProviderDto,
      }),
    });

    return { success: true, data: await this.orderService.bulkSendToStockProvider(sendToProviderDto, user) };
  }

  @Post('/manual-send-to-provider')
  @Auth([RoleType.Admin, RoleType.Fulfillment])
  @ApiOperation({
    summary: 'Send to provider',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async manualSendToProvider(
    @Body() manualSendToProviderDto: ManualSendToProviderDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'manualSendToProvider',
        method: 'POST',
        url: '/orders/manual-send-to-provider',
        message: 'Send to provider',
        userId: user._id,
        body: manualSendToProviderDto,
      }),
    });

    return { success: true, data: await this.orderService.manualSendToProvider(manualSendToProviderDto, user) };
  }

  @Post('in-production')
  @Auth([RoleType.Admin, RoleType.Provider, RoleType.Fulfillment, ...(process.env.IS_PROD ? [RoleType.Manager] : [])])
  @ApiOperation({
    summary: 'Update to in production',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async updateToInProduction(@Body() idsDto: IDsDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateToInProduction',
        method: 'POST',
        url: '/orders/in-production',
        message: 'Update to in production',
        userId: user._id,
        body: idsDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.updateToInProduction(idsDto.ids, OrderStatus.InProduction, user),
    };
  }

  @Post('ship-out')
  @Auth([RoleType.Admin, RoleType.Provider, RoleType.Logistics])
  @ApiOperation({
    summary: 'Update to ship out',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async updateToShipOut(@Body() idsDto: IDsDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateToShipOut',
        method: 'POST',
        url: '/orders/ship-out',
        message: 'Update to ship out',
        userId: user._id,
        body: idsDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.updateToShipOut(idsDto.ids, user),
    };
  }

  @Post('cancel')
  @Auth([RoleType.Seller])
  @ApiOperation({
    summary: 'Cancel orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async cancelOrders(@Body() cancelOrdersDto: CancelOrdersDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'cancelOrders',
        method: 'POST',
        url: '/orders/cancel',
        message: 'Cancel orders',
        userId: user._id,
        body: cancelOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.cancelOrders(cancelOrdersDto, user) };
  }

  @Post('admin-cancel')
  @Auth([RoleType.Admin, RoleType.Fulfillment, RoleType.Manager])
  @ApiOperation({
    summary: 'Cancel orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async adminCancelOrders(@Body() cancelOrdersDto: CancelOrdersDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'adminCancelOrders',
        method: 'POST',
        url: '/orders/admin-cancel',
        message: 'Cancel orders by admin',
        userId: user._id,
        body: cancelOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.adminCancelOrders(cancelOrdersDto, user) };
  }

  @Post('upload-mockup')
  @Auth([RoleType.Fulfillment, RoleType.Seller])
  @ApiOperation({
    summary: 'Upload mockups',
  })
  @ApiOkResponse({
    type: ResDto,
  })
  async uploadMockups(@Body() body: { url: string; orderId: string }, @AuthUser() user: UserDocument): Promise<ResDto> {
    const { url, orderId } = body;

    const mockup = await this.orderService.uploadTiktokMockupImage(url, ImageType.Mockup, orderId, user);

    return {
      success: true,
      data: mockup,
    };
  }

  @Post('match-product')
  @Auth([RoleType.Fulfillment, RoleType.Seller])
  @ApiOperation({
    summary: 'Match product',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async matchProduct(@Body() matchOrderDto: MatchOrderDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'matchProduct',
        method: 'POST',
        url: '/orders/match-product',
        message: 'Match product',
        userId: user._id,
        body: matchOrderDto,
      }),
    });

    return { success: true, data: await this.orderService.matchOrder(matchOrderDto, user) };
  }

  // @Post('duplicate-order')
  // @Auth([RoleType.Seller])
  // @ApiOperation({
  //   summary: 'Duplicate order',
  // })
  // @HttpCode(HttpStatus.OK)
  // @ApiOkResponse({
  //   type: ResDto,
  // })
  // async duplicateOrder(@Body() duplicateOrderDto: DuplicateOrderDto, @AuthUser() user: UserDocument): Promise<ResDto> {
  //   this.logger.info({
  //     message: JSON.stringify({
  //       action: 'duplicateOrder',
  //       method: 'POST',
  //       url: '/orders/duplicate-order',
  //       message: 'Duplicate order',
  //       userId: user._id,
  //       body: duplicateOrderDto,
  //     }),
  //   });

  //   return { success: true, data: await this.orderService.duplicateOrder(duplicateOrderDto, user) };
  // }

  @Post(':id/update-tracking')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Logistics])
  @ApiOperation({
    summary: 'Update tracking',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateOrderResDto,
  })
  async updateTracking(
    @Param('id') id: string,
    @Body() updateOrderTrackingDto: UpdateOrderTrackingDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateOrderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateTracking',
        method: 'POST',
        url: `/orders/${id}/update-tracking`,
        message: 'Update tracking',
        userId: user._id,
        params: {
          id,
        },
        body: UpdateOrderTrackingDto,
      }),
    });

    return { success: true, data: await this.orderService.updateTracking(id, updateOrderTrackingDto, user) };
  }

  @CacheRes(500, 'dashboard')
  @Get('top-selling-products')
  @Auth([RoleType.Admin, RoleType.Manager])
  @ApiOperation({
    summary: 'Get order statistic',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetOrderStatisticsResDto,
  })
  async getTopSellingProducts(
    @Query() getOrderStatisticsDto: GetTopSellingProductsDto,
  ): Promise<GetOrderStatisticsResDto> {
    return { success: true, data: await this.orderService.getTopSellingProducts(getOrderStatisticsDto) };
  }

  @CacheRes(500, 'dashboard')
  @Get('order-by-provider')
  @Auth([RoleType.Admin, RoleType.Manager])
  @ApiOperation({
    summary: 'Get order statistic',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetOrderCountByProviderResDto,
  })
  async getOrderCountByProvider(
    @Query() getOrderCountByProviderDto: GetOrderCountByProviderDto,
  ): Promise<GetOrderCountByProviderResDto> {
    return { success: true, data: await this.orderService.getOrderCountByProvider(getOrderCountByProviderDto) };
  }

  @CacheRes(500, 'dashboard')
  @Get('total-paid-by-day')
  @Auth([RoleType.Admin, RoleType.Manager])
  @ApiOperation({
    summary: 'Get order statistic',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetTotalPaidOrdersByDayResDto,
  })
  async getTotalPaidOrdersByDay(
    @Query() getTotalPaidOrdersByDayDto: GetTotalPaidOrdersByDayDto,
  ): Promise<GetTotalPaidOrdersByDayResDto> {
    return { success: true, data: await this.orderService.getTotalPaidOrdersByDay(getTotalPaidOrdersByDayDto) };
  }

  @Post('/update-shipping-address')
  @Auth([RoleType.Admin, RoleType.Fulfillment])
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async updateShippingAddress(
    @Body() updateShippingAddressDto: UpdateShippingAddressDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateShippingAddress',
        method: 'POST',
        url: '/orders/update-shipping-address',
        message: 'Update shipping address',
        userId: user._id,
        body: updateShippingAddressDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.updateShippingAddress(updateShippingAddressDto, user),
    };
  }

  @Post('/received')
  @Auth([RoleType.Admin, RoleType.Shipment])
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async updateReceived(@Body() trackingsDto: TrackingsDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateReceived',
        method: 'POST',
        url: '/orders/update-received',
        message: 'Update received',
        userId: user._id,
        body: trackingsDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.updateReceived(trackingsDto, user),
    };
  }

  // @Get('/summary')
  // @Auth([RoleType.Admin, RoleType.Shipment])
  // @HttpCode(HttpStatus.OK)
  // @ApiOkResponse({
  //   type: ResDto,
  // })
  // async summary(@Body() trackingsDto: TrackingsDto, @AuthUser() user: UserDocument): Promise<ResDto> {
  //   this.logger.info({
  //     message: JSON.stringify({
  //       action: 'summary',
  //       method: 'POST',
  //       url: '/orders/summary',
  //       message: 'Get orders summary',
  //       userId: user._id,
  //       body: trackingsDto,
  //     }),
  //   });

  //   return {
  //     success: true,
  //     data: await this.orderService.getSummary(trackingsDto, user),
  //   };
  // }

  @Get('stats-chart-range')
  @Auth([
    RoleType.Admin,
    RoleType.Manager,
    RoleType.Fulfillment,
    RoleType.SellerManager,
    RoleType.Seller,
    RoleType.Accountant,
    RoleType.Logistics,
  ])
  @ApiOperation({
    summary: 'Get stats chart',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async getStatsChartRange(
    @Query() getStatsChartRangeDto: GetStatsChartRangeDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatsChartRange',
        method: 'GET',
        url: '/orders/stats-chart-range',
        message: 'Get stats chart range',
        userId: user._id,
        body: getStatsChartRangeDto,
      }),
    });

    return { success: true, data: await this.orderService.getStatsChartRange(getStatsChartRangeDto, user) };
  }

  @Get('status-summary')
  @Auth([RoleType.Admin, RoleType.Manager])
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async getOrderStatusSummary(@Query() getTotalOrderBeforeDateDto: GetTotalOrderBeforeDateDto): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getOrderStatusSummary',
        method: 'GET',
        url: '/orders/status-summary',
        message: 'Get order status summary',
        body: getTotalOrderBeforeDateDto,
      }),
    });

    return { success: true, data: await this.orderService.getOrderStatusSummary(getTotalOrderBeforeDateDto) };
  }

  @Get('/public-tracking-status-abjyuuf3fdsk384/:orderId')
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  @Auth([], [], {
    public: process.env.IS_PROD ? false : true,
  })
  @ApiOperation({
    summary: 'Get tracking status',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateOrderResDto,
  })
  async getTrackingStatus(@Param('orderId') orderId: string, @AuthUser() user?: UserDocument) {
    this.logger.info({
      message: JSON.stringify({
        action: 'getTrackingStatus',
        method: 'GET',
        url: `/orders/${orderId}`,
        message: 'Get tracking status',
        userId: user ? user._id : 'public',
        params: {
          orderId,
        },
      }),
    });

    return { success: true, data: await this.orderService.getTrackingStatus(orderId) };
  }
}
