import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UserEntity, UserSchema } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { FolderController } from './folder.controller';
import { FolderEntity, FolderSchema } from './folder.entity';
import { FolderRepository } from './folder.repository';
import { FolderService } from './folder.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ImageEntity.name, schema: ImageSchema },
      { name: FolderEntity.name, schema: FolderSchema },
      { name: UserEntity.name, schema: UserSchema },
      { name: NotificationEntity.name, schema: NotificationSchema },
    ]),
  ],
  controllers: [FolderController],
  exports: [FolderService],
  providers: [FolderService, ImageRepository, FolderRepository, UserRepository, NotificationRepository],
})
export class FolderModule {}
