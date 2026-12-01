import { AuthUser } from 'core';
import { Body, Controller, ForbiddenException, Get, HttpCode, HttpStatus, Patch, UsePipes } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from '@anatine/zod-nestjs';
import { RoleType } from 'shared';

import { Auth } from '@/decorators';
import { UserDocument } from '../user/user.entity';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import {
  GUEST_PRICE_GROUP_KEY,
  GUEST_VISIBLE_PRODUCTS_KEY,
  PAID_NOTIFY_PRODUCT_IDS_KEY,
  SystemConfigService,
} from './system-config.service';

@Controller('system-configs')
@ApiTags('system-configs')
@UsePipes(ZodValidationPipe)
export class SystemConfigController {
  constructor(
    private readonly systemConfigService: SystemConfigService,
    private readonly redisCacheService: RedisCacheService,
  ) {}

  @Get('master-password')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Get master password enabled status' })
  @HttpCode(HttpStatus.OK)
  async getMasterPasswordStatus() {
    const isEnabled = await this.systemConfigService.get<boolean>('enable_master_password', false);
    return { success: true, data: { isEnabled } };
  }

  @Patch('master-password')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Toggle master password enabled status' })
  @HttpCode(HttpStatus.OK)
  async toggleMasterPassword(@Body() body: { isEnabled: boolean }, @AuthUser() user: UserDocument) {
    if (user.email !== 'namdfang@gmail.com') {
      throw new ForbiddenException('Only namdfang@gmail.com can toggle this setting');
    }
    await this.systemConfigService.set('enable_master_password', body.isEnabled, 'Enable/Disable Master Password login bypass');
    return { success: true };
  }

  @Get('guest-catalog')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Get guest visible product ids' })
  @HttpCode(HttpStatus.OK)
  async getGuestCatalog() {
    const productIds = await this.systemConfigService.get<string[]>(GUEST_VISIBLE_PRODUCTS_KEY, []);
    return { success: true, data: { productIds: productIds ?? [] } };
  }

  @Patch('guest-catalog')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Set guest visible product ids (empty = guests see full catalog)' })
  @HttpCode(HttpStatus.OK)
  async updateGuestCatalog(@Body() body: { productIds: string[] }) {
    const productIds = [...new Set((body.productIds ?? []).map(String).filter(Boolean))];

    await this.systemConfigService.set(
      GUEST_VISIBLE_PRODUCTS_KEY,
      productIds,
      'Products visible to guests (not logged in) on catalog; empty = all',
    );

    // Xóa cache danh sách sản phẩm của khách để cấu hình mới hiệu lực ngay
    const guestCacheKeys = await this.redisCacheService.findKeysByPrefix('products:guest');
    await Promise.all(guestCacheKeys.map((key) => this.redisCacheService.deleteKey(key)));

    return { success: true };
  }

  @Get('guest-pricing')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Get price group applied to guests (empty = variant base price)' })
  @HttpCode(HttpStatus.OK)
  async getGuestPricing() {
    const priceGroupId = await this.systemConfigService.get<string>(GUEST_PRICE_GROUP_KEY, '');
    return { success: true, data: { priceGroupId: priceGroupId || '' } };
  }

  @Patch('guest-pricing')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Set price group applied to guests (empty = variant base price)' })
  @HttpCode(HttpStatus.OK)
  async updateGuestPricing(@Body() body: { priceGroupId?: string }) {
    const priceGroupId = String(body.priceGroupId ?? '').trim();

    await this.systemConfigService.set(
      GUEST_PRICE_GROUP_KEY,
      priceGroupId,
      'Price group applied to guests (not logged in) on catalog; empty = base price',
    );

    // Xóa cache giá guest để group mới hiệu lực ngay
    const guestPricingKeys = await this.redisCacheService.findKeysByPrefix('pricing:guest-group:');
    await Promise.all(guestPricingKeys.map((key) => this.redisCacheService.deleteKey(key)));

    return { success: true };
  }

  @Get('paid-notify-products')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get product ids that trigger the paid-order Telegram notification (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  async getPaidNotifyProducts() {
    const productIds = await this.systemConfigService.get<string[]>(PAID_NOTIFY_PRODUCT_IDS_KEY, []);

    return { success: true, data: { productIds } };
  }

  @Patch('paid-notify-products')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({
    summary: 'Set product ids that trigger the paid-order Telegram notification (empty = notify all, SuperAdmin only)',
  })
  @HttpCode(HttpStatus.OK)
  async updatePaidNotifyProducts(@Body() body: { productIds: string[] }) {
    const productIds = [...new Set(body.productIds.map(String).filter(Boolean))];

    await this.systemConfigService.set(
      PAID_NOTIFY_PRODUCT_IDS_KEY,
      productIds,
      'Products that trigger the paid-order Telegram notification; empty = notify for all orders',
    );

    return { success: true, data: { productIds } };
  }
}
