import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { DropShipOrderEntity, DropShipOrderSchema } from '../dropship-order/dropship-order.entity';
import { DropShipOrderRepository } from '../dropship-order/dropship-order.repository';
import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { UploadModule } from '../upload/upload.module';
import { DropShipLineItemController } from './dropship-order-item.controller';
import { DropShipLineItemEntity, DropShipLineItemSchema } from './dropship-order-item.entity';
import { DropShipLineItemRepository } from './dropship-order-item.repository';
import { DropShipLineItemService } from './dropship-order-item.service';
@Module({
  imports: [
    UploadModule,
    MongooseModule.forFeature([
      {
        name: DropShipOrderEntity.name,
        schema: DropShipOrderSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: DropShipLineItemEntity.name,
        schema: DropShipLineItemSchema,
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
  controllers: [DropShipLineItemController],
  providers: [DropShipLineItemService, DropShipOrderRepository, DropShipLineItemRepository, NotificationRepository],
  exports: [DropShipLineItemService, DropShipLineItemRepository],
})
export class DropShipLineItemModule {}
