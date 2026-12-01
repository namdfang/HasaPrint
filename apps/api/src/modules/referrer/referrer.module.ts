import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ActionEntity, ActionSchema } from '../actions/action.entity';
import { ActionRepository } from '../actions/action.repository';
import { ContentEntity, ContentSchema } from '../content/content.entity';
import { ContentRepository } from '../content/content.repository';
import { CounterEntity, CounterSchema } from '../counter/counter.entity';
import { CounterModule } from '../counter/counter.module';
import { CustomRoleEntity, CustomRoleSchema } from '../custom-role/custom-role.entity';
import { CustomRoleRepository } from '../custom-role/custom-role.repository';
import { DepartmentEntity, DepartmentSchema } from '../departments/department.entity';
import { DepartmentRepository } from '../departments/department.repository';
import { DropShipOrderEntity, DropShipOrderSchema } from '../dropship-order/dropship-order.entity';
import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { NotificationService } from '../notifications/notification.service';
import { OrderEntity, OrderSchema } from '../order/order.entity';
import { PermissionEntity, PermissionSchema } from '../permission/permission.entity';
import { ProviderEntity, ProviderSchema } from '../provider/provider.entity';
import { ProviderRepository } from '../provider/provider.repository';
import { RoleEntity, RoleSchema } from '../role/role.entity';
import { RoleRepository } from '../role/role.repository';
import { StoreEntity, StoreSchema } from '../store/store.entity';
import { StoreRepository } from '../store/store.repository';
import { StoreService } from '../store/store.service';
import { NotificationConsumer } from '../user/notification.consumer';
import { UserEntity, UserSchema } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';
import { UserService } from '../user/user.service';
import { UserLogEntity, UserLogSchema } from '../user/user-log.entity';
import { UserLogRepository } from '../user/user-log.repository';
import { ReferrerController } from './referrer.controller';
import { ReferrerService } from './referrer.service';

@Module({
  imports: [
    CounterModule,
    MongooseModule.forFeature([{ name: UserEntity.name, schema: UserSchema }]),
    MongooseModule.forFeature([{ name: CounterEntity.name, schema: CounterSchema }]),
    MongooseModule.forFeature([
      {
        name: RoleEntity.name,
        schema: RoleSchema,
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
        name: PermissionEntity.name,
        schema: PermissionSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: StoreEntity.name,
        schema: StoreSchema,
      },
    ]),
    MongooseModule.forFeature([{ name: ProviderEntity.name, schema: ProviderSchema }]),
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
        name: ActionEntity.name,
        schema: ActionSchema,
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
        name: OrderEntity.name,
        schema: OrderSchema,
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
        name: UserLogEntity.name,
        schema: UserLogSchema,
      },
    ]),
  ],
  controllers: [ReferrerController],
  exports: [ReferrerService],
  providers: [
    ReferrerService,
    UserService,
    UserRepository,
    RoleRepository,
    CustomRoleRepository,
    StoreService,
    StoreRepository,
    NotificationConsumer,
    ProviderRepository,
    NotificationRepository,
    NotificationService,
    ContentRepository,
    UserRepository,
    ActionRepository,
    DepartmentRepository,
    UserLogRepository,
  ],
})
export class ReferrerModule {}
