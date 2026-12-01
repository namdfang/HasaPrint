import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UserEntity, UserSchema } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { ArtworkController } from './artwork.controller';
import { ArtworkService } from './artwork.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: ImageEntity.name, schema: ImageSchema }]),
    MongooseModule.forFeature([{ name: UserEntity.name, schema: UserSchema }]),
    MongooseModule.forFeature([{ name: NotificationEntity.name, schema: NotificationSchema }]),
  ],
  controllers: [ArtworkController],
  exports: [ArtworkService],
  providers: [ArtworkService, ImageRepository, UserRepository, NotificationRepository],
})
export class ArtworkModule {}
