import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { UploadModule } from '@/modules/upload/upload.module';

import { CounterModule } from '../counter/counter.module';
import { ProductEntity, ProductSchema } from '../product/product.entity';
import { ProductRepository } from '../product/product.repository';
import { ProductVariantEntity, ProductVariantsSchema } from '../product-variant/product-variant.entity';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { ProductVariantLogEntity, ProductVariantLogsSchema } from '../product-variant/product-variant-log.entity';
import { ProductVariantLogRepository } from '../product-variant/product-variant-log.repository';
import { ProviderModule } from '../provider/provider.module';
import { StockLineItemEntity, StockLineItemSchema } from '../stock-order-item/stock-order-item.entity';
import { StockLineItemModule } from '../stock-order-item/stock-order-item.module';
import { TransactionModule } from '../transaction/transaction.module';
import { UserModule } from '../user/user.module';
import { StockOrderController } from './stock-order.controller';
import { StockOrderEntity, StockOrderSchema } from './stock-order.entity';
import { StockOrderRepository } from './stock-order.repository';
import { StockOrderService } from './stock-order.service';

@Module({
  imports: [
    UploadModule,
    MongooseModule.forFeature([
      {
        name: StockOrderEntity.name,
        schema: StockOrderSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: StockLineItemEntity.name,
        schema: StockLineItemSchema,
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
    TransactionModule,
    ProviderModule,
    UserModule,
    StockLineItemModule,
    CounterModule,
    UploadModule,
  ],
  controllers: [StockOrderController],
  providers: [
    StockOrderService,
    StockOrderRepository,
    ProductVariantRepository,
    ProductRepository,
    ProductVariantLogRepository,
  ],
  exports: [StockOrderService, StockOrderRepository],
})
export class StockOrderModule {}
