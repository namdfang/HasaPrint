import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ProductVariantEntity, ProductVariantsSchema } from '@/modules/product-variant/product-variant.entity';
import { ProductVariantRepository } from '@/modules/product-variant/product-variant.repository';

import { OrderEntity, OrderSchema } from '../order/order.entity';
import { OrderRepository } from '../order/order.repository';
import { ProductEntity, ProductSchema } from '../product/product.entity';
import { ProductRepository } from '../product/product.repository';
import { OrbitModule } from '../orbit/orbit.module';
import { SystemConfigModule } from '../system-config/system-config.module';
import { UploadModule } from '../upload/upload.module';
import { CatalogStudioService } from './catalog-studio.service';
import { ToolController } from './tool.controller';
import { ToolService } from './tool.service';

// Module tiện ích (tab Tools): không có collection riêng — visibility/map lưu ở system_configs,
// data đọc từ orders/products/productVariants + API PrintEra (tool PE->HS) + API Hapix (tool Hapix Clone).
// CatalogStudioService: dựng ảnh chuẩn ở trang Edit Product (SuperAdmin), dùng chung scripts/catalog-studio/build.js.
@Module({
  imports: [
    UploadModule,
    MongooseModule.forFeature([
      {
        name: OrderEntity.name,
        schema: OrderSchema,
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
    SystemConfigModule,
    OrbitModule, // switch tài khoản orbit active (Tools > Settings)
  ],
  controllers: [ToolController],
  providers: [ToolService, CatalogStudioService, OrderRepository, ProductRepository, ProductVariantRepository],
})
export class ToolModule {}
