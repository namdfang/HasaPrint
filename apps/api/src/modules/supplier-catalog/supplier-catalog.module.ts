import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CategoryEntity, CategorySchema } from '../category/category.entity';
import { CategoryRepository } from '../category/category.repository';
import { ProductEntity, ProductSchema } from '../product/product.entity';
import { ProductModule } from '../product/product.module';
import { ProductRepository } from '../product/product.repository';
import { ProductVariantEntity, ProductVariantsSchema } from '../product-variant/product-variant.entity';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { ProviderEntity, ProviderSchema } from '../provider/provider.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { UploadModule } from '../upload/upload.module';
import { SupplierCatalogController } from './supplier-catalog.controller';
import {
  SupplierFactoryEntity,
  SupplierFactorySchema,
  SupplierGroupEntity,
  SupplierGroupSchema,
  SupplierListingEntity,
  SupplierListingSchema,
} from './supplier-catalog.entity';
import {
  SupplierFactoryRepository,
  SupplierGroupRepository,
  SupplierListingRepository,
} from './supplier-catalog.repository';
import { SupplierCatalogService } from './supplier-catalog.service';

// Kho nguồn (Supplier Catalog, chỉ SuperAdmin): đồng bộ listing nhà cung cấp (nexus kho Mỹ) về collection riêng,
// gộp nhóm, đẩy lên catalog chính qua ProductService.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SupplierFactoryEntity.name, schema: SupplierFactorySchema },
      { name: SupplierListingEntity.name, schema: SupplierListingSchema },
      { name: SupplierGroupEntity.name, schema: SupplierGroupSchema },
      { name: ProductEntity.name, schema: ProductSchema },
      { name: ProductVariantEntity.name, schema: ProductVariantsSchema },
      { name: CategoryEntity.name, schema: CategorySchema },
      { name: ProviderEntity.name, schema: ProviderSchema },
    ]),
    ProductModule,
    UploadModule,
  ],
  controllers: [SupplierCatalogController],
  providers: [
    SupplierCatalogService,
    SupplierFactoryRepository,
    SupplierListingRepository,
    SupplierGroupRepository,
    ProductRepository,
    ProductVariantRepository,
    CategoryRepository,
    ProviderRepository,
  ],
})
export class SupplierCatalogModule {}
