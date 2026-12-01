import dotenv from 'dotenv';

dotenv.config();
console.log('env', process.env.NODE_ENV, process.env.DB_URI?.length);

if (process.env.NODE_ENV) {
  dotenv.config({ path: `.env.${process.env.NODE_ENV}` });
} else {
  console.log('NODE_ENV must be defined');

  // eslint-disable-next-line unicorn/no-process-exit
  process.exit(1);
}

if (!process.env.DB_URI) {
  console.log('DB_URI must be defined');

  // eslint-disable-next-line unicorn/no-process-exit
  process.exit(1);
}

import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { MailerModule } from '@nestjs-modules/mailer';
import { redisStore } from 'cache-manager-redis-yet';
import { format, transports } from 'winston';
import rotateFile from 'winston-daily-rotate-file';

import { ActionEntity, ActionSchema } from '@/modules/actions/action.entity';
import { AmqpModule } from '@/modules/amqp/amqp.module';
import { ContentEntity, ContentSchema } from '@/modules/content/content.entity';
import { ContentRepository } from '@/modules/content/content.repository';
import { CounterEntity, CounterSchema } from '@/modules/counter/counter.entity';
import { CounterModule } from '@/modules/counter/counter.module';
import { CounterRepository } from '@/modules/counter/counter.repository';
import { CounterService } from '@/modules/counter/counter.service';
import { CustomRoleEntity, CustomRoleSchema } from '@/modules/custom-role/custom-role.entity';
import { CustomRoleRepository } from '@/modules/custom-role/custom-role.repository';
import { DepartmentEntity, DepartmentSchema } from '@/modules/departments/department.entity';
import { DepartmentRepository } from '@/modules/departments/department.repository';
import { DropShipOrderEntity, DropShipOrderSchema } from '@/modules/dropship-order/dropship-order.entity';
import { DropShipOrderRepository } from '@/modules/dropship-order/dropship-order.repository';
import { FileEntity, FileSchema } from '@/modules/file/file.entity';
import { FileRepository } from '@/modules/file/file.repository';
import { MailHistoryEntity, MailHistorySchema } from '@/modules/mail/mail-history.entity';
import { MailTemplateEntity, MailTemplateSchema } from '@/modules/mail/mail-template.entity';
import { NotificationEntity, NotificationSchema } from '@/modules/notifications/notification.entity';
import { NotificationRepository } from '@/modules/notifications/notification.repository';
import { NotificationService } from '@/modules/notifications/notification.service';
import { OrderConsumer } from '@/modules/order/order.consumer';
import { OrderEntity, OrderSchema } from '@/modules/order/order.entity';
import { OrderRepository } from '@/modules/order/order.repository';
import { OrderService } from '@/modules/order/order.service';
import { LineItemEntity, LineItemSchema } from '@/modules/order-item/order-item.entity';
import { LineItemRepository } from '@/modules/order-item/order-item.repository';
import { LineItemService } from '@/modules/order-item/order-item.service';
import { PermissionEntity, PermissionSchema } from '@/modules/permission/permission.entity';
import { ProductEntity, ProductSchema } from '@/modules/product/product.entity';
import { ProductRepository } from '@/modules/product/product.repository';
import { ProductVariantEntity, ProductVariantsSchema } from '@/modules/product-variant/product-variant.entity';
import { ProductVariantRepository } from '@/modules/product-variant/product-variant.repository';
import { ProductWeightEntity, ProductWeightSchema } from '@/modules/product-weight/product-weight.entity';
import { ProductWeightRepository } from '@/modules/product-weight/product-weight.repository';
import { ProviderEntity, ProviderSchema } from '@/modules/provider/provider.entity';
import { ProviderRepository } from '@/modules/provider/provider.repository';
import { RoleEntity, RoleSchema } from '@/modules/role/role.entity';
import { RoleModule } from '@/modules/role/role.module';
import { RoleRepository } from '@/modules/role/role.repository';
import { StoreEntity, StoreSchema } from '@/modules/store/store.entity';
import { StoreRepository } from '@/modules/store/store.repository';
import { StoreService } from '@/modules/store/store.service';
import { TransactionEntity, TransactionSchema } from '@/modules/transaction/transaction.entity';
import { TransactionRepository } from '@/modules/transaction/transaction.repository';
import { TransactionService } from '@/modules/transaction/transaction.service';
import { ImageEntity, ImageSchema } from '@/modules/upload/image.entity';
import { ImageRepository } from '@/modules/upload/image.repository';
import { UniqueImageEntity, UniqueImageSchema } from '@/modules/upload/unique-image.entity';
import { UniqueImageRepository } from '@/modules/upload/unique-image.repository';
import { UploadService } from '@/modules/upload/upload.service';
import { UserEntity, UserSchema } from '@/modules/user/user.entity';
import { UserModule } from '@/modules/user/user.module';
import { UserRepository } from '@/modules/user/user.repository';
import { UserService } from '@/modules/user/user.service';
import { UserLogEntity, UserLogSchema } from '@/modules/user/user-log.entity';
import { UserLogRepository } from '@/modules/user/user-log.repository';
import { WebhookEntity, WebhookSchema } from '@/modules/webhooks/webhook.entity';
import { WebhookRepository } from '@/modules/webhooks/webhook.repository';
import { WinstonModule } from '@/modules/winston/winston.module';
import { ApiConfigService } from '@/shared/services';
import { SharedModule } from '@/shared/shared.module';

import { SeederService } from './seed.service';

// Replace with your entity

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env.${process.env.NODE_ENV}`,
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],

      useFactory: (configService: ConfigService) => ({
        uri: configService.get<string>('DB_URI'),
        // useNewUrlParser: true,
        // useUnifiedTopology: true,
      }),
      inject: [ConfigService],
    }),
    MongooseModule.forFeature([{ name: UserEntity.name, schema: UserSchema }]),
    MongooseModule.forFeature([
      {
        name: RoleEntity.name,
        schema: RoleSchema,
      },
    ]),
    RoleModule,
    MongooseModule.forFeature([
      {
        name: PermissionEntity.name,
        schema: PermissionSchema,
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
        name: StoreEntity.name,
        schema: StoreSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: NotificationEntity.name,
        schema: NotificationSchema,
      },
    ]),
    AmqpModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env.${process.env.NODE_ENV}`,
    }),
    SharedModule,
    // RedisCacheModule,
    CacheModule.registerAsync({
      isGlobal: true,
      imports: [ConfigModule],
      inject: [ApiConfigService],
      useFactory: (configService: ApiConfigService) => ({
        store: redisStore,
        password: configService.redis.password,
        database: configService.redis.db,
        socket: {
          host: configService.redis.host,
          port: configService.redis.port,
        },
      }),
    }),
    WinstonModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ApiConfigService],
      useFactory: (apiConfigService: ApiConfigService) =>
        apiConfigService.isDevelopment
          ? {
              level: 'info',
              format: format.json(),
              defaultMeta: { '@timestamp': new Date() },
              transports: [
                new transports.File({
                  filename: 'logs/activity.log',
                  level: 'error',
                }),
                new transports.Console({
                  format: format.simple(),
                }),
                new rotateFile({
                  filename: 'logs/application-%DATE%.log',
                  datePattern: 'YYYY-MM-DD',
                  zippedArchive: true,
                  maxSize: '20m',
                  maxFiles: '14d',
                }),
              ],
            }
          : {
              level: 'activity',
              format: format.json(),
              defaultMeta: { service: 'user-service' },
              transports: [
                new transports.File({
                  filename: 'logs/activity.log',
                  level: 'error',
                }),
                new transports.Console({
                  format: format.simple(),
                }),
                new rotateFile({
                  filename: 'logs/application-%DATE%.log',
                  datePattern: 'YYYY-MM-DD',
                  zippedArchive: true,
                  maxSize: '20m',
                  maxFiles: '14d',
                }),
              ],
            },
    }),
    MongooseModule.forFeature([
      {
        name: FileEntity.name,
        schema: FileSchema,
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
        name: UniqueImageEntity.name,
        schema: UniqueImageSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: FileEntity.name,
        schema: FileSchema,
      },
    ]),
    CounterModule,
    MongooseModule.forFeature([{ name: CounterEntity.name, schema: CounterSchema }]),
    MongooseModule.forFeature([
      {
        name: ContentEntity.name,
        schema: ContentSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ActionEntity.name,
        schema: ActionSchema,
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
        name: MailTemplateEntity.name,
        schema: MailTemplateSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: MailHistoryEntity.name,
        schema: MailHistorySchema,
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
        name: OrderEntity.name,
        schema: OrderSchema,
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
        name: DropShipOrderEntity.name,
        schema: DropShipOrderSchema,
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
        name: CustomRoleEntity.name,
        schema: CustomRoleSchema,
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
        name: ProductWeightEntity.name,
        schema: ProductWeightSchema,
      },
    ]),
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ApiConfigService],
      useFactory: (apiConfigService: ApiConfigService) => ({
        transport: {
          host: String(apiConfigService.smtp.host),
          port: Number(apiConfigService.smtp.port),
          ignoreTLS: true,
          secure: false,
          auth: {
            user: apiConfigService.smtp.username,
            pass: apiConfigService.smtp.password,
          },
        },
        defaults: {
          from: 'no-reply@hasaprint.com',
        },
      }),
    }),
    UserModule,
    // TiktokPromotionModule,
  ],
  providers: [
    ApiConfigService,
    SeederService,
    ProductWeightRepository,
    ProductVariantRepository,
    TransactionService,
    UploadService,
    OrderService,
    OrderRepository,
    LineItemRepository,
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
    TransactionRepository,
    NotificationService,
    ContentRepository,
    OrderConsumer,
    WebhookRepository,
    LineItemService,
    DepartmentRepository,
    UserLogRepository,
    UniqueImageRepository,
    DropShipOrderRepository,
    CustomRoleRepository,
  ],
  exports: [SeederService],
})
export class SeederModule {}
