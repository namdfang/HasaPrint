import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { UserEntity, UserSchema } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { StoreController } from './store.controller';
import { StoreEntity, StoreSchema } from './store.entity';
import { StoreRepository } from './store.repository';
import { StoreService } from './store.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: StoreEntity.name,
        schema: StoreSchema,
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
        name: NotificationEntity.name,
        schema: NotificationSchema,
      },
    ]),
  ],
  controllers: [StoreController],
  providers: [StoreService, StoreRepository, UserRepository, NotificationRepository],
  exports: [StoreService],
})
export class StoreModule {}
