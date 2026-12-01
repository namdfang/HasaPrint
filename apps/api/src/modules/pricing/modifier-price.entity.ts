import { Prop, raw, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { ModifierOverride, ModifierScope } from 'shared';
import { ID_LENGTH } from 'shared';

import type { ProductDocument } from '../product/product.entity';

@DatabaseEntity({ collection: 'modifier_prices' })
export class ModifierPriceEntity extends DatabaseEntityAbstract {
  // 'customer' → ownerId là userId; 'group' → ownerId là priceGroupId.
  @Prop({ required: true, type: String, enum: ['customer', 'group'], index: true })
  scope: ModifierScope;

  @Prop({ required: true, type: String, length: ID_LENGTH, index: true })
  ownerId: string;

  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'ProductEntity', index: true })
  productId: string;

  // Mirror Product.modifiers — chỉ chứa name được override.
  @Prop({
    _id: false,
    type: raw({
      printSide: [{ _id: false, name: String, priceDelta: Number }],
      printType: [{ _id: false, name: String, priceDelta: Number }],
      shippingMethod: [{ _id: false, name: String, shippingFee: Number, extraItemFee: Number }],
    }),
  })
  modifiers: ModifierOverride;
}

export const ModifierPriceSchema = SchemaFactory.createForClass(ModifierPriceEntity);

ModifierPriceSchema.index({ scope: 1, ownerId: 1, productId: 1 }, { unique: true });

ModifierPriceSchema.virtual('product', {
  ref: 'ProductEntity',
  localField: 'productId',
  foreignField: '_id',
  justOne: true,
});

export type ModifierPriceDocument = HydratedDocument<ModifierPriceEntity> & {
  product?: ProductDocument;
};
