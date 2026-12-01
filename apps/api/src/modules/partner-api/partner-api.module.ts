import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ApiKeyModule } from '../api-key/api-key.module';
import { LineItemEntity, LineItemSchema } from '../order-item/order-item.entity';
import { LineItemRepository } from '../order-item/order-item.repository';
import { OrderModule } from '../order/order.module';
import { OrderEntity, OrderSchema } from '../order/order.entity';
import { OrderRepository } from '../order/order.repository';
import { ProductEntity, ProductSchema } from '../product/product.entity';
import { ProductRepository } from '../product/product.repository';
import {
  ProductVariantEntity,
  ProductVariantsSchema,
} from '../product-variant/product-variant.entity';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { ProviderEntity, ProviderSchema } from '../provider/provider.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { RedisCacheModule } from '../redis-cache/redis-cache.module';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UploadModule } from '../upload/upload.module';
import { UserModule } from '../user/user.module';

import { PartnerAuthController } from './controllers/partner-auth.controller';
import { PartnerOrdersController } from './controllers/partner-orders.controller';
import { PartnerProductsController } from './controllers/partner-products.controller';
import { ApiPermissionGuard } from './guards/api-permission.guard';
import { ApiRateLimitGuard } from './guards/api-rate-limit.guard';
import { HmacAuthGuard } from './guards/hmac-auth.guard';
import { ApiAuditLogInterceptor } from './interceptors/api-audit-log.interceptor';
import { PartnerApiService } from './services/partner-api.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: OrderEntity.name, schema: OrderSchema },
      { name: LineItemEntity.name, schema: LineItemSchema },
      { name: ProductEntity.name, schema: ProductSchema },
      { name: ProductVariantEntity.name, schema: ProductVariantsSchema },
      { name: ProviderEntity.name, schema: ProviderSchema },
      { name: ImageEntity.name, schema: ImageSchema },
    ]),
    ApiKeyModule,
    OrderModule,
    UploadModule,
    UserModule,
    RedisCacheModule,
  ],
  controllers: [PartnerAuthController, PartnerProductsController, PartnerOrdersController],
  providers: [
    PartnerApiService,
    HmacAuthGuard,
    ApiPermissionGuard,
    ApiRateLimitGuard,
    ApiAuditLogInterceptor,
    OrderRepository,
    LineItemRepository,
    ProductRepository,
    ProductVariantRepository,
    ProviderRepository,
    ImageRepository,
  ],
})
export class PartnerApiModule {}
