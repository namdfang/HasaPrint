import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  CreateWebhookDto,
  CreateWebhookResDto,
  GetWebhookResDto,
  GetWebhooksDto,
  GetWebhooksResDto,
  ResDto,
  RoleType,
  UpdateWebhookDto,
  UpdateWebhookResDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { WebhookRepository } from './webhook.repository';
import { WebhookService } from './webhook.service';

@Controller('webhooks')
@ApiTags('webhooks')
export class WebhookController {
  constructor(
    private readonly webhookService: WebhookService,
    private readonly webhookRepository: WebhookRepository,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Get webhooks',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetWebhooksResDto,
  })
  async getWebhooks(
    @Query()
    getWebhooksDto: GetWebhooksDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetWebhooksResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getWebhooks',
        method: 'GET',
        url: '/webhooks',
        message: 'Get webhooks',
        userId: user._id,
        query: getWebhooksDto,
      }),
    });

    return { success: true, ...(await this.webhookService.getWebhooks(getWebhooksDto, user)) };
  }

  @Post()
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Create webhook',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateWebhookResDto,
  })
  async createWebhook(
    @Body() createWebhookDto: CreateWebhookDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateWebhookResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createWebhook',
        method: 'POST',
        url: '/webhooks',
        message: 'Create webhook',
        userId: user._id,
        body: createWebhookDto,
      }),
    });

    return { success: true, data: await this.webhookService.createWebhook(createWebhookDto, user) };
  }

  @Patch(':webhookId')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Update webhook',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateWebhookResDto,
    description: 'Update webhook',
  })
  async updateWebhook(
    @Param('webhookId') webhookId: string,
    @Body() updateWebhookDto: UpdateWebhookDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateWebhookResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateWebhook',
        method: 'PATCH',
        url: `/webhooks/${webhookId}`,
        message: 'Update webhook',
        userId: user.id,
        body: updateWebhookDto,
        params: {
          webhookId,
        },
      }),
    });

    return { success: true, data: await this.webhookService.updateWebhook(webhookId, updateWebhookDto) };
  }

  @Get(':webhookId')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Get webhook',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetWebhookResDto,
  })
  async getWebhook(@Param('webhookId') webhookId: string, @AuthUser() user: UserDocument): Promise<GetWebhookResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getWebhook',
        method: 'GET',
        url: `/webhooks/${webhookId}`,
        message: 'Get webhook',
        userId: user._id,
        params: {
          webhookId,
        },
      }),
    });

    return { success: true, data: await this.webhookService.getWebhook(webhookId) };
  }

  @Delete(':webhookId')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Delete webhook',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async deleteWebhook(@Param('webhookId') webhookId: string, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'deleteWebhook',
        method: 'Delete',
        url: `/webhooks/${webhookId}`,
        message: 'Delete webhook',
        userId: user._id,
        params: {
          webhookId,
        },
      }),
    });

    await this.webhookRepository.softDelete({ _id: webhookId });

    return { success: true };
  }

  @Post('test')
  @ApiOperation({
    summary: 'Test webhooks',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  testWebhooks(@Body() data: any): Promise<ResDto> {
    console.log('\u001B[36m 🚀 INFO: 🔥 testWebhooks 🔥 data 👇\n \u001B[0m', data);

    return { success: true, data };
  }
}
