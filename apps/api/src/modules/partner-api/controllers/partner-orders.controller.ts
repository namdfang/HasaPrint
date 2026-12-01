import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiScope,
  CancelPartnerOrderResDto,
  CreatePartnerOrdersBulkDto,
  CreatePartnerOrdersBulkResDto,
  ListPartnerOrdersQueryDto,
  ListPartnerOrdersResDto,
  PartnerOrderResDto,
} from 'shared';
import { Logger } from 'winston';

import { UserService } from '../../user/user.service';
import { ApiUser, type ApiUserContext } from '../decorators/api-user.decorator';
import { RequireScope } from '../decorators/require-scope.decorator';
import { PartnerApiExceptionFilter } from '../filters/partner-api-exception.filter';
import { ApiPermissionGuard } from '../guards/api-permission.guard';
import { ApiRateLimitGuard } from '../guards/api-rate-limit.guard';
import { HmacAuthGuard } from '../guards/hmac-auth.guard';
import { ApiAuditLogInterceptor } from '../interceptors/api-audit-log.interceptor';
import { PartnerApiService } from '../services/partner-api.service';

@Controller('partner/orders')
@UseGuards(HmacAuthGuard, ApiRateLimitGuard, ApiPermissionGuard)
@UseInterceptors(ApiAuditLogInterceptor)
@UseFilters(PartnerApiExceptionFilter)
@ApiTags('partner-api')
export class PartnerOrdersController {
  constructor(
    private readonly partnerApiService: PartnerApiService,
    private readonly userService: UserService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @RequireScope(ApiScope.OrdersRead)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List orders' })
  @ApiOkResponse({ type: ListPartnerOrdersResDto })
  async list(@Query() query: ListPartnerOrdersQueryDto, @ApiUser() user: ApiUserContext) {
    return this.partnerApiService.listOrders(query, user);
  }

  @Get(':orderCode')
  @RequireScope(ApiScope.OrdersRead)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get order detail' })
  @ApiOkResponse({ type: PartnerOrderResDto })
  async detail(@Param('orderCode') orderCode: string, @ApiUser() user: ApiUserContext) {
    return this.partnerApiService.getOrder(orderCode, user);
  }

  @Post()
  @RequireScope(ApiScope.OrdersWrite)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Create one or many orders (bulk). Validates ALL orders first; if any fails → no orders created.',
  })
  @ApiOkResponse({ type: CreatePartnerOrdersBulkResDto })
  async create(@Body() dto: CreatePartnerOrdersBulkDto, @ApiUser() ctx: ApiUserContext) {
    this.logger.info({
      message: JSON.stringify({
        action: 'partnerCreateOrders',
        userId: ctx.userId,
        env: ctx.env,
        count: dto.orders?.length,
      }),
    });

    const userDoc = await this.userService.getUserById(ctx.userId);

    return this.partnerApiService.createOrders(dto, ctx, userDoc as any);
  }

  @Post(':orderCode/cancel')
  @RequireScope(ApiScope.OrdersCancel)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel order' })
  @ApiOkResponse({ type: CancelPartnerOrderResDto })
  async cancel(@Param('orderCode') orderCode: string, @ApiUser() user: ApiUserContext) {
    return this.partnerApiService.cancelOrder(orderCode, user);
  }
}
