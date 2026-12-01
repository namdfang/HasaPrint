import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { OrderEntity, OrderSchema } from '../order/order.entity';
import { UserEntity, UserSchema } from '../user/user.entity';
import { ProviderOrderController } from './provider-order.controller';
import { ProviderOrderEntity, ProviderOrderSchema } from './provider-order.entity';
import { ProviderOrderRepository } from './provider-order.repository';
import { ProviderOrderService } from './provider-order.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: ProviderOrderEntity.name,
        schema: ProviderOrderSchema,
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
        name: OrderEntity.name,
        schema: OrderSchema,
      },
    ]),
  ],
  controllers: [ProviderOrderController],
  providers: [ProviderOrderService, ProviderOrderRepository],
  exports: [ProviderOrderService],
})
export class ProviderOrderModule {}
