import { BullModule } from '@nestjs/bullmq';
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { ServeStaticModule } from '@nestjs/serve-static';
import { redisStore } from 'cache-manager-redis-yet';
import { AcceptLanguageResolver, HeaderResolver, I18nModule, QueryResolver } from 'nestjs-i18n';
import path from 'path';
import { format, transports } from 'winston';
import rotateFile from 'winston-daily-rotate-file';

import { AuthModule } from '@/modules/auth/auth.module';
import { CounterModule } from '@/modules/counter/counter.module';
import { CronjobModule } from '@/modules/cronjob/cronjob.module';
import { CustomRoleModule } from '@/modules/custom-role/custom-role.module';
import { PermissionModule } from '@/modules/permission/permission.module';
import { RoleModule } from '@/modules/role/role.module';
import { UserModule } from '@/modules/user/user.module';
import { SystemConfigModule } from '@/modules/system-config/system-config.module';
import { ToolModule } from '@/modules/tool/tool.module';
import { WinstonModule } from '@/modules/winston/winston.module';

import { ActionModule } from './modules/actions/action.module';
import { AmqpModule } from './modules/amqp/amqp.module';
import { ArtworkModule } from './modules/artwork/artwork.module';
import { CategoryModule } from './modules/category/category.module';
import { ContentModule } from './modules/content/content.module';
import { DepartmentModule } from './modules/departments/department.module';
import { DropShipOrderModule } from './modules/dropship-order/dropship-order.module';
import { DropShipLineItemModule } from './modules/dropship-order-item/dropship-order-item.module';
import { ExportModule } from './modules/export/export.module';
import { FolderModule } from './modules/folder-image/folder.module';
import { LabelMergeModule } from './modules/label-merge/label-merge.module';
import { SupplierCatalogModule } from './modules/supplier-catalog/supplier-catalog.module';
import { NexusModule } from './modules/nexus/nexus.module';
import { ApiKeyModule } from './modules/api-key/api-key.module';
import { PartnerApiModule } from './modules/partner-api/partner-api.module';
import { FeedbackModule } from './modules/feedback/feedback.module';
import { IssueModule } from './modules/issue/issue.module';
import { MailModule } from './modules/mail/mail.module';
import { NotificationModule } from './modules/notifications/notification.module';
import { OrderModule } from './modules/order/order.module';
import { LineItemModule } from './modules/order-item/order-item.module';
import { ProductModule } from './modules/product/product.module';
import { ProductVariantModule } from './modules/product-variant/product-variant.module';
import { PricingModule } from './modules/pricing/pricing.module';
import { ProviderModule } from './modules/provider/provider.module';
import { ProviderOrderModule } from './modules/provider-order/provider-order.module';
import { BullMQModule } from './modules/queue/bullmq.module';
import { RedisCacheModule } from './modules/redis-cache/redis-cache.module';
import { RedisCacheService } from './modules/redis-cache/redis-cache.service';
import { ReferrerModule } from './modules/referrer/referrer.module';
import { StockOrderModule } from './modules/stock-order/stock-order.module';
import { StockLineItemModule } from './modules/stock-order-item/stock-order-item.module';
import { StoreModule } from './modules/store/store.module';
import { TrackingModule } from './modules/tracking/tracking.module';
import { TransactionModule } from './modules/transaction/transaction.module';
import { UploadModule } from './modules/upload/upload.module';
import { WebhookModule } from './modules/webhooks/webhook.module';
import { ApiConfigService } from './shared/services';
import { RateLimiterService } from './shared/services/rate-limiter.service';
import { SharedModule } from './shared/shared.module';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { FastifyThrottlerGuard } from './guards/fastify-throttler.guard';

@Module({
  imports: [
    AuthModule,
    UserModule,
    CounterModule,
    CronjobModule,
    RoleModule,
    CustomRoleModule,
    PermissionModule,
    CategoryModule,
    PricingModule,
    UploadModule,
    ProviderModule,
    ProductVariantModule,
    ProductModule,
    ArtworkModule,
    StoreModule,
    DepartmentModule,
    TrackingModule,
    OrderModule,
    IssueModule,
    FeedbackModule,
    ApiKeyModule,
    PartnerApiModule,
    LineItemModule,
    FolderModule,
    TransactionModule,
    ExportModule,
    LabelMergeModule,
    SupplierCatalogModule,
    NexusModule,
    NotificationModule,
    ContentModule,
    ActionModule,
    WebhookModule,
    MailModule,
    ProviderOrderModule,
    BullMQModule,
    ReferrerModule,
    DropShipLineItemModule,
    DropShipOrderModule,
    StockOrderModule,
    StockLineItemModule,
    SystemConfigModule,
    ToolModule,
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),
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
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env.${process.env.NODE_ENV}`,
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ApiConfigService],
      useFactory: (configService: ApiConfigService) => ({
        uri: configService.mongodbURI,
        // useNewUrlParser: true,
        // useUnifiedTopology: true,
      }),
    }),
    I18nModule.forRootAsync({
      useFactory: (configService: ApiConfigService) => ({
        fallbackLanguage: configService.fallbackLanguage,
        loaderOptions: {
          // path: './i18n/',
          path: path.join(__dirname, 'i18n'),
          watch: configService.isDevelopment,
        },
      }),
      resolvers: [{ use: QueryResolver, options: ['lang'] }, AcceptLanguageResolver, new HeaderResolver(['x-lang'])],
      imports: [SharedModule],
      inject: [ApiConfigService],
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
                // 'activity' (level tổng ở trên) không phải level hợp lệ của winston -> transport không khai
                // level riêng sẽ bị nuốt HẾT (kể cả error), không hiện gì qua pm2 logs. Console cần khai rõ 'info'
                // để logger.info()/error() thực sự in ra stdout (pm2 logs đọc từ đây).
                new transports.Console({
                  level: 'info',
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
    ScheduleModule.forRoot(),
    // disable redoc temporarily
    ServeStaticModule.forRoot({
      rootPath: path.resolve('./src/assets'),
      exclude: ['/api/(.*)'],
      serveStaticOptions: {
        setHeaders: (res, filepath) => {
          if (filepath.endsWith('doc.html')) {
            res.setHeader('Content-Security-Policy', '');
          }
        },
      },
    }),
    AmqpModule,
    RedisCacheModule,
    // HealthCheckerModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ApiConfigService],
      useFactory: (configService: ApiConfigService) => ({
        connection: {
          password: configService.redis.password,
          db: Number(configService.redis.db),
          host: configService.redis.host,
          port: Number(configService.redis.port),
        },
      }),
    }),
  ],
  providers: [RedisCacheService, RateLimiterService, {
    provide: APP_GUARD,
    useClass: FastifyThrottlerGuard,
  }],
})
export class AppModule {}
