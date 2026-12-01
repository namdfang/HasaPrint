import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { ProviderOrder } from 'shared';
import { getObjectValues, ProviderOrderStatus, Status } from 'shared';

@DatabaseEntity({ collection: 'providerOrders' })
export class ProviderOrderEntity extends DatabaseEntityAbstract {
  @Prop({
    required: true,
    ref: 'OrderEntity',
  })
  orderId: string;

  @Prop({
    required: true,
    trim: true,
    index: true,
  })
  providerOrderId: string;

  @Prop()
  otherOrderId?: string;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(ProviderOrderStatus),
    default: Status.Active,
  })
  orderStatus: ProviderOrderStatus;

  status: Status;

  @Prop({
    required: true,
    ref: 'UserEntity',
  })
  userId: string;

  @Prop({
    type: Date,
  })
  lastFetchedAt?: Date;

  @Prop({
    _id: false,
    type: Object,
  })
  meta?: Record<string, unknown>;
}

assertSameType<ProviderOrder, ProviderOrderEntity>();
assertSameType<ProviderOrderEntity, ProviderOrder>();

export const ProviderOrderSchema = SchemaFactory.createForClass(ProviderOrderEntity);
ProviderOrderSchema.index({ name: 1 }, { unique: true });

ProviderOrderSchema.virtual('user', {
  ref: 'OrderEntity',
  localField: 'orderId',
  foreignField: '_id',
  justOne: true,
});

ProviderOrderSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

export type ProviderOrderDocument = HydratedDocument<ProviderOrderEntity>;
