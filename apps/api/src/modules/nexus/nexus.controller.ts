import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  CancelNexusOrdersResDto,
  GetNexusOrdersDto,
  GetNexusOrdersResDto,
  PayNexusOrdersResDto,
  PushNexusOrdersResDto,
  RoleType,
  NexusImportDto,
  NexusImportResDto,
  NexusOrderIdsDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { NexusService } from './nexus.service';
import { NexusImportService } from './nexus-import.service';

@Controller('nexus')
@ApiTags('nexus')
export class NexusController {
  constructor(
    private readonly nexusService: NexusService,
    private readonly nexusImportService: NexusImportService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  private log(action: string, method: string, url: string, user: UserDocument, extra?: Record<string, unknown>) {
    this.logger.info({ message: JSON.stringify({ action, method, url, userId: user._id, ...extra }) });
  }

  @Get('orders')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get Nexus push state of the given orders' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetNexusOrdersResDto })
  async getOrders(@Query() query: GetNexusOrdersDto, @AuthUser() user: UserDocument): Promise<GetNexusOrdersResDto> {
    const orderIds = query.orderIds
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, 500);

    this.log('getNexusOrders', 'GET', '/nexus/orders', user, { count: orderIds.length });

    return { success: true, data: await this.nexusService.getOrders(orderIds) };
  }

  @Post('orders/push')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Push ship-by-label orders to Nexus (runs in background)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: PushNexusOrdersResDto })
  async pushOrders(@Body() body: NexusOrderIdsDto, @AuthUser() user: UserDocument): Promise<PushNexusOrdersResDto> {
    this.log('pushNexusOrders', 'POST', '/nexus/orders/push', user, { orderIds: body.orderIds });

    return { success: true, data: await this.nexusService.pushOrders(body.orderIds, user) };
  }

  @Post('orders/pay')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Pay pushed orders with the Nexus balance, then upload labels (background)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: PayNexusOrdersResDto })
  async payOrders(@Body() body: NexusOrderIdsDto, @AuthUser() user: UserDocument): Promise<PayNexusOrdersResDto> {
    this.log('payNexusOrders', 'POST', '/nexus/orders/pay', user, { orderIds: body.orderIds });

    return { success: true, data: await this.nexusService.payOrders(body.orderIds) };
  }

  @Post('orders/cancel')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Cancel unpaid orders on Nexus' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CancelNexusOrdersResDto })
  async cancelOrders(@Body() body: NexusOrderIdsDto, @AuthUser() user: UserDocument): Promise<CancelNexusOrdersResDto> {
    this.log('cancelNexusOrders', 'POST', '/nexus/orders/cancel', user, { orderIds: body.orderIds });

    return { success: true, data: await this.nexusService.cancelOrders(body.orderIds) };
  }

  @Post('orders/sync')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Pull order status from Nexus for the given orders' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetNexusOrdersResDto })
  async syncOrders(@Body() body: NexusOrderIdsDto, @AuthUser() user: UserDocument): Promise<GetNexusOrdersResDto> {
    this.log('syncNexusOrders', 'POST', '/nexus/orders/sync', user, { orderIds: body.orderIds });

    return { success: true, data: await this.nexusService.syncOrders(body.orderIds) };
  }

  @Post('import/check')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Check pasted Nexus order rows without creating orders' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: NexusImportResDto })
  async checkImport(@Body() body: NexusImportDto, @AuthUser() user: UserDocument): Promise<NexusImportResDto> {
    this.log('checkNexusImport', 'POST', '/nexus/import/check', user, { length: body.text.length });

    return { success: true, data: { rows: await this.nexusImportService.check(body.text, user), imported: 0 } };
  }

  @Post('import')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Create ship-by-label orders in the caller account from pasted Nexus rows' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: NexusImportResDto })
  async importOrders(@Body() body: NexusImportDto, @AuthUser() user: UserDocument): Promise<NexusImportResDto> {
    this.log('importNexusOrders', 'POST', '/nexus/import', user, { length: body.text.length });

    return { success: true, data: await this.nexusImportService.import(body.text, user) };
  }
}
