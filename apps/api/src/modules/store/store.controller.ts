import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  CreateStoreDto,
  CreateStoreResDto,
  GetStoreResDto,
  GetStoresDto,
  GetStoresResDto,
  RoleType,
  UpdateStoreDto,
  UpdateStoreResDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { StoreService } from './store.service';

@Controller('stores')
@ApiTags('stores')
export class StoreController {
  constructor(
    private readonly storeService: StoreService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  @Auth([
    RoleType.Admin,
    RoleType.Manager,
    RoleType.Support,
    RoleType.Accountant,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Provider,
    RoleType.Seller,
  ])
  @ApiOperation({
    summary: 'Get stores',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetStoresResDto,
  })
  async getStores(
    @Query()
    getStoresDto: GetStoresDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetStoresResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStores',
        method: 'GET',
        url: '/stores',
        message: 'Get stores',
        userId: user._id,
        query: getStoresDto,
      }),
    });

    return { success: true, ...(await this.storeService.getStores(getStoresDto, user)) };
  }

  @Post()
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Create store',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateStoreResDto,
  })
  async createStore(
    @Body() createStoreDto: CreateStoreDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateStoreResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createStore',
        method: 'POST',
        url: '/stores',
        message: 'Create store',
        userId: user._id,
        body: createStoreDto,
      }),
    });

    return { success: true, data: await this.storeService.createStore(createStoreDto, user) };
  }

  @Patch(':storeId')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Update store',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateStoreResDto,
    description: 'Update store',
  })
  async updateStore(
    @Param('storeId') storeId: string,
    @Body() createStoreDto: UpdateStoreDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateStoreResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateStore',
        method: 'PATCH',
        url: `/stores/${storeId}`,
        message: 'Update store',
        userId: user.id,
        body: createStoreDto,
        params: {
          storeId,
        },
      }),
    });

    return { success: true, data: await this.storeService.updateStore(storeId, createStoreDto) };
  }

  @Get(':storeId')
  @Auth([RoleType.Seller, RoleType.Admin])
  @ApiOperation({
    summary: 'Get store',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetStoreResDto,
  })
  async getStore(@Param('storeId') storeId: string, @AuthUser() user: UserDocument): Promise<GetStoreResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStore',
        method: 'GET',
        url: `/stores/${storeId}`,
        message: 'Get store',
        userId: user._id,
        params: {
          storeId,
        },
      }),
    });

    return { success: true, data: await this.storeService.getStore(storeId) };
  }
}
