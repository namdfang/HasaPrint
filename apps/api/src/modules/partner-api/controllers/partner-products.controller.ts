import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
  ListPartnerVariantsQueryDto,
  ListPartnerVariantsResDto,
  LookupPartnerVariantsDto,
  LookupPartnerVariantsResDto,
  PartnerVariantResDto,
} from 'shared';

import { ApiUser, type ApiUserContext } from '../decorators/api-user.decorator';
import { RequireScope } from '../decorators/require-scope.decorator';
import { PartnerApiExceptionFilter } from '../filters/partner-api-exception.filter';
import { ApiPermissionGuard } from '../guards/api-permission.guard';
import { ApiRateLimitGuard } from '../guards/api-rate-limit.guard';
import { HmacAuthGuard } from '../guards/hmac-auth.guard';
import { ApiAuditLogInterceptor } from '../interceptors/api-audit-log.interceptor';
import { PartnerApiService } from '../services/partner-api.service';

@Controller('partner')
@UseGuards(HmacAuthGuard, ApiRateLimitGuard, ApiPermissionGuard)
@UseInterceptors(ApiAuditLogInterceptor)
@UseFilters(PartnerApiExceptionFilter)
@ApiTags('partner-api')
export class PartnerProductsController {
  constructor(private readonly partnerApiService: PartnerApiService) {}

  @Get('product-variants')
  @RequireScope(ApiScope.ProductsRead)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List product variants' })
  @ApiOkResponse({ type: ListPartnerVariantsResDto })
  async listVariants(@Query() query: ListPartnerVariantsQueryDto, @ApiUser() user: ApiUserContext) {
    return this.partnerApiService.listVariants(query, user);
  }

  @Post('product-variants/lookup')
  @RequireScope(ApiScope.ProductsRead)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Bulk lookup: validate nhiều variantCodes trong 1 call. Trả về found + notFound. Dùng để preview trước khi tạo order.',
  })
  @ApiOkResponse({ type: LookupPartnerVariantsResDto })
  async lookup(@Body() dto: LookupPartnerVariantsDto, @ApiUser() user: ApiUserContext) {
    return this.partnerApiService.lookupVariants(dto.variantCodes, user);
  }

  @Get('product-variants/:variantCode')
  @RequireScope(ApiScope.ProductsRead)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get product variant by code' })
  @ApiOkResponse({ type: PartnerVariantResDto })
  async getVariant(@Param('variantCode') variantCode: string, @ApiUser() user: ApiUserContext) {
    return this.partnerApiService.getVariant(variantCode, user);
  }
}
