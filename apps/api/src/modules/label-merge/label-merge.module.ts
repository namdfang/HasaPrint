import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { FileEntity, FileSchema } from '../file/file.entity';
import { FileRepository } from '../file/file.repository';
import { OrderEntity, OrderSchema } from '../order/order.entity';
import { OrderRepository } from '../order/order.repository';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UniqueImageEntity, UniqueImageSchema } from '../upload/unique-image.entity';
import { UniqueImageRepository } from '../upload/unique-image.repository';
import { UploadService } from '../upload/upload.service';
import { UserEntity, UserSchema } from '../user/user.entity';
import { LabelMergeConsumer } from './label-merge.consumer';
import { LabelMergeController } from './label-merge.controller';
import { LabelMergeEntity, LabelMergeSchema } from './label-merge.entity';
import { LabelMergeRepository } from './label-merge.repository';
import { LabelMergeService } from './label-merge.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: LabelMergeEntity.name, schema: LabelMergeSchema },
      { name: OrderEntity.name, schema: OrderSchema },
      { name: UserEntity.name, schema: UserSchema },
      { name: FileEntity.name, schema: FileSchema },
      { name: ImageEntity.name, schema: ImageSchema },
      { name: UniqueImageEntity.name, schema: UniqueImageSchema },
    ]),
  ],
  controllers: [LabelMergeController],
  providers: [
    LabelMergeRepository,
    LabelMergeService,
    LabelMergeConsumer,
    OrderRepository,
    UploadService,
    FileRepository,
    ImageRepository,
    UniqueImageRepository,
  ],
  exports: [LabelMergeService],
})
export class LabelMergeModule {}
