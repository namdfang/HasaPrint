import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import { ID_LENGTH } from 'shared';

import type { ProductDocument } from '../product/product.entity';
import type { ProductVariantDocument } from '../product-variant/product-variant.entity';
import type { ProviderDocument } from '../provider/provider.entity';

@DatabaseEntity({ collection: 'price_group_items' })
export class PriceGroupItemEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'PriceGroupEntity', index: true })
  priceGroupId: string;

  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'ProductVariantEntity', index: true })
  variantId: string;

  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'ProductEntity', index: true })
  productId: string;

  @Prop({ type: String, length: ID_LENGTH, ref: 'ProviderEntity', index: true })
  providerId?: string;

  @Prop({ required: true, type: Number })
  price: number;

  @Prop({ type: Number })
  shippingFee?: number;

  @Prop({ type: Number })
  extraItemFee?: number;
}

export const PriceGroupItemSchema = SchemaFactory.createForClass(PriceGroupItemEntity);

PriceGroupItemSchema.index({ priceGroupId: 1, variantId: 1 }, { unique: true });
PriceGroupItemSchema.index({ priceGroupId: 1, productId: 1 });

PriceGroupItemSchema.virtual('variant', {
  ref: 'ProductVariantEntity',
  localField: 'variantId',
  foreignField: '_id',
  justOne: true,
});

PriceGroupItemSchema.virtual('product', {
  ref: 'ProductEntity',
  localField: 'productId',
  foreignField: '_id',
  justOne: true,
});

PriceGroupItemSchema.virtual('provider', {
  ref: 'ProviderEntity',
  localField: 'providerId',
  foreignField: '_id',
  justOne: true,
});

export type PriceGroupItemDocument = HydratedDocument<PriceGroupItemEntity> & {
  variant?: ProductVariantDocument;
  product?: ProductDocument;
  provider?: ProviderDocument;
};
