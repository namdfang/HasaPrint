import { Prop, raw, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { ProductAttribute, ProductVariant } from 'shared';
import { getObjectValues, ID_LENGTH, Status } from 'shared';

import type { ProductDocument } from '../product/product.entity';
import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'productVariants' })
export class ProductVariantEntity extends DatabaseEntityAbstract {
  @Prop({
    length: ID_LENGTH,
    required: true,
    ref: 'ProductEntity',
  })
  productId: string;

  @Prop({
    required: true,
    // index: true,
  })
  providerId: string;

  @Prop({
    trim: true,
  })
  title?: string;

  @Prop({
    required: true,
    unique: true,
  })
  code: string;

  @Prop()
  description?: string;

  @Prop({
    type: Number,
    default: null,
  })
  quantity: number | null;

  @Prop({
    type: Number,
  })
  stockQuantity?: number;

  @Prop({
    required: true,
  })
  price: number;

  @Prop({
    // required: true,
  })
  providerPrice?: number;

  @Prop({
    required: true,
    default: 0,
  })
  shippingFee: number;

  @Prop()
  extraItemFee?: number;

  @Prop()
  weight?: number;

  @Prop({
    required: true,
  })
  baseCost: number;

  @Prop({
    // required: true,
    // unique: true,
    // uppercase: true,
  })
  sku?: string;

  @Prop()
  providerSku?: string;

  // SKU cũ trước khi đổi sang SKU public mới (scripts/regen-public-sku.js) — import đơn vẫn nhận
  @Prop({ index: true })
  legacySku?: string;

  @Prop({
    required: true,
  })
  options: string[];

  // Giá trị hash sha1 của các phần tử trong options sau khi đã sort theo alphabet và ngăn cách bởi dấu "|"
  @Prop()
  hash?: string;

  @Prop({
    type: String,
    enum: getObjectValues(Status),
    default: Status.Active,
  })
  status: Status;

  @Prop()
  note?: string;

  @Prop({
    _id: false,
    type: raw({
      name: String,
      values: [String],
    }),
  })
  attributes?: ProductAttribute[];

  @Prop({
    required: true,
    length: ID_LENGTH,
    ref: 'UserEntity',
  })
  createdById: string;

  @Prop({
    required: true,
    length: ID_LENGTH,
    ref: 'UserEntity',
  })
  updatedById: string;
}

assertSameType<ProductVariant, ProductVariantEntity>();
assertSameType<ProductVariantEntity, ProductVariant>();

export const ProductVariantsSchema = SchemaFactory.createForClass(ProductVariantEntity);
// ProductVariantsSchema.index({ providerId: 1, sku: 1 }, { unique: true });
ProductVariantsSchema.virtual('createdBy', {
  ref: 'UserEntity',
  localField: 'createdById',
  foreignField: '_id',
  justOne: true,
});

ProductVariantsSchema.virtual('updatedBy', {
  ref: 'UserEntity',
  localField: 'updatedById',
  foreignField: '_id',
  justOne: true,
});

ProductVariantsSchema.virtual('provider', {
  ref: 'ProviderEntity',
  localField: 'providerId',
  foreignField: '_id',
  justOne: true,
});

ProductVariantsSchema.virtual('product', {
  ref: 'ProductEntity',
  localField: 'productId',
  foreignField: '_id',
  justOne: true,
});

export type ProductVariantDocument = HydratedDocument<ProductVariantEntity> & {
  createdBy?: UserDocument;
  updatedBy?: UserDocument;
  product?: ProductDocument;
};
