import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  CancelS2bOrdersResDto,
  GetS2bOrdersDto,
  GetS2bOrdersResDto,
  PayS2bOrdersResDto,
  PushS2bOrdersResDto,
  RoleType,
  S2bImportDto,
  S2bImportResDto,
  S2bOrderIdsDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { S2bService } from './s2b.service';
import { S2bImportService } from './s2b-import.service';

@Controller('s2b')
@ApiTags('s2b')
export class S2bController {
  constructor(
    private readonly s2bService: S2bService,
    private readonly s2bImportService: S2bImportService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  private log(action: string, method: string, url: string, user: UserDocument, extra?: Record<string, unknown>) {
    this.logger.info({ message: JSON.stringify({ action, method, url, userId: user._id, ...extra }) });
  }

  @Get('orders')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get S2B push state of the given orders' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetS2bOrdersResDto })
  async getOrders(@Query() query: GetS2bOrdersDto, @AuthUser() user: UserDocument): Promise<GetS2bOrdersResDto> {
    const orderIds = query.orderIds
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, 500);

    this.log('getS2bOrders', 'GET', '/s2b/orders', user, { count: orderIds.length });

    return { success: true, data: await this.s2bService.getOrders(orderIds) };
  }

  @Post('orders/push')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Push ship-by-label orders to S2B (runs in background)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: PushS2bOrdersResDto })
  async pushOrders(@Body() body: S2bOrderIdsDto, @AuthUser() user: UserDocument): Promise<PushS2bOrdersResDto> {
    this.log('pushS2bOrders', 'POST', '/s2b/orders/push', user, { orderIds: body.orderIds });

    return { success: true, data: await this.s2bService.pushOrders(body.orderIds, user) };
  }

  @Post('orders/pay')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Pay pushed orders with the S2B balance, then upload labels (background)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: PayS2bOrdersResDto })
  async payOrders(@Body() body: S2bOrderIdsDto, @AuthUser() user: UserDocument): Promise<PayS2bOrdersResDto> {
    this.log('payS2bOrders', 'POST', '/s2b/orders/pay', user, { orderIds: body.orderIds });

    return { success: true, data: await this.s2bService.payOrders(body.orderIds) };
  }

  @Post('orders/cancel')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Cancel unpaid orders on S2B' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CancelS2bOrdersResDto })
  async cancelOrders(@Body() body: S2bOrderIdsDto, @AuthUser() user: UserDocument): Promise<CancelS2bOrdersResDto> {
    this.log('cancelS2bOrders', 'POST', '/s2b/orders/cancel', user, { orderIds: body.orderIds });

    return { success: true, data: await this.s2bService.cancelOrders(body.orderIds) };
  }

  @Post('orders/sync')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Pull order status from S2B for the given orders' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetS2bOrdersResDto })
  async syncOrders(@Body() body: S2bOrderIdsDto, @AuthUser() user: UserDocument): Promise<GetS2bOrdersResDto> {
    this.log('syncS2bOrders', 'POST', '/s2b/orders/sync', user, { orderIds: body.orderIds });

    return { success: true, data: await this.s2bService.syncOrders(body.orderIds) };
  }

  @Post('import/check')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Check pasted S2B order rows without creating orders' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: S2bImportResDto })
  async checkImport(@Body() body: S2bImportDto, @AuthUser() user: UserDocument): Promise<S2bImportResDto> {
    this.log('checkS2bImport', 'POST', '/s2b/import/check', user, { length: body.text.length });

    return { success: true, data: { rows: await this.s2bImportService.check(body.text, user), imported: 0 } };
  }

  @Post('import')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Create ship-by-label orders in the caller account from pasted S2B rows' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: S2bImportResDto })
  async importOrders(@Body() body: S2bImportDto, @AuthUser() user: UserDocument): Promise<S2bImportResDto> {
    this.log('importS2bOrders', 'POST', '/s2b/import', user, { length: body.text.length });

    return { success: true, data: await this.s2bImportService.import(body.text, user) };
  }
}
