import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ProductEntity, ProductSchema } from '@/modules/product/product.entity';
import { UniqueImageEntity, UniqueImageSchema } from '@/modules/upload/unique-image.entity';
import { UniqueImageRepository } from '@/modules/upload/unique-image.repository';
import { UploadModule } from '@/modules/upload/upload.module';
import { SharedModule } from '@/shared/shared.module';

import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { OrderEntity, OrderSchema } from '../order/order.entity';
import { OrderRepository } from '../order/order.repository';
import { UserEntity, UserSchema } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { CronjobController } from './cronjob.controller';
import { CronjobEntity, CronjobSchema } from './cronjob.entity';
import { CronjobRepository } from './cronjob.repository';
import { CronjobService } from './cronjob.service';
import { LabelMergeEntity, LabelMergeSchema } from '../label-merge/label-merge.entity';
import { LabelMergeRepository } from '../label-merge/label-merge.repository';
import { CronjobRunnerService } from './cronjob-runner.service';
import { LabelMergeCleanupJob, PrintReadyCleanupJob, OrbitBaseCostSyncJob, TestJob } from './jobs';
import { OrbitModule } from '../orbit/orbit.module';

@Global()
@Module({
  imports: [
    SharedModule,
    OrbitModule,
    UploadModule,
    MongooseModule.forFeature([{ name: CronjobEntity.name, schema: CronjobSchema }]),
    MongooseModule.forFeature([
      {
        name: ProductEntity.name,
        schema: ProductSchema,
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
        name: NotificationEntity.name,
        schema: NotificationSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: LabelMergeEntity.name,
        schema: LabelMergeSchema,
      },
    ]),
  ],
  controllers: [CronjobController],
  exports: [CronjobService, OrbitBaseCostSyncJob],
  providers: [
    TestJob,
    LabelMergeCleanupJob,
    PrintReadyCleanupJob,
    OrbitBaseCostSyncJob,
    LabelMergeRepository,
    // TelegramNotificationJob,
    // DeleteImageJob,
    // DeleteNotificationJob,
    CronjobRepository,
    UniqueImageRepository,
    OrderRepository,
    UserRepository,
    CronjobService,
    CronjobRunnerService,
    NotificationRepository,
  ],
})
export class CronjobModule {}
