import { Controller, Get, HttpCode, HttpStatus, UseFilters, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PartnerAuthPingResDto } from 'shared';

import { ApiUser, type ApiUserContext } from '../decorators/api-user.decorator';
import { PartnerApiExceptionFilter } from '../filters/partner-api-exception.filter';
import { ApiPermissionGuard } from '../guards/api-permission.guard';
import { ApiRateLimitGuard } from '../guards/api-rate-limit.guard';
import { HmacAuthGuard } from '../guards/hmac-auth.guard';
import { ApiAuditLogInterceptor } from '../interceptors/api-audit-log.interceptor';
import { PartnerApiService } from '../services/partner-api.service';

@Controller('partner/auth')
@UseGuards(HmacAuthGuard, ApiRateLimitGuard, ApiPermissionGuard)
@UseInterceptors(ApiAuditLogInterceptor)
@UseFilters(PartnerApiExceptionFilter)
@ApiTags('partner-api')
export class PartnerAuthController {
  constructor(private readonly partnerApiService: PartnerApiService) {}

  @Get('ping')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify API key and return basic info (no balance)' })
  @ApiOkResponse({ type: PartnerAuthPingResDto })
  async ping(@ApiUser() user: ApiUserContext) {
    return this.partnerApiService.ping(user);
  }
}
