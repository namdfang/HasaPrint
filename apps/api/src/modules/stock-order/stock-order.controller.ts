import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Query, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { FastifyReply } from 'fastify';
import {
  CalculateStockOrdersPaymentResDto,
  CancelStockOrdersDto,
  GetStockOrdersDto,
  GetStockOrdersResDto,
  GetStockOrderStatisticsDto,
  GetStockOrderStatisticsResDto,
  ImportOrdersDto,
  ImportStockOrdersDto,
  PayStockOrdersDto,
  ResDto,
  RoleType,
  StockOrderStatus,
  TrackingsDto,
  UpdateNoteDto,
  UpdateOrderResDto,
  UpdateOrderTrackingDto,
  UpdateShippingAddressDto,
  UpdateStockOrderInfoDto,
  UpdateStockOrderResDto,
} from 'shared';
import { Readable } from 'stream';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { StockOrderService } from './stock-order.service';

@Controller('stock-orders')
@ApiTags('stock-orders')
export class StockOrderController {
  constructor(
    private readonly orderService: StockOrderService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @Auth([
    RoleType.Admin,
    RoleType.Manager,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Provider,
    RoleType.Accountant,
    RoleType.Support,
  ])
  @ApiOperation({
    summary: 'Get orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetStockOrdersResDto,
  })
  async getStockOrders(
    @Query() getStockOrdersDto: GetStockOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetStockOrdersResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStockOrders',
        method: 'GET',
        url: '/orders',
        message: 'Get orders',
        userId: user._id,
        query: getStockOrdersDto,
      }),
    });

    return { success: true, ...(await this.orderService.getStockOrders(getStockOrdersDto, user)) };
  }

  @Get('/label-info')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Get orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetStockOrdersResDto,
  })
  async getOrdersWithLabelInfo(
    @Query() getOrdersDto: GetStockOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetStockOrdersResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getOrders',
        method: 'GET',
        url: '/stock-orders/orders/label-info',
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
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Provider,
    RoleType.Accountant,
    RoleType.Referrer,
    RoleType.Support,
  ])
  @ApiOperation({
    summary: 'Get order statistics',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetStockOrderStatisticsResDto,
  })
  async getStatistics(
    @Query() getStockOrderStatisticsDto: GetStockOrderStatisticsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetStockOrderStatisticsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatistics',
        method: 'GET',
        url: '/orders/statistic',
        message: 'Get order statistics',
        userId: user._id,
        query: getStockOrderStatisticsDto,
      }),
    });

    return { success: true, data: await this.orderService.getStatistics(getStockOrderStatisticsDto, user) };
  }

  @Post('/import')
  @Auth([RoleType.Seller, RoleType.Admin])
  @ApiOperation({
    summary: 'StockOrders import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importStockOrders(
    @Body() importStockOrdersDto: ImportStockOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importStockOrders',
        method: 'POST',
        url: '/orders/import',
        message: 'StockOrders import via Excel files',
        userId: user._id,
        body: importStockOrdersDto,
      }),
    });

    // return { success: true, data: await this.orderService.importStockOrders(importStockOrdersDto, user) };

    const fileData = await this.orderService.importStockOrders(importStockOrdersDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=orders_import_result_${new Date().toISOString()}.csv`,
    );

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post('/import-status')
  @Auth([RoleType.Admin, RoleType.Logistics, RoleType.Manager])
  @ApiOperation({
    summary: 'Status import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importStockOrderStatus(
    @Body() importStatusDto: ImportStockOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importStatus',
        method: 'POST',
        url: '/orders/import-status',
        message: 'Status import via Excel files',
        userId: user._id,
        body: importStatusDto,
      }),
    });

    // return { success: true, data: await this.orderService.importShipOuts(importShipOutsDto, user) };

    const fileData = await this.orderService.importStatusStockOrders(importStatusDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=status_import_result_${new Date().toISOString()}.csv`,
    );

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post('/:id/update-seller-note')
  @Auth([RoleType.Admin, RoleType.SellerManager, RoleType.Seller])
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateStockOrderResDto,
  })
  async updateSellerNote(
    @Param('id') id: string,
    @Body() updateNoteDto: UpdateNoteDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateStockOrderResDto> {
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

  @Post(':id/status')
  @Auth([RoleType.Seller])
  @ApiOperation({
    summary: 'Update status',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateStockOrderResDto,
  })
  async updateStatus(
    @Body() status: StockOrderStatus,
    @Param('id') id: string,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateStockOrderResDto> {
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
  ])
  @ApiOperation({
    summary: 'Get order detail',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateStockOrderResDto,
  })
  async getStockOrder(
    @Param('orderId') orderId: string,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateStockOrderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStockOrder',
        method: 'GET',
        url: `/orders/${orderId}`,
        message: 'Get order detail',
        userId: user._id,
        params: {
          orderId,
        },
      }),
    });

    return { success: true, data: await this.orderService.getStockOrderDetail(orderId, user) };
  }

  @Post('calculate-orders-payment')
  @Auth([RoleType.Seller, RoleType.Admin])
  @ApiOperation({
    summary: 'Calculate orders payment',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CalculateStockOrdersPaymentResDto,
  })
  async calculateStockOrdersPayment(
    @Body() payStockOrdersDto: PayStockOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<CalculateStockOrdersPaymentResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'calculateStockOrdersPayment',
        method: 'POST',
        url: '/orders/calculate-orders-payment',
        message: 'Calculate orders payment',
        userId: user._id,
        body: payStockOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.calculateStockOrdersPayment(payStockOrdersDto, user) };
  }

  @Post('pay-orders')
  @Auth([RoleType.SellerManager, RoleType.Admin, RoleType.Seller]) // RoleType.Seller
  @ApiOperation({
    summary: 'Bulk paid orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async payStockOrders(@Body() payStockOrdersDto: PayStockOrdersDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'payStockOrders',
        method: 'POST',
        url: '/orders/pay-orders',
        message: 'Bulk paid orders',
        userId: user._id,
        body: payStockOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.payStockOrders(payStockOrdersDto, user) };
  }

  @Post('cancel')
  @Auth([RoleType.Seller, RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Cancel stock orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async cancelStockOrders(
    @Body() cancelStockOrdersDto: CancelStockOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'cancelStockOrders',
        method: 'POST',
        url: '/orders/cancel',
        message: 'Cancel orders',
        userId: user._id,
        body: cancelStockOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.cancelStockOrders(cancelStockOrdersDto, user) };
  }

  @Post('admin-cancel')
  @Auth([RoleType.Admin, RoleType.Fulfillment, RoleType.Manager, RoleType.Logistics])
  @ApiOperation({
    summary: 'Cancel orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async adminCancelStockOrders(
    @Body() cancelStockOrdersDto: CancelStockOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'adminCancelStockOrders',
        method: 'POST',
        url: '/orders/admin-cancel',
        message: 'Cancel orders by admin',
        userId: user._id,
        body: cancelStockOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.adminCancelStockOrders(cancelStockOrdersDto, user) };
  }

  @Post('/update-shipping-address')
  @Auth([RoleType.Admin, RoleType.Fulfillment, RoleType.Seller])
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

  @Get('/summary')
  @Auth([RoleType.Admin, RoleType.Shipment])
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async summary(@Body() trackingsDto: TrackingsDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'summary',
        method: 'POST',
        url: '/orders/summary',
        message: 'Get orders summary',
        userId: user._id,
        body: trackingsDto,
      }),
    });

    return {
      success: true,
      data: await this.orderService.getSummary(),
    };
  }

  @Post('/update-price')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Logistics])
  @ApiOperation({
    summary: 'Prices import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importOrderPrices(
    @Body() importPricesDto: ImportOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importOrderPrices',
        method: 'POST',
        url: '/stock-orders/update-price',
        message: 'Prices import via Excel files',
        userId: user._id,
        body: importPricesDto,
      }),
    });

    // return { success: true, data: await this.orderService.importTrackings(importTrackingsDto, user) };

    const fileData = await this.orderService.importOrderPrices(importPricesDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=trackings_import_result_${new Date().toISOString()}.csv`,
    );

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post('/update-item-weight')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Logistics])
  @ApiOperation({
    summary: 'Prices import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importOrderItemWeight(
    @Body() importItemWeightDto: ImportOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importOrderItemWeight',
        method: 'POST',
        url: '/stock-orders/update-item-weight',
        message: 'Item weight import via Excel files',
        userId: user._id,
        body: importItemWeightDto,
      }),
    });

    // return { success: true, data: await this.orderService.importTrackings(importTrackingsDto, user) };

    const fileData = await this.orderService.importOrderItemWeight(importItemWeightDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=trackings_import_result_${new Date().toISOString()}.csv`,
    );

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post('/update-item-info')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Logistics])
  @ApiOperation({
    summary: 'Prices import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importOrderItemInfo(
    @Body() importItemInfoDto: ImportOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importOrderItemInfo',
        method: 'POST',
        url: '/stock-orders/update-item-info',
        message: 'Item info import via Excel files',
        userId: user._id,
        body: importItemInfoDto,
      }),
    });

    // return { success: true, data: await this.orderService.importTrackings(importTrackingsDto, user) };

    const fileData = await this.orderService.importOrderItemInfo(importItemInfoDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=trackings_import_result_${new Date().toISOString()}.csv`,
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

  @Post('/refetch-trackings')
  @Auth([RoleType.Admin, RoleType.Logistics])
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

  @Post('/info/:itemId')
  @Auth([RoleType.Admin, RoleType.Logistics, RoleType.Fulfillment, RoleType.Seller, RoleType.SellerManager])
  @ApiOperation({
    summary: 'Update stock order info',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async updateStockOrderInfo(
    @Param('itemId') itemId: string,
    @Body() updateStockOrderInfoDto: UpdateStockOrderInfoDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateStockOrderInfo',
        method: 'POST',
        url: '/orders/info/:itemId',
        message: 'Update stock order info',
        userId: user._id,
      }),
    });

    return {
      success: true,
      data: await this.orderService.updateStockOrderInfo(itemId, updateStockOrderInfoDto),
    };
  }
}
