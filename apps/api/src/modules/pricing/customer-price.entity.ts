import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import { ID_LENGTH } from 'shared';

import type { UserDocument } from '../user/user.entity';
import type { ProductDocument } from '../product/product.entity';
import type { ProductVariantDocument } from '../product-variant/product-variant.entity';
import type { ProviderDocument } from '../provider/provider.entity';

@DatabaseEntity({ collection: 'customer_prices' })
export class CustomerPriceEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'UserEntity', index: true })
  userId: string;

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

  @Prop({ trim: true })
  note?: string;
}

export const CustomerPriceSchema = SchemaFactory.createForClass(CustomerPriceEntity);

CustomerPriceSchema.index({ userId: 1, variantId: 1 }, { unique: true });
CustomerPriceSchema.index({ userId: 1, productId: 1 });
CustomerPriceSchema.index({ variantId: 1 });

CustomerPriceSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

CustomerPriceSchema.virtual('variant', {
  ref: 'ProductVariantEntity',
  localField: 'variantId',
  foreignField: '_id',
  justOne: true,
});

CustomerPriceSchema.virtual('product', {
  ref: 'ProductEntity',
  localField: 'productId',
  foreignField: '_id',
  justOne: true,
});

CustomerPriceSchema.virtual('provider', {
  ref: 'ProviderEntity',
  localField: 'providerId',
  foreignField: '_id',
  justOne: true,
});

export type CustomerPriceDocument = HydratedDocument<CustomerPriceEntity> & {
  user?: UserDocument;
  variant?: ProductVariantDocument;
  product?: ProductDocument;
  provider?: ProviderDocument;
};
