import { Module } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import type { Schema } from 'mongoose';
import { Model } from 'mongoose';

import { ProductVariantEntity, ProductVariantsSchema } from '@/modules/product-variant/product-variant.entity';
import { ProductVariantRepository } from '@/modules/product-variant/product-variant.repository';

import { CategoryEntity, CategorySchema } from '../category/category.entity';
import { CategoryRepository } from '../category/category.repository';
import { SystemConfigModule } from '../system-config/system-config.module';
import { ProviderEntity, ProviderSchema } from '../provider/provider.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { ProductController } from './product.controller';
import type { ProductDocument } from './product.entity';
import { ProductEntity, ProductSchema } from './product.entity';
import { ProductRepository } from './product.repository';
import { ProductService } from './product.service';
import { ProductTrigger } from './product.trigger';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: CategoryEntity.name,
        schema: CategorySchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ProductEntity.name,
        schema: ProductSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ProductVariantEntity.name,
        schema: ProductVariantsSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ImageEntity.name,
        schema: ImageSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ProviderEntity.name,
        schema: ProviderSchema,
      },
    ]),
    SystemConfigModule,
  ],
  controllers: [ProductController],
  providers: [
    ProductService,
    ProductRepository,
    ProductVariantRepository,
    ImageRepository,
    CategoryRepository,
    ProviderRepository,
    ProductTrigger,
  ],
  exports: [ProductService],
})
export class ProductModule {
  constructor(
    private productTrigger: ProductTrigger,
    @InjectModel(ProductEntity.name) private productModel: Model<ProductDocument>,
  ) {
    this.productTrigger.initializeProductSchema(
      ProductSchema as unknown as Schema<ProductDocument, Model<ProductDocument>>,
    );
  }
}
