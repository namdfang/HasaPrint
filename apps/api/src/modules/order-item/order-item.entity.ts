import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { LineItem } from 'shared';
import {
  getObjectValues,
  LineItemStatus,
  OrderReviewStatus,
  PrintSide,
  PrintType,
  ProductShippingMethod,
} from 'shared';

import type { OrderDocument } from '../order/order.entity';
import type { ProductDocument } from '../product/product.entity';
import type { ProductVariantDocument } from '../product-variant/product-variant.entity';
import type { ProviderDocument } from '../provider/provider.entity';
import type { ImageDocument } from '../upload/image.entity';

@DatabaseEntity({ collection: 'lineItems' })
export class LineItemEntity extends DatabaseEntityAbstract {
  @Prop({
    // required: true,
    ref: 'OrderEntity',
  })
  orderId: string;

  @Prop({
    required: true,
    ref: 'UserEntity',
  })
  userId: string;

  @Prop({
    required: true,
    ref: 'ProductEntity',
  })
  productId: string;

  @Prop({
    required: true,
    ref: 'ProductVariantEntity',
  })
  variantId: string;

  // FIXME: need to manual DB update
  @Prop({
    type: String,
    // enum: getObjectValues(ProviderCode),
  })
  providerCode?: string;

  @Prop({
    unique: true,
    required: true,
  })
  barcode: string; // ORDER_ID--1/2--White/S/Shirt

  @Prop({
    required: true,
  })
  quantity: number;

  @Prop({
    required: true,
    index: true,
    type: String,
    enum: LineItemStatus,
    default: LineItemStatus.Created,
  })
  status: LineItemStatus;

  // Soát đơn (proofing) — kết quả soát cho riêng item này. Tổng hợp lên order.reviewStatus.
  @Prop({
    index: true,
    type: String,
    enum: getObjectValues(OrderReviewStatus),
    default: OrderReviewStatus.Pending,
  })
  reviewStatus?: OrderReviewStatus;

  @Prop({ ref: 'UserEntity' })
  reviewedById?: string;

  @Prop()
  reviewedAt?: Date;

  @Prop()
  reviewNote?: string;

  @Prop({
    ref: 'ImageEntity',
  })
  frontArtworkId?: string;

  @Prop({
    ref: 'ImageEntity',
  })
  backArtworkId?: string;

  @Prop({
    ref: 'ImageEntity',
  })
  leftArtworkId?: string;

  @Prop({
    ref: 'ImageEntity',
  })
  rightArtworkId?: string;

  @Prop({
    ref: 'ImageEntity',
  })
  collarArtworkId?: string;

  @Prop({
    ref: 'ImageEntity',
  })
  mockupIds?: string[];

  // Soát đơn: bản in print-ready đã Thay thế cho từng mặt (Front/Back/Left/Right/Collar -> imageId, storage local).
  // Artwork gốc ở các field trên GIỮ NGUYÊN — bản in chỉ để đẩy sang hệ thống ngoài, không thay ảnh hiển thị.
  @Prop({ type: Object })
  printReadyImageIds?: Record<string, string>;

  // Soát đơn: override phần "gốc" của tên file đẩy hệ thống ngoài (mặc định tự tính từ barcode) — set khi admin
  // bấm Refresh (random mới) hoặc Sửa tên tay (vd orbit báo trùng/lỗi tên). Có giá trị -> mọi mặt design + mockup
  // của item CÙNG đổi theo (base + hậu tố FRONT/BACK/.../MU) cho lượt đẩy kế tiếp.
  @Prop()
  remoteNameBase?: string;

  @Prop({
    required: true,
  })
  basePrice: number;

  @Prop()
  providerPrice?: number;

  @Prop()
  subTotal: number;

  @Prop()
  total: number;

  @Prop()
  shippingFee?: number;

  @Prop()
  extraItemFee?: number;

  @Prop()
  expeditedFee?: number;

  @Prop()
  sellerNote?: string;

  @Prop()
  systemNote?: string;

  @Prop({
    required: true,
  })
  productTitle: string;

  @Prop({
    required: true,
  })
  productCode: string;

  @Prop({
    required: true,
  })
  variantCode: string;

  @Prop({
    required: true,
  })
  optionNames: string[];

  @Prop({
    required: true,
  })
  options: string[];

  @Prop({ required: true })
  variantLabel: string;

  @Prop()
  variantSku?: string; // SKU public (hiển thị cho user)

  @Prop()
  providerSku?: string; // factory SKU (ẩn, gửi provider fulfill)

  // Trục tách khỏi variant (variant chỉ còn Color × Size) + snapshot delta giá
  @Prop({ type: String, enum: getObjectValues(PrintSide) })
  printSide?: PrintSide;

  @Prop({ type: String, enum: getObjectValues(PrintType) })
  printType?: PrintType;

  @Prop({ type: String, enum: getObjectValues(ProductShippingMethod) })
  shippingMethod?: ProductShippingMethod;

  @Prop()
  printSideDelta?: number;

  @Prop()
  printTypeDelta?: number;

  @Prop()
  providerDesignSku?: string;

  @Prop()
  extVariantSku?: string;

  @Prop()
  extProductSku?: string;

  @Prop()
  extProductTitle?: string;

  @Prop()
  index?: number;

  // For provider
  @Prop()
  providerOptionalSku?: string;

  // Partner API tagging — denormalized from parent order for fast filter
  @Prop({ type: String, enum: ['test', 'live'] })
  partnerEnv?: 'test' | 'live';
}

assertSameType<LineItem, LineItemEntity>();
assertSameType<LineItemEntity, LineItem>();

export const LineItemSchema = SchemaFactory.createForClass(LineItemEntity);
LineItemSchema.virtual('order', {
  ref: 'OrderEntity',
  localField: 'orderId',
  foreignField: '_id',
  justOne: true,
});

LineItemSchema.virtual('product', {
  ref: 'ProductEntity',
  localField: 'productId',
  foreignField: '_id',
  justOne: true,
});

LineItemSchema.virtual('variant', {
  ref: 'ProductVariantEntity',
  localField: 'variantId',
  foreignField: '_id',
  justOne: true,
});

LineItemSchema.virtual('frontArtwork', {
  ref: 'ImageEntity',
  localField: 'frontArtworkId',
  foreignField: '_id',
  justOne: true,
});

LineItemSchema.virtual('backArtwork', {
  ref: 'ImageEntity',
  localField: 'backArtworkId',
  foreignField: '_id',
  justOne: true,
});

LineItemSchema.virtual('leftArtwork', {
  ref: 'ImageEntity',
  localField: 'leftArtworkId',
  foreignField: '_id',
  justOne: true,
});

LineItemSchema.virtual('rightArtwork', {
  ref: 'ImageEntity',
  localField: 'rightArtworkId',
  foreignField: '_id',
  justOne: true,
});

LineItemSchema.virtual('collarArtwork', {
  ref: 'ImageEntity',
  localField: 'collarArtworkId',
  foreignField: '_id',
  justOne: true,
});

LineItemSchema.virtual('mockups', {
  ref: 'ImageEntity',
  localField: 'mockupIds',
  foreignField: '_id',
});

LineItemSchema.virtual('provider', {
  ref: 'ProviderEntity',
  localField: 'providerCode',
  foreignField: 'code',
  justOne: true,
});

export type LineItemDocument = HydratedDocument<LineItemEntity> & {
  order?: OrderDocument;
  product?: ProductDocument;
  variant?: ProductVariantDocument;
  frontArtwork?: ImageDocument;
  backArtwork?: ImageDocument;
  leftArtwork?: ImageDocument;
  rightArtwork?: ImageDocument;
  collarArtwork?: ImageDocument;
  mockups?: ImageDocument[];
  provider?: ProviderDocument;
};
