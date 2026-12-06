import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import type {
  CreatePriceGroupDto,
  UpdatePriceGroupDto,
  GetPriceGroupsDto,
  GetPriceGroupItemsDto,
  BulkUpsertPriceGroupItemsDto,
  GetCustomerPricesDto,
  UpsertCustomerPriceDto,
  BulkUpsertCustomerPricesDto,
  BulkDeleteCustomerPricesDto,
  GetModifierPricesDto,
  UpsertModifierPriceDto,
  BulkUpsertModifierPricesDto,
  ResolvePricesDto,
  ResolveModifiersDto,
  ResolvePriceRangesDto,
  AssignUserGroupsDto,
} from 'shared';
import {
  CreatePriceGroupResDto,
  UpdatePriceGroupResDto,
  GetPriceGroupsResDto,
  DeletePriceGroupResDto,
  GetPriceGroupItemsResDto,
  GetCustomerPricesResDto,
  DeleteCustomerPriceResDto,
  BulkDeleteCustomerPricesResDto,
  GetModifierPricesResDto,
  DeleteModifierPriceResDto,
  ResolvePricesResDto,
  ResolvePriceRangesResDto,
  RoleType,
} from 'shared';
import type { Logger } from 'winston';

import { Auth } from '@/decorators';
import { isAdminRole } from '@/utils';
import type { UserDocument } from '../user/user.entity';
import { GUEST_PRICE_GROUP_KEY, SystemConfigService } from '../system-config/system-config.service';
import { PricingService } from './pricing.service';

@Controller('pricing')
@ApiTags('pricing')
export class PricingController {
  constructor(
    private readonly pricingService: PricingService,
    private readonly systemConfigService: SystemConfigService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  private async getGuestGroupIds(): Promise<string[]> {
    const groupId = await this.systemConfigService.get<string>(GUEST_PRICE_GROUP_KEY, '');

    return groupId ? [groupId] : [];
  }

  // ─── Price Groups ───

  @Get('groups')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Get price groups' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetPriceGroupsResDto })
  async getPriceGroups(@Query() dto: GetPriceGroupsDto): Promise<GetPriceGroupsResDto> {
    this.logger.info({
      message: JSON.stringify({ method: 'GET', url: '/pricing/groups', action: 'getPriceGroups', query: dto }),
    });
    return { success: true, ...(await this.pricingService.getPriceGroups(dto)) };
  }

  @Post('groups')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Create price group' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CreatePriceGroupResDto })
  async createPriceGroup(
    @Body() dto: CreatePriceGroupDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreatePriceGroupResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/pricing/groups',
        action: 'createPriceGroup',
        body: dto,
        userId: user._id,
      }),
    });
    const data = await this.pricingService.createPriceGroup(dto);
    return { success: true, data };
  }

  @Patch('groups/:id')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Update price group' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: UpdatePriceGroupResDto })
  async updatePriceGroup(
    @Param('id') id: string,
    @Body() dto: UpdatePriceGroupDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdatePriceGroupResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'PATCH',
        url: `/pricing/groups/${id}`,
        action: 'updatePriceGroup',
        body: dto,
        params: { id },
        userId: user._id,
      }),
    });
    const data = await this.pricingService.updatePriceGroup(id, dto);
    return { success: true, data };
  }

  @Delete('groups/:id')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Delete price group' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: DeletePriceGroupResDto })
  async deletePriceGroup(
    @Param('id') id: string,
    @AuthUser() user: UserDocument,
  ): Promise<DeletePriceGroupResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'DELETE',
        url: `/pricing/groups/${id}`,
        action: 'deletePriceGroup',
        params: { id },
        userId: user._id,
      }),
    });
    await this.pricingService.deletePriceGroup(id);
    return { success: true, data: null };
  }

  // ─── Price Group Items ───

  @Get('groups/:groupId/items')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Get price group items' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetPriceGroupItemsResDto })
  async getPriceGroupItems(
    @Param('groupId') groupId: string,
    @Query() dto: GetPriceGroupItemsDto,
  ): Promise<GetPriceGroupItemsResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'GET',
        url: `/pricing/groups/${groupId}/items`,
        action: 'getPriceGroupItems',
        params: { groupId },
        query: dto,
      }),
    });
    return { success: true, ...(await this.pricingService.getPriceGroupItems(groupId, dto)) };
  }

  @Post('groups/:groupId/items')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Bulk upsert price group items' })
  @HttpCode(HttpStatus.OK)
  async bulkUpsertPriceGroupItems(
    @Param('groupId') groupId: string,
    @Body() dto: BulkUpsertPriceGroupItemsDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: `/pricing/groups/${groupId}/items`,
        action: 'bulkUpsertPriceGroupItems',
        params: { groupId },
        userId: user._id,
      }),
    });
    const result = await this.pricingService.bulkUpsertPriceGroupItems(groupId, dto);
    return { success: true, ...result };
  }

  @Delete('groups/:groupId/items/:itemId')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Delete price group item' })
  @HttpCode(HttpStatus.OK)
  async deletePriceGroupItem(
    @Param('groupId') groupId: string,
    @Param('itemId') itemId: string,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        method: 'DELETE',
        url: `/pricing/groups/${groupId}/items/${itemId}`,
        action: 'deletePriceGroupItem',
        params: { groupId, itemId },
        userId: user._id,
      }),
    });
    await this.pricingService.deletePriceGroupItem(groupId, itemId);
    return { success: true, data: null };
  }

  // ─── Customer Price Overrides ───

  @Get('customer-prices')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Get customer price overrides' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetCustomerPricesResDto })
  async getCustomerPrices(@Query() dto: GetCustomerPricesDto): Promise<GetCustomerPricesResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'GET',
        url: '/pricing/customer-prices',
        action: 'getCustomerPrices',
        query: dto,
      }),
    });
    return { success: true, ...(await this.pricingService.getCustomerPrices(dto)) };
  }

  @Post('customer-prices')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Upsert customer price override' })
  @HttpCode(HttpStatus.OK)
  async upsertCustomerPrice(
    @Body() dto: UpsertCustomerPriceDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/pricing/customer-prices',
        action: 'upsertCustomerPrice',
        body: dto,
        userId: user._id,
      }),
    });
    const data = await this.pricingService.upsertCustomerPrice(dto);
    return { success: true, data };
  }

  @Post('customer-prices/bulk')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Bulk upsert customer price overrides' })
  @HttpCode(HttpStatus.OK)
  async bulkUpsertCustomerPrices(
    @Body() dto: BulkUpsertCustomerPricesDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/pricing/customer-prices/bulk',
        action: 'bulkUpsertCustomerPrices',
        userId: user._id,
      }),
    });
    const result = await this.pricingService.bulkUpsertCustomerPrices(dto);
    return { success: true, ...result };
  }

  @Delete('customer-prices/:id')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Delete customer price override' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: DeleteCustomerPriceResDto })
  async deleteCustomerPrice(
    @Param('id') id: string,
    @AuthUser() user: UserDocument,
  ): Promise<DeleteCustomerPriceResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'DELETE',
        url: `/pricing/customer-prices/${id}`,
        action: 'deleteCustomerPrice',
        params: { id },
        userId: user._id,
      }),
    });
    await this.pricingService.deleteCustomerPrice(id);
    return { success: true, data: null };
  }

  @Post('customer-prices/bulk-delete')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Bulk delete customer price overrides' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: BulkDeleteCustomerPricesResDto })
  async bulkDeleteCustomerPrices(
    @Body() dto: BulkDeleteCustomerPricesDto,
    @AuthUser() user: UserDocument,
  ): Promise<BulkDeleteCustomerPricesResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/pricing/customer-prices/bulk-delete',
        action: 'bulkDeleteCustomerPrices',
        count: dto.ids.length,
        userId: user._id,
      }),
    });
    const result = await this.pricingService.bulkDeleteCustomerPrices(dto);
    return { success: true, data: result };
  }

  // ─── Modifier Price Overrides ───

  @Get('modifier-prices')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Get modifier price overrides' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetModifierPricesResDto })
  async getModifierPrices(@Query() dto: GetModifierPricesDto): Promise<GetModifierPricesResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'GET',
        url: '/pricing/modifier-prices',
        action: 'getModifierPrices',
        query: dto,
      }),
    });
    return { success: true, ...(await this.pricingService.getModifierPrices(dto)) };
  }

  @Post('modifier-prices')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Upsert modifier price override' })
  @HttpCode(HttpStatus.OK)
  async upsertModifierPrice(
    @Body() dto: UpsertModifierPriceDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/pricing/modifier-prices',
        action: 'upsertModifierPrice',
        body: dto,
        userId: user._id,
      }),
    });
    const data = await this.pricingService.upsertModifierPrice(dto);
    return { success: true, data };
  }

  @Post('modifier-prices/bulk')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Bulk upsert modifier price overrides' })
  @HttpCode(HttpStatus.OK)
  async bulkUpsertModifierPrices(
    @Body() dto: BulkUpsertModifierPricesDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/pricing/modifier-prices/bulk',
        action: 'bulkUpsertModifierPrices',
        count: dto.items.length,
        userId: user._id,
      }),
    });
    const result = await this.pricingService.bulkUpsertModifierPrices(dto);
    return { success: true, ...result };
  }

  @Delete('modifier-prices/:id')
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Delete modifier price override' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: DeleteModifierPriceResDto })
  async deleteModifierPrice(
    @Param('id') id: string,
    @AuthUser() user: UserDocument,
  ): Promise<DeleteModifierPriceResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'DELETE',
        url: `/pricing/modifier-prices/${id}`,
        action: 'deleteModifierPrice',
        params: { id },
        userId: user._id,
      }),
    });
    await this.pricingService.deleteModifierPrice(id);
    return { success: true, data: null };
  }

  // ─── User-Group Assignment ───

  @Get('users/:userId/groups')
  @Auth([RoleType.Admin, RoleType.Manager])
  @ApiOperation({ summary: 'Get user price groups' })
  @HttpCode(HttpStatus.OK)
  async getUserGroups(
    @Param('userId') userId: string,
  ) {
    this.logger.info({
      message: JSON.stringify({
        method: 'GET',
        url: `/pricing/users/${userId}/groups`,
        action: 'getUserGroups',
        params: { userId },
      }),
    });
    const data = await this.pricingService.getUserGroups(userId);
    return { success: true, data };
  }

  @Post('users/:userId/groups')
  @Auth([RoleType.Admin, RoleType.Manager])
  @ApiOperation({ summary: 'Assign price groups to user' })
  @HttpCode(HttpStatus.OK)
  async assignUserToGroups(
    @Param('userId') userId: string,
    @Body() dto: AssignUserGroupsDto,
    @AuthUser() user: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: `/pricing/users/${userId}/groups`,
        action: 'assignUserToGroups',
        params: { userId },
        body: dto,
        actorId: user._id,
      }),
    });
    await this.pricingService.assignUserToGroups(userId, dto.groupIds);
    return { success: true };
  }

  // ─── Price Resolution ───

  @Post('resolve')
  @Auth([], [], { public: true })
  @ApiOperation({ summary: 'Resolve prices for variants (current user or target user for Admin/Manager)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ResolvePricesResDto })
  async resolvePrices(
    @Body() dto: ResolvePricesDto,
    @AuthUser() user?: UserDocument,
  ): Promise<ResolvePricesResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/pricing/resolve',
        action: 'resolvePrices',
        userId: user?._id,
        targetUserId: dto.userId,
      }),
    });

    if (!user) {
      // Khách chưa đăng nhập: giá theo price group cấu hình cho guest (Settings → Guest Pricing), không set = giá base
      const data = await this.pricingService.resolvePrices('', dto.variantIds, await this.getGuestGroupIds());
      return { success: true, data };
    }

    const canResolveForOthers = isAdminRole(user) || user.role?.name === RoleType.Manager;
    const targetUserId = canResolveForOthers && dto.userId ? dto.userId : user._id.toString();
    const data = await this.pricingService.resolvePrices(targetUserId, dto.variantIds);
    return { success: true, data };
  }

  @Post('resolve-modifiers')
  @Auth([], [], { public: true })
  @ApiOperation({ summary: 'Resolve modifier overrides for products (current user or target user for Admin/Manager)' })
  @HttpCode(HttpStatus.OK)
  async resolveModifiers(
    @Body() dto: ResolveModifiersDto,
    @AuthUser() user?: UserDocument,
  ) {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/pricing/resolve-modifiers',
        action: 'resolveModifiers',
        userId: user?._id,
        targetUserId: dto.userId,
      }),
    });

    if (!user) {
      // Khách chưa đăng nhập: giá theo price group cấu hình cho guest (Settings → Guest Pricing), không set = giá base
      const data = await this.pricingService.resolveModifiers('', dto.productIds, await this.getGuestGroupIds());
      return { success: true, data };
    }

    const canResolveForOthers = isAdminRole(user) || user.role?.name === RoleType.Manager;
    const targetUserId = canResolveForOthers && dto.userId ? dto.userId : user._id.toString();
    const data = await this.pricingService.resolveModifiers(targetUserId, dto.productIds);
    return { success: true, data };
  }

  @Post('resolve-ranges')
  @Auth([], [], { public: true })
  @ApiOperation({ summary: 'Resolve price ranges (min–max) per product for catalog list' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ResolvePriceRangesResDto })
  async resolvePriceRanges(
    @Body() dto: ResolvePriceRangesDto,
    @AuthUser() user?: UserDocument,
  ): Promise<ResolvePriceRangesResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/pricing/resolve-ranges',
        action: 'resolvePriceRanges',
        userId: user?._id,
        targetUserId: dto.userId,
      }),
    });

    if (!user) {
      // Khách chưa đăng nhập: giá theo price group cấu hình cho guest (Settings → Guest Pricing), không set = giá base
      const data = await this.pricingService.resolvePriceRanges('', dto.productIds, await this.getGuestGroupIds());
      return { success: true, data };
    }

    const canResolveForOthers = isAdminRole(user) || user.role?.name === RoleType.Manager;
    const targetUserId = canResolveForOthers && dto.userId ? dto.userId : user._id.toString();
    const data = await this.pricingService.resolvePriceRanges(targetUserId, dto.productIds);
    return { success: true, data };
  }
}
