import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { DropShipLineItem } from 'shared';

import type { DropShipOrderDocument } from '../dropship-order/dropship-order.entity';

@DatabaseEntity({ collection: 'dropshipOrderItems' })
export class DropShipLineItemEntity extends DatabaseEntityAbstract {
  @Prop({
    // required: true,
    index: true,
    ref: 'DropShipOrderEntity',
  })
  orderId: string;

  @Prop({
    required: true,
    ref: 'UserEntity',
  })
  userId: string;

  @Prop({
    required: true,
  })
  quantity: number;

  @Prop()
  sellerNote?: string;

  @Prop()
  externalLink?: string;

  @Prop()
  imageLink: string;

  @Prop()
  sku?: string;

  @Prop()
  title?: string;

  @Prop()
  color: string;

  @Prop()
  size: string;

  @Prop()
  variant: string;

  @Prop()
  weight: number;

  @Prop()
  dimensions?: string;

  @Prop()
  productPrice: number;

  @Prop()
  baseCost: number;

  @Prop()
  shipFee: number;

  @Prop()
  barcode?: string;

  @Prop()
  localTracking?: string;

  @Prop()
  cnyPrice?: number;

  @Prop()
  purchaseOrderIds?: string[];

  @Prop()
  purchaseAccount?: string;
}

assertSameType<DropShipLineItem, DropShipLineItemEntity>();
assertSameType<DropShipLineItemEntity, DropShipLineItem>();

export const DropShipLineItemSchema = SchemaFactory.createForClass(DropShipLineItemEntity);

DropShipLineItemSchema.virtual('order', {
  ref: 'DropShipOrderEntity',
  localField: 'orderId',
  foreignField: '_id',
  justOne: true,
});

DropShipLineItemSchema.index({ variant: 1 }, { unique: true });

export type DropShipLineItemDocument = HydratedDocument<DropShipLineItemEntity> & {
  order?: DropShipOrderDocument;
};
