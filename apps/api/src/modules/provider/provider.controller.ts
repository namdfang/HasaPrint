import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  Countries,
  CreateProviderDto,
  CreateProviderResDto,
  GetProvidersDto,
  GetProvidersResDto,
  ResDto,
  RoleType,
  UpdateProviderDto,
  UpdateProviderResDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { ProviderService } from './provider.service';

@Controller('providers')
@ApiTags('providers')
export class ProviderController {
  constructor(
    private readonly providerService: ProviderService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @Auth([], [], {
    public: process.env.IS_PROD ? true : false,
  })
  @ApiOperation({
    summary: 'Get providers',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProvidersResDto,
  })
  async getProviders(
    @Query() getProvidersDto: GetProvidersDto,
    @AuthUser() user?: UserDocument,
  ): Promise<GetProvidersResDto> {
    return {
      success: true,
      ...(await this.providerService.getProviders(getProvidersDto, user)),
    };
  }

  @Get('/countries')
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  @ApiOperation({
    summary: 'Get countries',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  getCountries(): Promise<ResDto> {
    return {
      success: true,
      data: Countries,
    };
  }

  @Post()
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Create provider',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateProviderResDto,
  })
  async createProvider(
    @Body() createProviderDto: CreateProviderDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateProviderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createProvider',
        method: 'POST',
        url: '/providers',
        message: 'Create provider',
        body: createProviderDto,
        userId: user._id,
      }),
    });

    return { success: true, data: await this.providerService.createProvider(createProviderDto) };
  }

  @Patch(':providerId')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'Update provider',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateProviderResDto,
  })
  async updateProvider(
    @Param('providerId') providerId: string,
    @Body() updateProviderDto: UpdateProviderDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateProviderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateProvider',
        method: 'PATCH',
        url: `/providers/${providerId}`,
        message: 'Update provider',
        body: updateProviderDto,
        params: {
          providerId,
        },
        userId: user._id,
      }),
    });

    return { success: true, data: await this.providerService.updateProvider(providerId, updateProviderDto) };
  }
}
