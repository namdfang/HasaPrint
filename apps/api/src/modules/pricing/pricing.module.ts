import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ProductEntity, ProductSchema } from '../product/product.entity';
import { ProductRepository } from '../product/product.repository';
import { ProductVariantEntity, ProductVariantsSchema } from '../product-variant/product-variant.entity';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { ProviderEntity, ProviderSchema } from '../provider/provider.entity';
import { UserEntity, UserSchema } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import { SystemConfigModule } from '../system-config/system-config.module';
import { CustomerPriceEntity, CustomerPriceSchema } from './customer-price.entity';
import { CustomerPriceRepository } from './customer-price.repository';
import { ModifierPriceEntity, ModifierPriceSchema } from './modifier-price.entity';
import { ModifierPriceRepository } from './modifier-price.repository';
import { PriceGroupEntity, PriceGroupSchema } from './price-group.entity';
import { PriceGroupItemEntity, PriceGroupItemSchema } from './price-group-item.entity';
import { PriceGroupItemRepository } from './price-group-item.repository';
import { PriceGroupRepository } from './price-group.repository';
import { PricingController } from './pricing.controller';
import { PricingService } from './pricing.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PriceGroupEntity.name, schema: PriceGroupSchema },
      { name: PriceGroupItemEntity.name, schema: PriceGroupItemSchema },
      { name: CustomerPriceEntity.name, schema: CustomerPriceSchema },
      { name: ModifierPriceEntity.name, schema: ModifierPriceSchema },
      { name: UserEntity.name, schema: UserSchema },
      { name: ProductEntity.name, schema: ProductSchema },
      { name: ProductVariantEntity.name, schema: ProductVariantsSchema },
      { name: ProviderEntity.name, schema: ProviderSchema },
    ]),
    SystemConfigModule,
  ],
  controllers: [PricingController],
  providers: [
    PricingService,
    PriceGroupRepository,
    PriceGroupItemRepository,
    CustomerPriceRepository,
    ModifierPriceRepository,
    UserRepository,
    ProductRepository,
    ProductVariantRepository,
    RedisCacheService,
  ],
  exports: [PricingService],
})
export class PricingModule {}
