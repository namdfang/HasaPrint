import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Query, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { FastifyReply } from 'fastify';
import {
  CalculateDropShipOrdersPaymentResDto,
  CancelDropShipOrdersDto,
  DROPSHIP_ORDER_TYPE,
  DropshipOrderStatus,
  GetDropShipOrdersDto,
  GetDropShipOrdersResDto,
  GetDropShipOrderStatisticsDto,
  GetDropShipOrderStatisticsResDto,
  ImportDropShipOrdersDto,
  ImportOrdersDto,
  PayDropShipOrdersDto,
  ResDto,
  RoleType,
  TrackingsDto,
  UpdateDropShipOrderInfoDto,
  UpdateDropShipOrderResDto,
  UpdateNoteDto,
  UpdateOrderResDto,
  UpdateOrderTrackingDto,
  UpdateShippingAddressDto,
} from 'shared';
import { Readable } from 'stream';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { DropShipOrderService } from './dropship-order.service';

@Controller('dropship-orders')
@ApiTags('dropship-orders')
export class DropShipOrderController {
  constructor(
    private readonly orderService: DropShipOrderService,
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
    type: GetDropShipOrdersResDto,
  })
  async getDropShipOrders(
    @Query() getDropShipOrdersDto: GetDropShipOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetDropShipOrdersResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getDropShipOrders',
        method: 'GET',
        url: '/orders',
        message: 'Get orders',
        userId: user._id,
        query: getDropShipOrdersDto,
      }),
    });

    return { success: true, ...(await this.orderService.getDropShipOrders(getDropShipOrdersDto, user)) };
  }

  @Get('/label-info')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Get orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetDropShipOrdersResDto,
  })
  async getOrdersWithLabelInfo(
    @Query() getOrdersDto: GetDropShipOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetDropShipOrdersResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getOrders',
        method: 'GET',
        url: '/dropship-orders/orders/label-info',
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
    type: GetDropShipOrderStatisticsResDto,
  })
  async getStatistics(
    @Query() getDropShipOrderStatisticsDto: GetDropShipOrderStatisticsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetDropShipOrderStatisticsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatistics',
        method: 'GET',
        url: '/orders/statistic',
        message: 'Get order statistics',
        userId: user._id,
        query: getDropShipOrderStatisticsDto,
      }),
    });

    return { success: true, data: await this.orderService.getStatistics(getDropShipOrderStatisticsDto, user) };
  }

  @Post('/import/:type')
  @Auth([RoleType.Seller, RoleType.Admin])
  @ApiOperation({
    summary: 'DropShipOrders import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importDropShipOrders(
    @Body() importDropShipOrdersDto: ImportDropShipOrdersDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
    @Param('type') type: DROPSHIP_ORDER_TYPE = DROPSHIP_ORDER_TYPE.SYSTEM,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importDropShipOrders',
        method: 'POST',
        url: '/orders/import',
        message: 'DropShipOrders import via Excel files',
        userId: user._id,
        body: importDropShipOrdersDto,
      }),
    });

    // return { success: true, data: await this.orderService.importDropShipOrders(importDropShipOrdersDto, user) };

    const fileData = await this.orderService.importDropShipOrders(importDropShipOrdersDto, type, user);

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
  async importDropShipOrderStatus(
    @Body() importStatusDto: ImportDropShipOrdersDto,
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

    const fileData = await this.orderService.importStatusDropShipOrders(importStatusDto, user);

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
    type: UpdateDropShipOrderResDto,
  })
  async updateSellerNote(
    @Param('id') id: string,
    @Body() updateNoteDto: UpdateNoteDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateDropShipOrderResDto> {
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
    type: UpdateDropShipOrderResDto,
  })
  async updateStatus(
    @Body() status: DropshipOrderStatus,
    @Param('id') id: string,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateDropShipOrderResDto> {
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
    type: UpdateDropShipOrderResDto,
  })
  async getDropShipOrder(
    @Param('orderId') orderId: string,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateDropShipOrderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getDropShipOrder',
        method: 'GET',
        url: `/orders/${orderId}`,
        message: 'Get order detail',
        userId: user._id,
        params: {
          orderId,
        },
      }),
    });

    return { success: true, data: await this.orderService.getDropShipOrderDetail(orderId, user) };
  }

  @Post('calculate-orders-payment')
  @Auth([RoleType.Seller, RoleType.Admin])
  @ApiOperation({
    summary: 'Calculate orders payment',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CalculateDropShipOrdersPaymentResDto,
  })
  async calculateDropShipOrdersPayment(
    @Body() payDropShipOrdersDto: PayDropShipOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<CalculateDropShipOrdersPaymentResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'calculateDropShipOrdersPayment',
        method: 'POST',
        url: '/orders/calculate-orders-payment',
        message: 'Calculate orders payment',
        userId: user._id,
        body: payDropShipOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.calculateDropShipOrdersPayment(payDropShipOrdersDto, user) };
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
  async payDropShipOrders(
    @Body() payDropShipOrdersDto: PayDropShipOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'payDropShipOrders',
        method: 'POST',
        url: '/orders/pay-orders',
        message: 'Bulk paid orders',
        userId: user._id,
        body: payDropShipOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.payDropShipOrders(payDropShipOrdersDto, user) };
  }

  @Post('cancel')
  @Auth([RoleType.Seller, RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Cancel dropship orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async cancelDropShipOrders(
    @Body() cancelDropShipOrdersDto: CancelDropShipOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'cancelDropShipOrders',
        method: 'POST',
        url: '/orders/cancel',
        message: 'Cancel orders',
        userId: user._id,
        body: cancelDropShipOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.cancelDropShipOrders(cancelDropShipOrdersDto, user) };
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
  async adminCancelDropShipOrders(
    @Body() cancelDropShipOrdersDto: CancelDropShipOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'adminCancelDropShipOrders',
        method: 'POST',
        url: '/orders/admin-cancel',
        message: 'Cancel orders by admin',
        userId: user._id,
        body: cancelDropShipOrdersDto,
      }),
    });

    return { success: true, data: await this.orderService.adminCancelDropShipOrders(cancelDropShipOrdersDto, user) };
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
        url: '/dropship-orders/update-price',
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
        url: '/dropship-orders/update-item-weight',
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
        url: '/dropship-orders/update-item-info',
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
    summary: 'Update drop ship order info',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async updateDropShipOrderInfo(
    @Param('itemId') itemId: string,
    @Body() updateDropShipOrderInfoDto: UpdateDropShipOrderInfoDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateDropShipOrderInfo',
        method: 'POST',
        url: '/orders/info/:itemId',
        message: 'Update drop ship order info',
        userId: user._id,
      }),
    });

    return {
      success: true,
      data: await this.orderService.updateDropShipOrderInfo(itemId, updateDropShipOrderInfoDto, user),
    };
  }
}
