import { ProductVariantLogRepository } from './product-variant-log.repository';
import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { GetProductVariantsByCodesResDto, PageQueryDto, ProductVariantLogsResDto, UpdateProductVariantDto } from 'shared';
import { GetProductVariantsByCodesDto, GetProductVariantsResDto, ProductVariantResDto } from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { ProductVariantService } from './product-variant.service';
import { UserDocument } from '../user/user.entity';
import { AuthUser } from 'core';
import { isSuperAdmin } from '../../utils/admin-scope';

@Controller('product-variants')
@ApiTags('product-variants')
export class ProductVariantController {
  constructor(
    @Inject('winston') private readonly logger: Logger,
    private readonly productVariantService: ProductVariantService,
  ) {}

  @Get('/')
  @Auth()
  @ApiOperation({
    summary: 'Get product variants',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProductVariantsResDto,
  })
  async getProductVariants(): Promise<GetProductVariantsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProductVariants',
        method: 'GET',
        url: '/product-variants/all',
        message: 'Get product variants',
      }),
    });

    return { success: true, ...(await this.productVariantService.getProductVariants()) };
  }

  @Post('bulk')
  @Auth()
  @ApiOperation({
    summary: 'Validate product variants by code',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProductVariantsResDto,
  })
  async getProductVariantsByCodes(
    @Body() getProductVariantsByCodesDto: GetProductVariantsByCodesDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetProductVariantsByCodesResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProductVariantsByCodes',
        method: 'POST',
        url: '/product-variants/bulk',
        message: 'Validate product variants by code',
        body: getProductVariantsByCodesDto,
        userId: user._id,
      }),
    });

    const { targetUserId } = getProductVariantsByCodesDto;

    if (targetUserId && !isSuperAdmin(user)) {
      throw new BadRequestException('Only SuperAdmin can preview pricing on behalf of another user');
    }

    return {
      success: true,
      ...(await this.productVariantService.getProductVariantsByCodes(
        getProductVariantsByCodesDto,
        targetUserId || user._id.toString(),
      )),
    };
  }

  @Get(':variantId')
  @Auth()
  @ApiOperation({
    summary: 'Get product variant',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ProductVariantResDto,
  })
  async getProductVariant(@Param('variantId') variantId: string): Promise<ProductVariantResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProductVariant',
        method: 'GET',
        url: `/product-variants/${variantId}`,
        message: 'Get product variant',
        params: {
          variantId,
        },
      }),
    });

    return { success: true, data: await this.productVariantService.getProductVariant(variantId) };
  }

  @Patch(':variantId')
  @Auth()
  @ApiOperation({
    summary: 'Update product variant',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ProductVariantResDto,
  })
  async updateProductVariant(
    @Param('variantId') variantId: string,
    @Body() updateProductVariantDto: UpdateProductVariantDto,
    @AuthUser() user: UserDocument,
  ): Promise<ProductVariantResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateProductVariant',
        method: 'PATCH',
        url: `/product-variants/${variantId}`,
        message: 'Update product variant',
        params: {
          variantId,
        },
        body: updateProductVariantDto,
      }),
    });

    return {
      success: true,
      data: await this.productVariantService.updateProductVariant(variantId, updateProductVariantDto, user),
    };
  }

  @Get('logs/:variantId')
  @Auth()
  @ApiOperation({
    summary: 'Get product variant logs',
  })
  async getProductVariantLogs(@Param('variantId') variantId: string, @Query() pageQueryDto: PageQueryDto): Promise<ProductVariantLogsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProductVariantLogs',
        method: 'GET',
        url: `/product-variants/logs/${variantId}`,
        message: 'Get product variant logs',
        params: {
          variantId,
        },
      }),
    });

    return await this.productVariantService.getProductVariantLogs(pageQueryDto, variantId);
  }
}