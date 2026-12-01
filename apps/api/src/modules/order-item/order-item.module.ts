import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { OrderEntity, OrderSchema } from '../order/order.entity';
import { OrderRepository } from '../order/order.repository';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { UploadModule } from '../upload/upload.module';
import { LineItemController } from './order-item.controller';
import { LineItemEntity, LineItemSchema } from './order-item.entity';
import { LineItemRepository } from './order-item.repository';
import { LineItemService } from './order-item.service';
@Module({
  imports: [
    UploadModule,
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
        name: ImageEntity.name,
        schema: ImageSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: NotificationEntity.name,
        schema: NotificationSchema,
      },
    ]),
  ],
  controllers: [LineItemController],
  providers: [LineItemService, OrderRepository, LineItemRepository, NotificationRepository],
  exports: [LineItemService],
})
export class LineItemModule {}
