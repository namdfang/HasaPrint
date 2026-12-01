import { Controller, Get, HttpCode, HttpStatus, Inject, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { GetDropShipOrdersDto, GetOrdersDto, ResDto, RoleType } from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { ReferrerService } from './referrer.service';

@Controller('referrers')
@ApiTags('referrers')
export class ReferrerController {
  constructor(
    @Inject('winston') private readonly logger: Logger,
    private readonly referrerService: ReferrerService,
  ) {}

  @Get('/orders')
  @Auth([RoleType.Referrer])
  @ApiOperation({
    summary: 'Get orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async getOrders(
    @Query()
    getOrdersDto: GetOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getReferrerOrders',
        method: 'GET',
        url: '/referrers/orders',
        message: 'Get referrer orders',
        userId: user._id,
        query: getOrdersDto,
      }),
    });

    return { success: true, ...(await this.referrerService.getOrders(getOrdersDto, user)) };
  }

  @Get('/dropship-orders')
  @Auth([RoleType.Referrer])
  @ApiOperation({
    summary: 'Get drop ship orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async getDropShipOrders(
    @Query()
    getDropShipOrdersDto: GetDropShipOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getDropShipOrders',
        method: 'GET',
        url: '/referrers/dropship-orders',
        message: 'Get drop ship orders',
        userId: user._id,
        query: getDropShipOrdersDto,
      }),
    });

    return { success: true, ...(await this.referrerService.getDropShipOrders(getDropShipOrdersDto, user)) };
  }
}
