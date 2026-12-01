import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { DepartmentEntity, DepartmentSchema } from '../departments/department.entity';
import { DepartmentRepository } from '../departments/department.repository';
import { FileEntity, FileSchema } from '../file/file.entity';
import { FileRepository } from '../file/file.repository';
import { MailModule } from '../mail/mail.module';
import { ProviderEntity, ProviderSchema } from '../provider/provider.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { TrackingEntity, TrackingSchema } from '../tracking/tracking.entity';
import { TrackingRepository } from '../tracking/tracking.repository';
import { TrackingService } from '../tracking/tracking.service';
import { TransactionModule } from '../transaction/transaction.module';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UniqueImageEntity, UniqueImageSchema } from '../upload/unique-image.entity';
import { UniqueImageRepository } from '../upload/unique-image.repository';
import { UploadService } from '../upload/upload.service';
import { UserEntity, UserSchema } from '../user/user.entity';
import { BullMQProcessor } from './bullmq.processor';
import { BullMQService } from './bullmq.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: TrackingEntity.name,
        schema: TrackingSchema,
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
        name: UserEntity.name,
        schema: UserSchema,
      },
    ]),
    BullModule.registerQueue({
      name: 'refresh-queue',
    }),
    MongooseModule.forFeature([
      {
        name: DepartmentEntity.name,
        schema: DepartmentSchema,
      },
    ]),
    TransactionModule,
    MailModule,
  ],
  providers: [
    BullMQProcessor,
    BullMQService,
    TrackingService,
    TrackingRepository,
    ProviderRepository,
    UploadService,
    ImageRepository,
    UniqueImageRepository,
    FileRepository,
    DepartmentRepository,
  ],
})
export class BullMQModule {}
