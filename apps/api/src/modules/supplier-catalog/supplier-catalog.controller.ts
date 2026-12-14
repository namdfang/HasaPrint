import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  ApplySupplierCategoriesDto,
  ApplySupplierCategoriesResDto,
  EmptySupplierBodyDto,
  GetSupplierFactoriesResDto,
  GetSupplierGroupResDto,
  GetSupplierGroupsDto,
  GetSupplierGroupsResDto,
  MergeSupplierGroupsDto,
  PushManySupplierGroupsDto,
  PushSupplierGroupDto,
  PushSupplierGroupResDto,
  RoleType,
  SplitSupplierGroupDto,
  SupplierGroupResDto,
  SupplierPushStatusResDto,
  SupplierSyncStatusResDto,
  UpdateSupplierGroupDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { SupplierCatalogService } from './supplier-catalog.service';

@Controller('supplier-catalog')
@ApiTags('supplier-catalog')
export class SupplierCatalogController {
  constructor(
    private readonly supplierCatalogService: SupplierCatalogService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  private log(action: string, method: string, url: string, user: UserDocument, extra?: Record<string, unknown>) {
    this.logger.info({ message: JSON.stringify({ action, method, url, userId: user._id, ...extra }) });
  }

  @Get('sync')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get supplier sync status' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SupplierSyncStatusResDto })
  async getSyncStatus(@AuthUser() user: UserDocument): Promise<SupplierSyncStatusResDto> {
    this.log('getSupplierSyncStatus', 'GET', '/supplier-catalog/sync', user);

    return { success: true, data: await this.supplierCatalogService.getSyncStatus() };
  }

  @Post('sync')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Start syncing supplier listings (runs in background)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SupplierSyncStatusResDto })
  async startSync(@Body() _body: EmptySupplierBodyDto, @AuthUser() user: UserDocument): Promise<SupplierSyncStatusResDto> {
    this.log('startSupplierSync', 'POST', '/supplier-catalog/sync', user);

    return { success: true, data: await this.supplierCatalogService.startSync() };
  }

  @Get('factories')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get supplier factories (anonymized codes)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetSupplierFactoriesResDto })
  async getFactories(@AuthUser() user: UserDocument): Promise<GetSupplierFactoriesResDto> {
    this.log('getSupplierFactories', 'GET', '/supplier-catalog/factories', user);

    return { success: true, data: await this.supplierCatalogService.getFactories() };
  }

  @Get('groups')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get supplier product groups' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetSupplierGroupsResDto })
  async getGroups(@Query() query: GetSupplierGroupsDto, @AuthUser() user: UserDocument): Promise<GetSupplierGroupsResDto> {
    this.log('getSupplierGroups', 'GET', '/supplier-catalog/groups', user);

    return { success: true, ...(await this.supplierCatalogService.getGroups(query)) };
  }

  @Post('groups/merge')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Merge supplier groups into one product' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SupplierGroupResDto })
  async mergeGroups(@Body() dto: MergeSupplierGroupsDto, @AuthUser() user: UserDocument): Promise<SupplierGroupResDto> {
    this.log('mergeSupplierGroups', 'POST', '/supplier-catalog/groups/merge', user, { groupIds: dto.groupIds });

    return { success: true, data: await this.supplierCatalogService.mergeGroups(dto) };
  }

  @Get('push-status')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get bulk push status' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SupplierPushStatusResDto })
  async getPushStatus(@AuthUser() user: UserDocument): Promise<SupplierPushStatusResDto> {
    this.log('getSupplierPushStatus', 'GET', '/supplier-catalog/push-status', user);

    return { success: true, data: await this.supplierCatalogService.getPushStatus() };
  }

  @Post('groups/push-many')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Push many supplier groups to the catalog in the background' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SupplierPushStatusResDto })
  async pushManyGroups(
    @Body() dto: PushManySupplierGroupsDto,
    @AuthUser() user: UserDocument,
  ): Promise<SupplierPushStatusResDto> {
    this.log('pushManySupplierGroups', 'POST', '/supplier-catalog/groups/push-many', user, {
      count: dto.groupIds.length,
      providerId: dto.providerId,
    });

    return { success: true, data: await this.supplierCatalogService.startPushMany(dto, user) };
  }

  @Post('groups/apply-categories')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Apply suggested categories to supplier groups, creating missing categories' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ApplySupplierCategoriesResDto })
  async applyCategories(
    @Body() dto: ApplySupplierCategoriesDto,
    @AuthUser() user: UserDocument,
  ): Promise<ApplySupplierCategoriesResDto> {
    this.log('applySupplierCategories', 'POST', '/supplier-catalog/groups/apply-categories', user, {
      groupIds: dto.groupIds,
      overwrite: dto.overwrite,
    });

    return { success: true, data: await this.supplierCatalogService.applyCategories(dto) };
  }

  @Get('groups/:id')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get supplier group detail with catalog preview' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetSupplierGroupResDto })
  async getGroup(@Param('id') id: string, @AuthUser() user: UserDocument): Promise<GetSupplierGroupResDto> {
    this.log('getSupplierGroup', 'GET', `/supplier-catalog/groups/${id}`, user);

    return { success: true, data: await this.supplierCatalogService.getGroup(id) };
  }

  @Patch('groups/:id')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Update supplier group (title, category, provider, status)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SupplierGroupResDto })
  async updateGroup(
    @Param('id') id: string,
    @Body() dto: UpdateSupplierGroupDto,
    @AuthUser() user: UserDocument,
  ): Promise<SupplierGroupResDto> {
    this.log('updateSupplierGroup', 'PATCH', `/supplier-catalog/groups/${id}`, user);

    return { success: true, data: await this.supplierCatalogService.updateGroup(id, dto) };
  }

  @Post('groups/:id/split')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Move listings out of a group into a new group' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SupplierGroupResDto })
  async splitGroup(
    @Param('id') id: string,
    @Body() dto: SplitSupplierGroupDto,
    @AuthUser() user: UserDocument,
  ): Promise<SupplierGroupResDto> {
    this.log('splitSupplierGroup', 'POST', `/supplier-catalog/groups/${id}/split`, user);

    return { success: true, data: await this.supplierCatalogService.splitGroup(id, dto) };
  }

  @Post('groups/:id/refresh-prices')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Fetch per-option prices of a group from the source' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetSupplierGroupResDto })
  async refreshPrices(
    @Param('id') id: string,
    @Body() _body: EmptySupplierBodyDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetSupplierGroupResDto> {
    this.log('refreshSupplierGroupPrices', 'POST', `/supplier-catalog/groups/${id}/refresh-prices`, user);

    return { success: true, data: await this.supplierCatalogService.refreshGroupPrices(id) };
  }

  @Post('groups/:id/push')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Create or update the catalog product of a supplier group' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: PushSupplierGroupResDto })
  async pushGroup(
    @Param('id') id: string,
    @Body() dto: PushSupplierGroupDto,
    @AuthUser() user: UserDocument,
  ): Promise<PushSupplierGroupResDto> {
    this.log('pushSupplierGroup', 'POST', `/supplier-catalog/groups/${id}/push`, user, { ...dto });

    return { success: true, data: await this.supplierCatalogService.pushGroup(id, dto, user) };
  }
}
