import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CounterRepository } from '@/modules/counter/counter.repository';
import { CounterService } from '@/modules/counter/counter.service';
import { LineItemEntity, LineItemSchema } from '@/modules/order-item/order-item.entity';
import { LineItemRepository } from '@/modules/order-item/order-item.repository';
import { ProductEntity, ProductSchema } from '@/modules/product/product.entity';
import { ProductRepository } from '@/modules/product/product.repository';
import { ProductVariantEntity, ProductVariantsSchema } from '@/modules/product-variant/product-variant.entity';
import { ProductVariantRepository } from '@/modules/product-variant/product-variant.repository';
import { UploadModule } from '@/modules/upload/upload.module';
import { UserEntity, UserSchema } from '@/modules/user/user.entity';

import { ContentEntity, ContentSchema } from '../content/content.entity';
import { ContentRepository } from '../content/content.repository';
import { CounterEntity, CounterSchema } from '../counter/counter.entity';
import { DepartmentEntity, DepartmentSchema } from '../departments/department.entity';
import { DepartmentRepository } from '../departments/department.repository';
import { FileEntity, FileSchema } from '../file/file.entity';
import { FileRepository } from '../file/file.repository';
import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { NotificationService } from '../notifications/notification.service';
import { LineItemService } from '../order-item/order-item.service';
import { ProductWeightEntity, ProductWeightSchema } from '../product-weight/product-weight.entity';
import { ProviderEntity, ProviderSchema } from '../provider/provider.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { OrbitModule } from '../orbit/orbit.module';
import { RoleEntity, RoleSchema } from '../role/role.entity';
import { RoleRepository } from '../role/role.repository';
import { StoreEntity, StoreSchema } from '../store/store.entity';
import { StoreRepository } from '../store/store.repository';
import { StoreService } from '../store/store.service';
import { SystemConfigModule } from '../system-config/system-config.module';
import { TransactionModule } from '../transaction/transaction.module';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UserRepository } from '../user/user.repository';
import { UserService } from '../user/user.service';
import { UserLogEntity, UserLogSchema } from '../user/user-log.entity';
import { UserLogRepository } from '../user/user-log.repository';
import { WebhookEntity, WebhookSchema } from '../webhooks/webhook.entity';
import { WebhookRepository } from '../webhooks/webhook.repository';
import { ImportEntity, ImportSchema } from './import.entity';
import { PricingModule } from '../pricing/pricing.module';
import { OrderConsumer } from './order.consumer';
import { OrderController } from './order.controller';
import { OrderEntity, OrderSchema } from './order.entity';
import { OrderRepository } from './order.repository';
import { OrderService } from './order.service';

@Module({
  imports: [
    UploadModule,
    OrbitModule,
    MongooseModule.forFeature([
      {
        name: OrderEntity.name,
        schema: OrderSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: CounterEntity.name,
        schema: CounterSchema,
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
        name: LineItemEntity.name,
        schema: LineItemSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ImportEntity.name,
        schema: ImportSchema,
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
        name: StoreEntity.name,
        schema: StoreSchema,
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
        name: FileEntity.name,
        schema: FileSchema,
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
        name: RoleEntity.name,
        schema: RoleSchema,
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
        name: WebhookEntity.name,
        schema: WebhookSchema,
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
    MongooseModule.forFeature([
      {
        name: ProductWeightEntity.name,
        schema: ProductWeightSchema,
      },
    ]),
    TransactionModule,
    SystemConfigModule,
    forwardRef(() => PricingModule),
  ],
  controllers: [OrderController],
  providers: [
    OrderService,
    CounterService,
    CounterRepository,
    OrderRepository,
    LineItemRepository,
    ProductRepository,
    StoreRepository,
    ProductVariantRepository,
    ImageRepository,
    FileRepository,
    UserRepository,
    ProviderRepository,
    UserService,
    RoleRepository,
    StoreService,
    NotificationRepository,
    NotificationService,
    ContentRepository,
    OrderConsumer,
    WebhookRepository,
    LineItemService,
    DepartmentRepository,
    UserLogRepository,
  ],
  exports: [OrderService],
})
export class OrderModule {}
