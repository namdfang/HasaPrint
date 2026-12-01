import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { UploadModule } from '@/modules/upload/upload.module';

import { CounterModule } from '../counter/counter.module';
import { DropShipLineItemEntity, DropShipLineItemSchema } from '../dropship-order-item/dropship-order-item.entity';
import { DropShipLineItemModule } from '../dropship-order-item/dropship-order-item.module';
import { ProviderModule } from '../provider/provider.module';
import { TransactionModule } from '../transaction/transaction.module';
import { UserModule } from '../user/user.module';
import { DropShipOrderController } from './dropship-order.controller';
import { DropShipOrderEntity, DropShipOrderSchema } from './dropship-order.entity';
import { DropShipOrderRepository } from './dropship-order.repository';
import { DropShipOrderService } from './dropship-order.service';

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
    TransactionModule,
    ProviderModule,
    UserModule,
    DropShipLineItemModule,
    CounterModule,
    UploadModule,
  ],
  controllers: [DropShipOrderController],
  providers: [DropShipOrderService, DropShipOrderRepository],
  exports: [DropShipOrderService, DropShipOrderRepository],
})
export class DropShipOrderModule {}
