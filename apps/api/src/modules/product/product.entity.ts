import { Prop, raw, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import type { Product, ProductAttribute, ProductFactoryInfo, ProductModifiers, ProductProvider } from 'shared';
import { ArtworkRequirements, getObjectValues, ID_LENGTH, ProductType, Status, TierDiscounts } from 'shared';

import type { CategoryDocument } from '../category/category.entity';
import type { ProductVariantDocument } from '../product-variant/product-variant.entity';
import type { ImageDocument } from '../upload/image.entity';
import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'products' })
export class ProductEntity extends DatabaseEntityAbstract {
  @Prop({
    required: true,
    trim: true,
    index: true,
  })
  title: string;

  @Prop({
    required: true,
    trim: true,
    unique: true,
    uppercase: true,
  })
  code: string;

  // @Prop({
  //   required: true,
  //   trim: true,
  //   unique: true,
  //   uppercase: true,
  // })
  // sku: string;

  @Prop({
    required: true,
    index: true,
    type: String,
    enum: getObjectValues(Status),
    default: Status.Inactive,
  })
  status: Status;

  @Prop()
  description: string;

  @Prop()
  sizeGuide?: string;

  @Prop()
  printGuide?: string;

  @Prop()
  importantNotes?: string;

  @Prop()
  saleMaterials?: string;

  @Prop()
  warehouseInfo?: string;

  @Prop({
    type: String,
    ref: 'CategoryEntity',
  })
  categoryId: string;

  @Prop({
    required: true,
    type: Number,
  })
  minPrice: number;

  @Prop({
    required: true,
    type: Number,
  })
  maxPrice: number;

  @Prop({
    required: true,
    type: [String],
    ref: 'ImageEntity',
  })
  imageIds: string[];

  @Prop({
    required: true,
  })
  productionTimeStart: number;

  @Prop({
    required: true,
  })
  productionTimeEnd: number;

  @Prop({})
  isHidden?: boolean;

  @Prop({ type: Boolean, default: false })
  isBestseller?: boolean;

  @Prop({
    required: true,
  })
  shippingTimeStart: number;

  @Prop({
    required: true,
  })
  shippingTimeEnd: number;

  @Prop({
    required: true,
  })
  shippingFee: number;

  @Prop()
  extraItemFee?: number;

  @Prop({
    required: true,
    default: 0.5,
  })
  labelFee: number;

  @Prop({
    required: true,
  })
  handlingFee: number;

  @Prop()
  localShippingFee?: number;

  @Prop()
  note?: string;

  @Prop({
    type: [String],
    default: [],
  })
  optionNames: string[];

  // @Prop({
  //   type: [String],
  //   default: [],
  //   ref: 'ProductVariantEntity',
  // })
  // variantIds?: string[];

  // @Prop({ required: true })
  // variantCount: number;

  @Prop({
    required: true,
    _id: false,
    type: raw([
      {
        providerId: {
          required: true,
          type: String,
          index: true,
        },
        variantIds: [String],
        variantSummary: [Number],
        variantCount: Number,
      },
    ]),
  })
  providers: ProductProvider[];

  @Prop({ required: true })
  country: string;

  @Prop()
  brand?: string;

  @Prop()
  brandSku?: string;

  @Prop({
    type: String,
    enum: getObjectValues(ProductType),
  })
  productType?: ProductType;

  @Prop({
    trim: true,
    uppercase: true,
    index: true,
  })
  typeCode?: string;

  // Print Side / Type Print / Shipping Method tách khỏi variant → modifier cấp product
  @Prop({
    _id: false,
    type: raw({
      printSide: [{ _id: false, name: String, priceDelta: Number }],
      printType: [{ _id: false, name: String, priceDelta: Number }],
      shippingMethod: [{ _id: false, name: String, shippingFee: Number, extraItemFee: Number }],
    }),
  })
  modifiers?: ProductModifiers;

  // Sản phẩm nhiều xưởng (trục Factory): mã + bang, tỷ lệ gửi hàng trong 24h — hiện ở trang chi tiết
  @Prop({
    _id: false,
    type: raw([{ _id: false, name: String, rate24h: Number, productionDays: String, shipFrom: String }]),
  })
  factoryInfo?: ProductFactoryInfo[];

  @Prop({
    _id: false,
    type: raw([
      {
        name: String,
        values: [String],
      },
    ]),
  })
  attributes?: ProductAttribute[];

  @Prop({
    type: [String],
  })
  printOptions?: string[];

  @Prop()
  hasPrintOptionsPrice?: boolean;

  @Prop({
    _id: false,
    type: raw({
      dpi: Number,
    }),
  })
  artworkRequirements?: ArtworkRequirements;

  @Prop({
    _id: false,
    type: raw([
      {
        name: String, // Tier
        price: Number,
      },
    ]),
  })
  tierDiscounts?: TierDiscounts;

  @Prop()
  hasTierPrices?: boolean;

  @Prop({
    required: true,
    length: ID_LENGTH,
    ref: 'UserEntity',
  })
  createdById: string;

  @Prop({
    length: ID_LENGTH,
    ref: 'UserEntity',
  })
  sellerId?: string;

  @Prop({
    required: true,
    length: ID_LENGTH,
    ref: 'UserEntity',
  })
  updatedById: string;
}

assertSameType<Product, ProductEntity>();
assertSameType<ProductEntity, Product>();

export const ProductSchema = SchemaFactory.createForClass(ProductEntity);
ProductSchema.virtual('category', {
  ref: 'CategoryEntity',
  localField: 'categoryId',
  foreignField: '_id',
  justOne: true,
});

ProductSchema.virtual('images', {
  ref: 'ImageEntity',
  localField: 'imageIds',
  foreignField: '_id',
});

ProductSchema.virtual('variants', {
  ref: 'ProductVariantEntity',
  localField: 'variantIds',
  foreignField: '_id',
});

ProductSchema.virtual('createdBy', {
  ref: 'UserEntity',
  localField: 'createdById',
  foreignField: '_id',
  justOne: true,
});

ProductSchema.virtual('updatedBy', {
  ref: 'UserEntity',
  localField: 'updatedById',
  foreignField: '_id',
  justOne: true,
});

ProductSchema.virtual('seller', {
  ref: 'UserEntity',
  localField: 'sellerId',
  foreignField: '_id',
  justOne: true,
});

export type ProductDocument = HydratedDocument<ProductEntity> & {
  variants?: ProductVariantDocument[];
  images?: ImageDocument[];
  category?: CategoryDocument;
  createdBy?: UserDocument;
  updatedBy?: UserDocument;
};
