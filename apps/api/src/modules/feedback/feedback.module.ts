import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UserEntity, UserSchema } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { FeedbackController } from './feedback.controller';
import { FeedbackEntity, FeedbackSchema } from './feedback.entity';
import { FeedbackRepository } from './feedback.repository';
import { FeedbackService } from './feedback.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: FeedbackEntity.name, schema: FeedbackSchema },
      { name: UserEntity.name, schema: UserSchema },
      { name: ImageEntity.name, schema: ImageSchema },
    ]),
  ],
  controllers: [FeedbackController],
  providers: [FeedbackService, FeedbackRepository, UserRepository, ImageRepository],
  exports: [FeedbackService],
})
export class FeedbackModule {}
