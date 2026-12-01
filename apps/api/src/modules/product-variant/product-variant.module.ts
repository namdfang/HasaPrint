import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ProductEntity, ProductSchema } from '@/modules/product/product.entity';

import { ProductRepository } from '../product/product.repository';
import { PricingModule } from '../pricing/pricing.module';
import { ProductVariantController } from './product-variant.controller';
import { ProductVariantEntity, ProductVariantsSchema } from './product-variant.entity';
import { ProductVariantRepository } from './product-variant.repository';
import { ProductVariantService } from './product-variant.service';
import { ProductVariantLogEntity, ProductVariantLogsSchema } from './product-variant-log.entity';
import { ProductVariantLogRepository } from './product-variant-log.repository';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: ProductVariantEntity.name,
        schema: ProductVariantsSchema,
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
        name: ProductVariantLogEntity.name,
        schema: ProductVariantLogsSchema,
      },
    ]),
    forwardRef(() => PricingModule),
  ],
  controllers: [ProductVariantController],
  providers: [ProductVariantService, ProductVariantRepository, ProductRepository, ProductVariantLogRepository],
  exports: [ProductVariantService],
})
export class ProductVariantModule {}
