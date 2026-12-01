import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  ExportDropShipOrdersDto,
  ExportPaymentsDto,
  ExportTopupsDto,
  ExportTrackingsDto,
  GetExportDto,
  GetOrdersDto,
  PageQueryDto,
  ResDto,
  RoleType,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { ExportService } from './export.service';

@Controller('exports')
@ApiTags('exports')
export class ExportController {
  constructor(
    private readonly exportService: ExportService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Post('orders')
  @Auth([
    RoleType.Manager,
    RoleType.Admin,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Accountant,
    RoleType.Provider,
    RoleType.Support,
  ])
  @ApiOperation({
    summary: 'Export orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async exportOrders(@Query() getOrdersDto: GetOrdersDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    console.log('🚀 ~ ExportController ~ exportOrders ~ getOrdersDto:', getOrdersDto);
    this.logger.info({
      message: JSON.stringify({
        action: 'exportOrders',
        method: 'POST',
        url: '/exports/orders',
        message: 'Export orders',
        userId: user._id,
        query: getOrdersDto,
      }),
    });

    return { success: true, data: await this.exportService.exportOrders(getOrdersDto, user) };
  }

  @Post('dropship-orders')
  @Auth([
    RoleType.Manager,
    RoleType.Admin,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Accountant,
    RoleType.Provider,
    RoleType.Support,
  ])
  @ApiOperation({
    summary: 'Export dropship orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async exportDropShipOrders(
    @Query() exportDropShipOrdersDto: ExportDropShipOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'exportDropShipOrders',
        method: 'POST',
        url: '/exports/dropship-orders',
        message: 'Export dropship orders',
        userId: user._id,
        query: exportDropShipOrdersDto,
      }),
    });

    return { success: true, data: await this.exportService.exportDropShipOrders(exportDropShipOrdersDto, user) };
  }

  @Post('stock-orders')
  @Auth([
    RoleType.Manager,
    RoleType.Admin,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Accountant,
    RoleType.Provider,
    RoleType.Support,
  ])
  @ApiOperation({
    summary: 'Export stock orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async exportStockOrders(
    @Query() exportStockOrdersDto: ExportStockOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'exportStockOrders',
        method: 'POST',
        url: '/exports/stock-orders',
        message: 'Export stock orders',
        userId: user._id,
        query: exportStockOrdersDto,
      }),
    });

    return { success: true, data: await this.exportService.exportStockOrders(exportStockOrdersDto, user) };
  }

  @Post('payments')
  @Auth([
    RoleType.Manager,
    RoleType.Admin,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Accountant,
    RoleType.Provider,
    RoleType.Support,
  ])
  @ApiOkResponse({
    type: ResDto,
  })
  async exportPayments(@Body() exportPaymentsDto: ExportPaymentsDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'exportPayments',
        method: 'POST',
        url: '/exports/payments',
        message: 'Export payments',
        userId: user._id,
        body: exportPaymentsDto,
      }),
    });

    return { success: true, data: await this.exportService.exportPayments(exportPaymentsDto, user) };
  }

  @Post('trackings')
  @Auth([
    RoleType.Manager,
    RoleType.Admin,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Accountant,
    RoleType.Provider,
    RoleType.Support,
  ])
  @ApiOkResponse({
    type: ResDto,
  })
  async exportTrackings(
    @Body() exportTrackingsDto: ExportTrackingsDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'exportTrackings',
        method: 'POST',
        url: '/exports/trackings',
        message: 'Export trackings',
        userId: user._id,
        body: exportTrackingsDto,
      }),
    });

    return { success: true, data: await this.exportService.exportTrackings(exportTrackingsDto, user) };
  }

  @Post('topups')
  @Auth([
    RoleType.Manager,
    RoleType.Admin,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Accountant,
    RoleType.Provider,
    RoleType.Support,
  ])
  @ApiOkResponse({
    type: ResDto,
  })
  async exportTopups(@Body() exportTopupsDto: ExportTopupsDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'exportTopups',
        method: 'POST',
        url: '/exports/topups',
        message: 'Export topups',
        userId: user._id,
        body: exportTopupsDto,
      }),
    });

    return { success: true, data: await this.exportService.exportTopups(exportTopupsDto, user) };
  }

  @Get()
  @Auth([
    RoleType.Manager,
    RoleType.Admin,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Accountant,
    RoleType.Provider,
    RoleType.Support,
  ])
  @ApiOperation({
    summary: 'Get orders exported',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetExportDto,
  })
  async getExports(@Query() pageQueryDto: PageQueryDto, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getExports',
        method: 'POST',
        url: '/exports',
        message: 'Get exports',
        userId: user._id,
        query: pageQueryDto,
      }),
    });

    return { success: true, data: await this.exportService.getExports({ pageQueryDto, user }) };
  }
}
