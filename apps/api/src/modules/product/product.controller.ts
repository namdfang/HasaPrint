import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { FastifyReply } from 'fastify';
import type { UpdateProductResDto } from 'shared';
import {
  CreateProductDto,
  CreateProductResDto,
  DeleteProductResDto,
  FindVariantsByHashDto,
  GetProductCategoryCountsDto,
  GetProductCategoryCountsResDto,
  GetProductResDto,
  GetProductsDto,
  GetProductsResDto,
  GetProductStatisticDto,
  GetProductStatisticResDto,
  PermissionType,
  ResDto,
  SetProductBestsellerDto,
  RoleType,
  UpdateProductDto,
} from 'shared';
import { Readable } from 'stream';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { ProductService } from './product.service';

@Controller('products')
@ApiTags('products')
export class ProductController {
  constructor(
    @Inject('winston') private readonly logger: Logger,
    private readonly productService: ProductService,
  ) {}

  @Get('/')
  // Khách chưa đăng nhập xem được catalog (không thấy hàng hidden, giới hạn theo system-config guest_visible_product_ids)
  @Auth([], [], { public: true })
  @ApiOperation({
    summary: 'Get products',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProductsResDto,
  })
  async getProducts(
    @Query()
    getProductsDto: GetProductsDto,
    @AuthUser() user?: UserDocument,
  ): Promise<GetProductsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProducts',
        method: 'GET',
        url: '/products',
        message: 'Get products',
        query: getProductsDto,
      }),
    });

    return { success: true, ...(await this.productService.getProducts(getProductsDto, user)) };
  }

  @Get('category-counts')
  @Auth([], [], { public: true })
  @ApiOperation({
    summary: 'Count products per category within the current user scope',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProductCategoryCountsResDto,
  })
  async getProductCategoryCounts(
    @Query()
    dto: GetProductCategoryCountsDto,
    @AuthUser() user?: UserDocument,
  ): Promise<GetProductCategoryCountsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProductCategoryCounts',
        method: 'GET',
        url: '/products/category-counts',
        userId: user?._id,
        query: dto,
      }),
    });

    return { success: true, ...(await this.productService.getProductCategoryCounts(dto, user)) };
  }

  @Post('/')
  @Auth([RoleType.Admin, RoleType.ProductManager, RoleType.Logistics], [PermissionType.CreateProduct])
  @ApiOperation({
    summary: 'Create product',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateProductResDto,
  })
  async createProduct(
    @Body() createProductDto: CreateProductDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateProductResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createProduct',
        method: 'POST',
        url: '/products',
        message: 'Create product',
        userId: user._id,
        body: createProductDto,
      }),
    });

    return { success: true, data: await this.productService.createProduct(createProductDto, user) };
  }

  @Get('/statistic')
  @Auth([
    RoleType.Admin,
    RoleType.Manager,
    RoleType.Seller,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Accountant,
    RoleType.ProductManager,
  ])
  @ApiOperation({
    summary: 'Get product statistic',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProductStatisticResDto,
  })
  async Statistic(
    @Query() getProductStatisticDto: GetProductStatisticDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetProductStatisticResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatistics',
        method: 'GET',
        url: '/products/statistic',
        message: 'Get product statistic',
        userId: user._id,
        body: getProductStatisticDto,
      }),
    });

    return { success: true, data: await this.productService.getStatistics(getProductStatisticDto, user) };
  }

  @Patch(':productId')
  @Auth([RoleType.Admin, RoleType.ProductManager, RoleType.Logistics], [PermissionType.EditProduct])
  @ApiOperation({
    summary: 'Update product',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateProductResDto,
  })
  async updateProduct(
    @Param('productId') productId: string,
    @Body() updateProductDto: UpdateProductDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateProductResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateProduct',
        method: 'POST',
        url: '/products',
        message: 'Update product',
        userId: user._id,
        body: updateProductDto,
      }),
    });

    return { success: true, data: await this.productService.updateProduct(productId, updateProductDto, user) };
  }

  @Get('export')
  // @Auth()
  // @Auth([RoleType.Admin, RoleType.Logistics, RoleType.Accountant])
  @ApiOperation({
    summary: 'Export all products',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: 'application/octet-stream',
  })
  async export(@Query() getProductsDto: GetProductsDto, @Res() response: FastifyReply): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'export',
        method: 'GET',
        url: '/products/export',
        message: 'Export all products',
      }),
    });

    const fileData = await this.productService.export(getProductsDto);

    void response.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    void response.header('Content-Disposition', `attachment; filename=products.xlsx`);

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Get('detail/:productId')
  @ApiOperation({
    summary: 'Get product',
  })
  @Auth([], [], { public: true })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProductResDto,
  })
  async getProductDetail(
    @Param('productId') productId: string,
    @AuthUser() user?: UserDocument,
  ): Promise<GetProductResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getProduct',
        method: 'GET',
        url: `/products/${productId}`,
        message: 'Get product',
        // userId: user.id,
        params: {
          productId,
        },
      }),
    });

    return { success: true, data: await this.productService.getProductDetail(productId, user) };
  }

  @Post('hidden/:productId')
  @Auth([RoleType.Admin, RoleType.ProductManager, RoleType.Logistics], [PermissionType.EditProduct])
  @ApiOperation({
    summary: 'Hidden product',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async hiddenProduct(
    @Param('productId') productId: string,
    @Body()
    body: {
      isHidden: boolean;
    },
    @AuthUser() user: UserDocument,
  ): Promise<GetProductResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'hiddenProduct',
        method: 'GET',
        url: `/products/${productId}`,
        message: 'Hidden product',
        params: {
          productId,
        },
      }),
    });

    const { isHidden } = body;

    await this.productService.hiddenProduct(productId, isHidden, user);

    // @ts-expect-error types
    return { success: true };
  }

  @Post('bestseller/:productId')
  @Auth([RoleType.Admin, RoleType.ProductManager, RoleType.Logistics], [PermissionType.EditProduct])
  @ApiOperation({
    summary: 'Mark or unmark product as bestseller',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async setProductBestseller(
    @Param('productId') productId: string,
    @Body() body: SetProductBestsellerDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'setProductBestseller',
        method: 'POST',
        url: `/products/bestseller/${productId}`,
        userId: user._id,
        body,
      }),
    });

    await this.productService.setProductBestseller(productId, body.isBestseller, user);

    return { success: true };
  }

  @Delete(':productId')
  @Auth([RoleType.Admin, RoleType.ProductManager, RoleType.Logistics], [PermissionType.EditProduct])
  @ApiOperation({
    summary: 'Delete product',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: DeleteProductResDto,
  })
  async deleteProduct(
    @Param('productId') productId: string,
    @AuthUser() user: UserDocument,
  ): Promise<DeleteProductResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'deleteProduct',
        method: 'DELETE',
        url: `/products/${productId}`,
        message: 'Delete product',
        params: {
          productId,
        },
      }),
    });

    await this.productService.deleteProduct(productId, user);

    return { success: true, data: null };
  }

  @Post('find-variants-by-hash')
  @ApiOperation({
    summary: 'Find variants by hash',
  })
  @Auth()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetProductResDto,
  })
  async findVariantsByHash(@Body() findVariantsByHashDto: FindVariantsByHashDto): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'findVariantsByHash',
        method: 'GET',
        url: `/products/find-variants-by-hash`,
        message: 'Find variants by hash',
        body: findVariantsByHashDto,
      }),
    });

    return { success: true, data: await this.productService.findVariantsByHash(findVariantsByHashDto) };
  }
}
