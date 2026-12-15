import { ZodValidationPipe } from '@anatine/zod-nestjs';
import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Patch, Post, UsePipes } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  GetMyToolsResDto,
  GetPeToHsMapResDto,
  GetOrbitAccountResDto,
  GetStudioMetaResDto,
  GetToolVisibilityResDto,
  RoleType,
  StudioAiDto,
  StudioAiResDto,
  StudioPushDto,
  StudioPushResDto,
  StudioRenderDto,
  StudioRenderResDto,
  ToolCotikToHsDto,
  ToolCotikToHsResDto,
  ToolHapixImportImagesDto,
  ToolHapixImportImagesResDto,
  ToolHapixProductDto,
  ToolHapixProductResDto,
  ToolPeToHsDto,
  ToolPeToHsResDto,
  ToolPriceCheckDto,
  ToolPriceCheckResDto,
  ToolPvToHsDto,
  ToolPvToHsResDto,
  ToolNexusImportImagesDto,
  ToolNexusImportImagesResDto,
  ToolNexusProductDto,
  ToolNexusProductResDto,
  UpdatePeToHsMapDto,
  UpdateOrbitAccountDto,
  UpdateToolVisibilityDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { CatalogStudioService } from './catalog-studio.service';
import { ToolService } from './tool.service';

@Controller('tools')
@ApiTags('tools')
@UsePipes(ZodValidationPipe)
export class ToolController {
  constructor(
    private readonly toolService: ToolService,
    private readonly catalogStudioService: CatalogStudioService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get('my')
  @Auth([])
  @ApiOperation({ summary: 'Get tools visible to current user' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetMyToolsResDto })
  async getMyTools(@AuthUser() user: UserDocument): Promise<GetMyToolsResDto> {
    this.logger.info({ message: JSON.stringify({ method: 'GET', url: '/tools/my', userId: user._id }) });

    return { success: true, data: { tools: await this.toolService.getMyTools(user) } };
  }

  @Get('visibility')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get tool visibility config (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetToolVisibilityResDto })
  async getVisibility(@AuthUser() user: UserDocument): Promise<GetToolVisibilityResDto> {
    this.logger.info({ message: JSON.stringify({ method: 'GET', url: '/tools/visibility', userId: user._id }) });

    return { success: true, data: { visibility: await this.toolService.getVisibility() } };
  }

  @Patch('visibility')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Update tool visibility config (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetToolVisibilityResDto })
  async updateVisibility(
    @Body() dto: UpdateToolVisibilityDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetToolVisibilityResDto> {
    this.logger.info({ message: JSON.stringify({ method: 'PATCH', url: '/tools/visibility', userId: user._id }) });

    return { success: true, data: { visibility: await this.toolService.setVisibility(dto.visibility) } };
  }

  @Get('pe-hs-map')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get PE -> HS product map (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetPeToHsMapResDto })
  async getPeToHsMap(@AuthUser() user: UserDocument): Promise<GetPeToHsMapResDto> {
    this.logger.info({ message: JSON.stringify({ method: 'GET', url: '/tools/pe-hs-map', userId: user._id }) });

    return { success: true, data: { items: await this.toolService.getPeToHsMap() } };
  }

  @Patch('pe-hs-map')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Update PE -> HS product map (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetPeToHsMapResDto })
  async updatePeToHsMap(@Body() dto: UpdatePeToHsMapDto, @AuthUser() user: UserDocument): Promise<GetPeToHsMapResDto> {
    this.logger.info({ message: JSON.stringify({ method: 'PATCH', url: '/tools/pe-hs-map', userId: user._id }) });

    return { success: true, data: { items: await this.toolService.setPeToHsMap(dto.items) } };
  }

  @Get('orbit-account')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Get orbit accounts + active account for design push (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetOrbitAccountResDto })
  async getOrbitAccount(@AuthUser() user: UserDocument): Promise<GetOrbitAccountResDto> {
    this.logger.info({ message: JSON.stringify({ method: 'GET', url: '/tools/orbit-account', userId: user._id }) });

    return { success: true, data: await this.toolService.getOrbitAccount() };
  }

  @Patch('orbit-account')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Switch active orbit account for design push (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetOrbitAccountResDto })
  async updateOrbitAccount(
    @Body() dto: UpdateOrbitAccountDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetOrbitAccountResDto> {
    this.logger.info({
      message: JSON.stringify({ method: 'PATCH', url: '/tools/orbit-account', userId: user._id, active: dto.active }),
    });

    return { success: true, data: await this.toolService.setOrbitAccount(dto.active) };
  }

  @Post('pe-to-hs')
  @Auth([])
  @ApiOperation({ summary: 'Decode PrintEra variant ids and resolve HasaPrint SKUs (PE -> HS tool)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ToolPeToHsResDto })
  async peToHs(@Body() dto: ToolPeToHsDto, @AuthUser() user: UserDocument): Promise<ToolPeToHsResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/tools/pe-to-hs',
        userId: user._id,
        count: dto.variantIds.length,
      }),
    });

    return { success: true, data: await this.toolService.peToHs(user, dto) };
  }

  @Post('cotik-to-hs')
  @Auth([])
  @ApiOperation({ summary: 'Resolve HasaPrint SKUs from Cotik type/color/size (Cotik -> HS tool)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ToolCotikToHsResDto })
  async cotikToHs(@Body() dto: ToolCotikToHsDto, @AuthUser() user: UserDocument): Promise<ToolCotikToHsResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/tools/cotik-to-hs',
        userId: user._id,
        count: dto.items.length,
      }),
    });

    return { success: true, data: await this.toolService.cotikToHs(user, dto) };
  }

  @Post('pv-to-hs')
  @Auth([])
  @ApiOperation({ summary: 'Resolve HasaPrint SKUs from providerSku / Factory SKU (PV -> HS tool)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ToolPvToHsResDto })
  async pvToHs(@Body() dto: ToolPvToHsDto, @AuthUser() user: UserDocument): Promise<ToolPvToHsResDto> {
    this.logger.info({
      message: JSON.stringify({ method: 'POST', url: '/tools/pv-to-hs', userId: user._id, count: dto.items.length }),
    });

    return { success: true, data: await this.toolService.pvToHs(user, dto) };
  }

  @Post('hapix-product')
  @Auth([])
  @ApiOperation({ summary: 'Fetch hapixprint.com product data by url/route name (Hapix Clone tool)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ToolHapixProductResDto })
  async hapixProduct(
    @Body() dto: ToolHapixProductDto,
    @AuthUser() user: UserDocument,
  ): Promise<ToolHapixProductResDto> {
    this.logger.info({
      message: JSON.stringify({ method: 'POST', url: '/tools/hapix-product', userId: user._id, hapixUrl: dto.url }),
    });

    return { success: true, data: await this.toolService.hapixProduct(user, dto) };
  }

  @Post('hapix-import-images')
  @Auth([])
  @ApiOperation({ summary: 'Download hapix images, normalize and upload as ProductImage (Hapix Clone tool)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ToolHapixImportImagesResDto })
  async hapixImportImages(
    @Body() dto: ToolHapixImportImagesDto,
    @AuthUser() user: UserDocument,
  ): Promise<ToolHapixImportImagesResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/tools/hapix-import-images',
        userId: user._id,
        count: dto.urls.length,
      }),
    });

    return { success: true, data: await this.toolService.hapixImportImages(user, dto) };
  }

  @Post('nexus-product')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Fetch Nexus product data by url/id (Nexus Clone tool, SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ToolNexusProductResDto })
  async nexusProduct(@Body() dto: ToolNexusProductDto, @AuthUser() user: UserDocument): Promise<ToolNexusProductResDto> {
    this.logger.info({
      message: JSON.stringify({ method: 'POST', url: '/tools/nexus-product', userId: user._id, nexusUrl: dto.url }),
    });

    return { success: true, data: await this.toolService.nexusProduct(user, dto) };
  }

  @Post('nexus-import-images')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Download nexus images, normalize and upload as ProductImage (Nexus Clone tool)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ToolNexusImportImagesResDto })
  async nexusImportImages(
    @Body() dto: ToolNexusImportImagesDto,
    @AuthUser() user: UserDocument,
  ): Promise<ToolNexusImportImagesResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/tools/nexus-import-images',
        userId: user._id,
        count: dto.urls.length,
      }),
    });

    return { success: true, data: await this.toolService.nexusImportImages(user, dto) };
  }

  @Post('price-check')
  @Auth([])
  @ApiOperation({ summary: 'Get order totals by external ids (price check tool)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ToolPriceCheckResDto })
  async priceCheck(@Body() dto: ToolPriceCheckDto, @AuthUser() user: UserDocument): Promise<ToolPriceCheckResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/tools/price-check',
        userId: user._id,
        count: dto.externalIds.length,
      }),
    });

    return { success: true, data: await this.toolService.priceCheck(user, dto) };
  }

  @Get('studio/meta')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({
    summary: 'Catalog Studio in Edit Product: icons, rembg models, rembg/Claude availability (SuperAdmin only)',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetStudioMetaResDto })
  async studioMeta(@AuthUser() user: UserDocument): Promise<GetStudioMetaResDto> {
    this.logger.info({ message: JSON.stringify({ method: 'GET', url: '/tools/studio/meta', userId: user._id }) });

    return { success: true, data: await this.catalogStudioService.getMeta() };
  }

  @Post('studio/render')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Render branded + clean product images from a blank product photo (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: StudioRenderResDto })
  async studioRender(@Body() dto: StudioRenderDto, @AuthUser() user: UserDocument): Promise<StudioRenderResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/tools/studio/render',
        userId: user._id,
        settings: dto.settings,
      }),
    });

    return { success: true, data: await this.catalogStudioService.render(dto) };
  }

  @Post('studio/ai')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Ask local Claude Code to adjust render settings by prompt (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: StudioAiResDto })
  async studioAi(@Body() dto: StudioAiDto, @AuthUser() user: UserDocument): Promise<StudioAiResDto> {
    this.logger.info({
      message: JSON.stringify({ method: 'POST', url: '/tools/studio/ai', userId: user._id, prompt: dto.prompt }),
    });

    return { success: true, data: await this.catalogStudioService.ai(dto) };
  }

  @Post('studio/push')
  @Auth([RoleType.SuperAdmin])
  @ApiOperation({ summary: 'Upload rendered studio images to R2 as ProductImage (SuperAdmin only)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: StudioPushResDto })
  async studioPush(@Body() dto: StudioPushDto, @AuthUser() user: UserDocument): Promise<StudioPushResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/tools/studio/push',
        userId: user._id,
        count: dto.images.length,
      }),
    });

    return { success: true, data: await this.catalogStudioService.push(user, dto) };
  }
}
