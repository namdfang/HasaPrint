import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  CreateProviderOrderDto,
  CreateProviderOrderResDto,
  GetProviderOrderResDto,
  GetProviderOrdersDto,
  GetProviderOrdersResDto,
  RoleType,
  UpdateProviderOrderDto,
  UpdateProviderOrderResDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { ProviderOrderService } from './provider-order.service';

@Controller('providerOrders')
@ApiTags('providerOrders')
export class ProviderOrderController {
  constructor(
    private readonly providerOrderService: ProviderOrderService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Fulfillment, RoleType.Accountant])
  @ApiOperation({
    summary: 'Get provider orders',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProviderOrdersResDto,
  })
  async getProviderOrders(
    @Query()
    getProviderOrdersDto: GetProviderOrdersDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetProviderOrdersResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProviderOrders',
        method: 'GET',
        url: '/providerOrders',
        message: 'Get provider orders',
        userId: user._id,
        query: getProviderOrdersDto,
      }),
    });

    return { success: true, ...(await this.providerOrderService.getProviderOrders(getProviderOrdersDto, user)) };
  }

  @Post()
  @Auth([RoleType.Admin, RoleType.Fulfillment])
  @ApiOperation({
    summary: 'Create provider order',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateProviderOrderResDto,
  })
  async createProviderOrder(
    @Body() createProviderOrderDto: CreateProviderOrderDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateProviderOrderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createProviderOrder',
        method: 'POST',
        url: '/providerOrders',
        message: 'Create provider order',
        userId: user._id,
        body: createProviderOrderDto,
      }),
    });

    return { success: true, data: await this.providerOrderService.createProviderOrder(createProviderOrderDto) };
  }

  @Patch(':providerOrderId')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Update provider order',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateProviderOrderResDto,
    description: 'Update provider order',
  })
  async updateProviderOrder(
    @Param('providerOrderId') providerOrderId: string,
    @Body() updateProviderOrderDto: UpdateProviderOrderDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateProviderOrderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateProviderOrder',
        method: 'PATCH',
        url: `/providerOrders/${providerOrderId}`,
        message: 'Update provider order',
        userId: user.id,
        body: updateProviderOrderDto,
        params: {
          providerOrderId,
        },
      }),
    });

    return {
      success: true,
      data: await this.providerOrderService.updateProviderOrder(providerOrderId, updateProviderOrderDto),
    };
  }

  @Get(':providerOrderId')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Fulfillment])
  @ApiOperation({
    summary: 'Get provider order',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProviderOrderResDto,
  })
  async getProviderOrder(
    @Param('providerOrderId') providerOrderId: string,
    @AuthUser() user: UserDocument,
  ): Promise<GetProviderOrderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProviderOrder',
        method: 'GET',
        url: `/providerOrders/${providerOrderId}`,
        message: 'Get provider order',
        userId: user._id,
        params: {
          providerOrderId,
        },
      }),
    });

    return { success: true, data: await this.providerOrderService.getProviderOrder(providerOrderId) };
  }
}
