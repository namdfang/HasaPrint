import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  canUseApi,
  CreateApiKeyDto,
  CreateApiKeyResDto,
  ListAllApiKeysQueryDto,
  ListAllApiKeysResDto,
  ListApiKeysResDto,
  RevokeApiKeyResDto,
  RoleType,
  UpdateApiKeyDto,
  UpdateApiKeyResDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { ApiKeyService } from './api-key.service';

@Controller('api-keys')
@ApiTags('api-keys')
export class ApiKeyController {
  constructor(
    private readonly apiKeyService: ApiKeyService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Post()
  @Auth([])
  @ApiOperation({ summary: 'Create new API key. Returns plaintext secret ONCE.' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CreateApiKeyResDto })
  async create(@Body() dto: CreateApiKeyDto, @AuthUser() user: UserDocument): Promise<CreateApiKeyResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createApiKey',
        method: 'POST',
        url: '/api-keys',
        userId: user._id,
        env: dto.env,
        scopes: dto.scopes,
      }),
    });

    if (!canUseApi(user)) {
      throw new ForbiddenException('API access is not enabled for this account');
    }

    const { key, secretKey } = await this.apiKeyService.createKey(user._id, dto);

    return {
      success: true,
      data: {
        ...key,
        publicKey: key.publicKey,
        secretKey,
      },
    };
  }

  @Get()
  @Auth([])
  @ApiOperation({ summary: 'List API keys of current user' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ListApiKeysResDto })
  async list(@AuthUser() user: UserDocument): Promise<ListApiKeysResDto> {
    return {
      success: true,
      data: await this.apiKeyService.listKeysByUser(user._id),
    };
  }

  @Patch(':keyId')
  @Auth([])
  @ApiOperation({ summary: 'Update API key (name and/or scopes)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: UpdateApiKeyResDto })
  async update(
    @Param('keyId') keyId: string,
    @Body() dto: UpdateApiKeyDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateApiKeyResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateApiKey',
        method: 'PATCH',
        url: `/api-keys/${keyId}`,
        userId: user._id,
        fields: Object.keys(dto),
      }),
    });

    return {
      success: true,
      data: await this.apiKeyService.updateKey(user._id, keyId, dto),
    };
  }

  // ============ ADMIN ENDPOINTS ============

  @Get('admin/all')
  @Auth([RoleType.Admin, RoleType.Manager])
  @ApiOperation({ summary: 'Admin: list all API keys across users (with creator info)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ListAllApiKeysResDto })
  async listAll(
    @Query() query: ListAllApiKeysQueryDto,
    @AuthUser() user: UserDocument,
  ): Promise<ListAllApiKeysResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'adminListApiKeys',
        method: 'GET',
        url: '/api-keys/admin/all',
        userId: user._id,
      }),
    });

    return {
      success: true,
      data: await this.apiKeyService.listAllKeys(query),
    };
  }

  @Delete('admin/:keyId')
  @Auth([RoleType.Admin, RoleType.Manager])
  @ApiOperation({ summary: 'Admin: revoke any API key (bypass ownership check)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: RevokeApiKeyResDto })
  async adminRevoke(
    @Param('keyId') keyId: string,
    @AuthUser() user: UserDocument,
  ): Promise<RevokeApiKeyResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'adminRevokeApiKey',
        method: 'DELETE',
        url: `/api-keys/admin/${keyId}`,
        actorUserId: user._id,
        targetKeyId: keyId,
      }),
    });

    const revoked = await this.apiKeyService.adminRevokeKey(keyId);

    return {
      success: true,
      data: { _id: revoked._id as string, status: revoked.status },
    };
  }

  @Delete(':keyId')
  @Auth([])
  @ApiOperation({ summary: 'Revoke API key' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: RevokeApiKeyResDto })
  async revoke(@Param('keyId') keyId: string, @AuthUser() user: UserDocument): Promise<RevokeApiKeyResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'revokeApiKey',
        method: 'DELETE',
        url: `/api-keys/${keyId}`,
        userId: user._id,
      }),
    });

    const revoked = await this.apiKeyService.revokeKey(user._id, keyId);

    return {
      success: true,
      data: { _id: revoked._id as string, status: revoked.status },
    };
  }
}
