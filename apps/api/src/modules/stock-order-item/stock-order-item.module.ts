import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { NotificationEntity, NotificationSchema } from '../notifications/notification.entity';
import { NotificationRepository } from '../notifications/notification.repository';
import { StockOrderEntity, StockOrderSchema } from '../stock-order/stock-order.entity';
import { StockOrderRepository } from '../stock-order/stock-order.repository';
import { ImageEntity, ImageSchema } from '../upload/image.entity';
import { UploadModule } from '../upload/upload.module';
import { StockLineItemController } from './stock-order-item.controller';
import { StockLineItemEntity, StockLineItemSchema } from './stock-order-item.entity';
import { StockLineItemRepository } from './stock-order-item.repository';
import { StockLineItemService } from './stock-order-item.service';
@Module({
  imports: [
    UploadModule,
    MongooseModule.forFeature([
      {
        name: StockOrderEntity.name,
        schema: StockOrderSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: StockLineItemEntity.name,
        schema: StockLineItemSchema,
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
  controllers: [StockLineItemController],
  providers: [StockLineItemService, StockOrderRepository, StockLineItemRepository, NotificationRepository],
  exports: [StockLineItemService, StockLineItemRepository],
})
export class StockLineItemModule {}
