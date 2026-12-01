import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { StockLineItem } from 'shared';

import type { StockOrderDocument } from '../stock-order/stock-order.entity';

@DatabaseEntity({ collection: 'stockOrderItems' })
export class StockLineItemEntity extends DatabaseEntityAbstract {
  @Prop({
    // required: true,
    ref: 'StockOrderEntity',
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
}

assertSameType<StockLineItem, StockLineItemEntity>();
assertSameType<StockLineItemEntity, StockLineItem>();

export const StockLineItemSchema = SchemaFactory.createForClass(StockLineItemEntity);

StockLineItemSchema.virtual('order', {
  ref: 'StockOrderEntity',
  localField: 'orderId',
  foreignField: '_id',
  justOne: true,
});

StockLineItemSchema.index({ variant: 1 }, { unique: true });

export type StockLineItemDocument = HydratedDocument<StockLineItemEntity> & {
  order?: StockOrderDocument;
};
