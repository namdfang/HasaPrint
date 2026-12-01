import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { UserEntity, UserSchema } from '@/modules/user/user.entity';
import { UserRepository } from '@/modules/user/user.repository';
import { ApiConfigService } from '@/shared/services';

import { ContentEntity, ContentSchema } from '../content/content.entity';
import { ContentRepository } from '../content/content.repository';
import { DepartmentEntity, DepartmentSchema } from '../departments/department.entity';
import { DepartmentRepository } from '../departments/department.repository';
import { DropShipOrderModule } from '../dropship-order/dropship-order.module';
import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { NotificationService } from '../notifications/notification.service';
import { OrderEntity, OrderSchema } from '../order/order.entity';
import { OrderRepository } from '../order/order.repository';
import { ProductVariantEntity, ProductVariantsSchema } from '../product-variant/product-variant.entity';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { ProviderEntity, ProviderSchema } from '../provider/provider.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { RoleEntity, RoleSchema } from '../role/role.entity';
import { RoleRepository } from '../role/role.repository';
import { StockOrderEntity, StockOrderSchema } from '../stock-order/stock-order.entity';
import { StockOrderRepository } from '../stock-order/stock-order.repository';
import { StockLineItemEntity, StockLineItemSchema } from '../stock-order-item/stock-order-item.entity';
import { StockLineItemRepository } from '../stock-order-item/stock-order-item.repository';
import { StoreEntity, StoreSchema } from '../store/store.entity';
import { StoreRepository } from '../store/store.repository';
import { StoreService } from '../store/store.service';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UserService } from '../user/user.service';
import { UserLogEntity, UserLogSchema } from '../user/user-log.entity';
import { UserLogRepository } from '../user/user-log.repository';
import { TransactionConsumer } from './transaction.consumer';
import { TransactionController } from './transaction.controller';
import { TransactionEntity, TransactionSchema } from './transaction.entity';
import { TransactionRepository } from './transaction.repository';
import { TransactionService } from './transaction.service';
import { ProductVariantLogEntity, ProductVariantLogsSchema } from '../product-variant/product-variant-log.entity';
import { ProductVariantLogRepository } from '../product-variant/product-variant-log.repository';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: TransactionEntity.name,
        schema: TransactionSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: UserEntity.name,
        schema: UserSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: StoreEntity.name,
        schema: StoreSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: OrderEntity.name,
        schema: OrderSchema,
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
        name: RoleEntity.name,
        schema: RoleSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ProviderEntity.name,
        schema: ProviderSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: NotificationEntity.name,
        schema: NotificationSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ContentEntity.name,
        schema: ContentSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: DepartmentEntity.name,
        schema: DepartmentSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: UserLogEntity.name,
        schema: UserLogSchema,
      },
    ]),
    forwardRef(() => DropShipOrderModule),
    MongooseModule.forFeature([
      {
        name: StockOrderEntity.name,
        schema: StockOrderSchema,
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
        name: StockLineItemEntity.name,
        schema: StockLineItemSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ProductVariantLogEntity.name,
        schema: ProductVariantLogsSchema,
      },
    ]),
  ],
  controllers: [TransactionController],
  providers: [
    TransactionService,
    ApiConfigService,
    TransactionRepository,
    UserRepository,
    StoreRepository,
    OrderRepository,
    ImageRepository,
    UserService,
    RoleRepository,
    StoreService,
    ProviderRepository,
    NotificationRepository,
    NotificationService,
    ContentRepository,
    DepartmentRepository,
    UserLogRepository,
    StockOrderRepository,
    ProductVariantRepository,
    StockLineItemRepository,
    TransactionConsumer,
    ProductVariantLogRepository,
  ],
  exports: [TransactionService, TransactionRepository],
})
export class TransactionModule {}
