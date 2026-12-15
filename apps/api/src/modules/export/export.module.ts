import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ContentEntity, ContentSchema } from '../content/content.entity';
import { ContentRepository } from '../content/content.repository';
import { CounterEntity, CounterSchema } from '../counter/counter.entity';
import { CounterRepository } from '../counter/counter.repository';
import { CounterService } from '../counter/counter.service';
import { DepartmentEntity, DepartmentSchema } from '../departments/department.entity';
import { DepartmentRepository } from '../departments/department.repository';
import { DropShipOrderModule } from '../dropship-order/dropship-order.module';
import { FileEntity, FileSchema } from '../file/file.entity';
import { FileRepository } from '../file/file.repository';
import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { NotificationService } from '../notifications/notification.service';
import { OrderEntity, OrderSchema } from '../order/order.entity';
import { OrderRepository } from '../order/order.repository';
import { OrderService } from '../order/order.service';
import { LineItemEntity, LineItemSchema } from '../order-item/order-item.entity';
import { LineItemRepository } from '../order-item/order-item.repository';
import { LineItemService } from '../order-item/order-item.service';
import { ProductEntity, ProductSchema } from '../product/product.entity';
import { ProductRepository } from '../product/product.repository';
import { ProductVariantEntity, ProductVariantsSchema } from '../product-variant/product-variant.entity';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { ProductWeightEntity, ProductWeightSchema } from '../product-weight/product-weight.entity';
import { ProviderEntity, ProviderSchema } from '../provider/provider.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { RoleEntity, RoleSchema } from '../role/role.entity';
import { RoleRepository } from '../role/role.repository';
import { StoreEntity, StoreSchema } from '../store/store.entity';
import { StoreRepository } from '../store/store.repository';
import { StoreService } from '../store/store.service';
import { TrackingEntity, TrackingSchema } from '../tracking/tracking.entity';
import { TrackingRepository } from '../tracking/tracking.repository';
import { TrackingService } from '../tracking/tracking.service';
import { TransactionEntity, TransactionSchema } from '../transaction/transaction.entity';
import { TransactionModule } from '../transaction/transaction.module';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UniqueImageEntity, UniqueImageSchema } from '../upload/unique-image.entity';
import { UniqueImageRepository } from '../upload/unique-image.repository';
import { UploadService } from '../upload/upload.service';
import { UserEntity, UserSchema } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { UserService } from '../user/user.service';
import { UserLogEntity, UserLogSchema } from '../user/user-log.entity';
import { UserLogRepository } from '../user/user-log.repository';
import { PricingModule } from '../pricing/pricing.module';
import { ExportConsumer } from './export.consumer';
import { ExportController } from './export.controller';
import { OrbitModule } from '../orbit/orbit.module';
import { SystemConfigModule } from '../system-config/system-config.module';
import { ExportEntity, ExportSchema } from './export.entity';
import { ExportRepository } from './export.repository';
import { ExportService } from './export.service';
import { StockOrderModule } from '../stock-order/stock-order.module';

@Module({
  imports: [
    OrbitModule, // OrderService (provide trực tiếp ở module này) cần OrbitService/OrbitUploadRepository
    SystemConfigModule, // OrderService cần SystemConfigService (filter sản phẩm thông báo Telegram khi Paid)
    MongooseModule.forFeature([
      {
        name: ExportEntity.name,
        schema: ExportSchema,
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
        name: OrderEntity.name,
        schema: OrderSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: TrackingEntity.name,
        schema: TrackingSchema,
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
        name: LineItemEntity.name,
        schema: LineItemSchema,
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
        name: StoreEntity.name,
        schema: StoreSchema,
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
        name: TransactionEntity.name,
        schema: TransactionSchema,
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
        name: UniqueImageEntity.name,
        schema: UniqueImageSchema,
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
    MongooseModule.forFeature([
      {
        name: ProductWeightEntity.name,
        schema: ProductWeightSchema,
      },
    ]),
    TransactionModule,
    DropShipOrderModule,
    StockOrderModule,
    forwardRef(() => PricingModule),
  ],
  controllers: [ExportController],
  providers: [
    ExportRepository,
    ExportConsumer,
    ExportService,
    UserService,
    UserRepository,
    OrderService,
    UploadService,
    RoleRepository,
    StoreService,
    OrderRepository,
    TrackingRepository,
    TrackingService,
    LineItemRepository,
    ProductRepository,
    ProductVariantRepository,
    StoreRepository,
    ProviderRepository,
    CounterService,
    ImageRepository,
    FileRepository,
    UniqueImageRepository,
    CounterRepository,
    NotificationRepository,
    NotificationService,
    ContentRepository,
    LineItemService,
    DepartmentRepository,
    UserLogRepository,
  ],
  exports: [ExportService],
})
export class ExportModule {}
