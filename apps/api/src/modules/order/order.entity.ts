import { Prop, raw, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import type { Order, OrderLog } from 'shared';
import {
  DownloadStatus,
  getObjectValues,
  LabelService,
  Marketplace,
  OrderReviewStatus,
  OrderStatus,
  OrderTracking,
  OrderType,
  ProductionLine,
  ShippingAddress,
  ShippingMethod,
  ShippingStatus,
  ShippingType,
  ThirdShippingService,
  TrackingStatus,
} from 'shared';

import type { FileDocument } from '../file/file.entity';
import type { LineItemDocument } from '../order-item/order-item.entity';
import type { ProviderDocument } from '../provider/provider.entity';
import type { StoreDocument } from '../store/store.entity';
import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'orders' })
export class OrderEntity extends DatabaseEntityAbstract {
  @Prop({
    required: true,
    trim: true,
  })
  externalId: string;

  @Prop({
    required: true,
    unique: true,
  })
  code: string; // PS + userCode + counter

  @Prop({
    _id: false,
    type: raw({
      firstName: String,
      lastName: String,
      email: String,
      phone: String,
      addressLine1: String,
      addressLine2: String,
      city: String,
      zip: String,
      region: String,
      country: String,
    }),
  })
  shippingAddress?: ShippingAddress;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(ShippingMethod),
    default: ShippingMethod.Standard,
  })
  shippingMethod: ShippingMethod;

  @Prop({
    type: String,
    enum: getObjectValues(ProductionLine),
    default: ShippingMethod.Standard,
  })
  productionLine: ProductionLine;

  @Prop()
  providerOrderId?: string;

  @Prop()
  providerExternalOrderId?: string;

  @Prop()
  providerOrderId2?: string;

  @Prop()
  providerOrderStatus?: string;

  // Khi đổi sang fulfill 1 bên khác cần lưu lại provider cũ
  @Prop()
  originalProviderId?: string;

  @Prop()
  lastProviderUpdatedAt?: Date;

  @Prop({
    required: true,
    index: true,
    ref: 'ProviderEntity',
  })
  providerId: string;

  @Prop()
  providerOrderFetchedAt?: Date;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(OrderType),
    default: OrderType.Manual,
  })
  type: OrderType;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(ShippingType),
    default: ShippingType.Label,
  })
  shippingType: ShippingType;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(LabelService),
    default: LabelService.None,
  })
  labelService: LabelService;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(ThirdShippingService),
    default: ThirdShippingService.None,
  })
  thirdShippingService: ThirdShippingService;

  @Prop({
    required: false,
    ref: 'StoreEntity',
    default: '',
  })
  storeId: string;

  @Prop({
    required: true,
    ref: 'UserEntity',
  })
  userId: string;

  @Prop({
    required: true,
    index: true,
    type: String,
    enum: OrderStatus,
    default: OrderStatus.Pending,
  })
  status: OrderStatus;

  @Prop({
    required: true,
    default: 0,
    min: 0,
    max: 5,
  })
  priority: number;

  @Prop({
    required: true,
    type: String,
    enum: ShippingStatus,
    default: ShippingStatus.Pending,
  })
  shippingStatus: ShippingStatus;

  // Soát đơn (proofing) — tổng hợp từ reviewStatus của các line item. Không đụng `status`.
  @Prop({
    index: true,
    type: String,
    enum: getObjectValues(OrderReviewStatus),
    default: OrderReviewStatus.Pending,
  })
  reviewStatus?: OrderReviewStatus;

  @Prop()
  reviewedAt?: Date;

  // Đẩy design/mockup lên hệ thống fulfillment ngoài (orbit) khi đơn full "Đi đơn" — chạy nền vì upload rất chậm.
  @Prop({ index: true })
  designPushStatus?: string; // 'Uploading' | 'Done' | 'Error'

  // Tài khoản orbit của LƯỢT ĐẨY GẦN NHẤT (thiếu = 'main'). Khác tài khoản active -> trạng thái đẩy cấp đơn
  // bị ẩn khi trả về FE (coi như chưa đẩy trên tài khoản active); switch ngược lại thì hiện lại bình thường.
  @Prop()
  designPushAccount?: string;

  @Prop()
  designPushError?: string;

  // Tiến trình đang đẩy, vd "2/6 xong — đang up ABC123FRONT" (cập nhật sau mỗi file).
  @Prop()
  designPushProgress?: string;

  @Prop()
  designPushedAt?: Date;

  @Prop({
    _id: false,
    type: raw({
      trackingNumber: String,
      // carrierName: String,
      carrierCode: String,
      trackingUrl: String,
      // providerOrderUrl: String,
      shippingLabelUrl: String,
    }),
  })
  tracking?: OrderTracking;

  // random 4 ký tự cho đơn bị cancel / refund để đảm bảo không bị trùng tracking number
  @Prop()
  cancelCode?: string;

  @Prop({
    type: String,
    enum: getObjectValues(TrackingStatus),
  })
  trackingStatus?: TrackingStatus;

  @Prop()
  trackingException?: string;

  @Prop({
    default: new Date(),
  })
  lastFetchedAt?: Date;

  @Prop({
    required: true,
    _id: false,
    type: raw([
      {
        status: String,
        date: Date,
        message: String,
        statusChanged: Boolean,
        updatedById: String,
        hidden: Boolean,
        actionType: String,
      },
    ]),
  })
  logs: OrderLog[];

  @Prop({
    required: true,
    type: [{ type: String, ref: 'LineItemEntity' }],
  })
  lineItemIds: string[];

  @Prop({
    required: true,
  })
  quantity: number;

  @Prop({
    required: true,
    type: Boolean,
    default: false,
  })
  isPaid: boolean;

  @Prop({
    type: String,
    ref: 'FileEntity',
  })
  labelFileId: string | null;

  @Prop({
    required: true,
    type: String,
    enum: DownloadStatus,
  })
  downloadStatus: DownloadStatus;

  @Prop({
    type: String,
    default: null,
  })
  downloadErrors: string | null;

  @Prop({
    required: true,
  })
  subTotal: number;

  @Prop({
    required: true,
  })
  total: number;

  @Prop()
  providerTotal?: number;

  @Prop()
  labelFee?: number;

  @Prop()
  shippingFee?: number;

  @Prop()
  extraItemFee?: number;

  @Prop()
  baseCost?: number;

  @Prop()
  providerBaseCost?: number;

  @Prop()
  sellerNote?: string;

  @Prop()
  systemNote?: string;

  @Prop()
  cancelNote?: string;

  @Prop()
  refundPercentage?: number;

  @Prop()
  refundAmount?: number;

  // Số tiền giảm giá chào mừng đã trừ khi thanh toán (đơn thực trả = total - welcomeDiscount).
  @Prop()
  welcomeDiscount?: number;

  @Prop()
  refundNote?: string;

  @Prop()
  personalization?: string;

  @Prop()
  shipOutDate?: Date;

  @Prop()
  shipmentReceivedDate?: Date;

  @Prop()
  manifestDate?: Date;

  @Prop()
  usArrivalDate?: Date;

  @Prop()
  carrierReceiveDate?: Date;

  @Prop()
  deliveredDate?: Date;

  @Prop()
  boxSku?: string;

  @Prop({
    required: false,
    type: Boolean,
    default: false,
  })
  archived?: boolean;

  @Prop({
    type: String,
    ref: 'UserEntity',
  })
  referrerId?: string;

  @Prop({
    type: String,
    enum: getObjectValues(Marketplace),
  })
  marketplace?: Marketplace;

  @Prop()
  isCombined?: boolean;

  @Prop()
  marketplaceOrderIds?: string[];

  @Prop()
  erpUserId?: string;

  @Prop()
  erpUser?: string;

  @Prop()
  erpDepartment?: string;

  @Prop()
  erpShopCode?: string;

  // Partner API tagging — set when order created via /api/v1/partner/orders
  @Prop({ type: String, ref: 'ApiKeyEntity' })
  apiKeyId?: string;

  @Prop({ type: String, enum: ['test', 'live'] })
  partnerEnv?: 'test' | 'live';

  @Prop()
  partnerExternalRef?: string;
}

assertSameType<Order, OrderEntity>();
assertSameType<OrderEntity, Order>();

export const OrderSchema = SchemaFactory.createForClass(OrderEntity);

OrderSchema.index({ externalId: 1, userId: 1 }, { unique: true });
OrderSchema.index({ userId: 1, partnerEnv: 1, createdAt: -1 });
OrderSchema.index(
  { partnerExternalRef: 1, userId: 1 },
  { unique: true, partialFilterExpression: { partnerExternalRef: { $exists: true } } },
);
OrderSchema.index({ userId: 1, storeId: 1 });
OrderSchema.index(
  // eslint-disable-next-line quote-props
  { 'tracking.trackingNumber': 1, cancelCode: 1 },
  { unique: true, partialFilterExpression: { 'tracking.trackingNumber': { $exists: true } } },
);
OrderSchema.index({ archived: 1 });
OrderSchema.index({ 'logs.status': 1 });

OrderSchema.virtual('lineItems', {
  ref: 'LineItemEntity',
  localField: 'lineItemIds',
  foreignField: '_id',
  justOne: false,
});

OrderSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

OrderSchema.virtual('labelFile', {
  ref: 'FileEntity',
  localField: 'labelFileId',
  foreignField: '_id',
  justOne: true,
});

OrderSchema.virtual('store', {
  ref: 'StoreEntity',
  localField: 'storeId',
  foreignField: '_id',
  justOne: true,
});

OrderSchema.virtual('provider', {
  ref: 'ProviderEntity',
  localField: 'providerId',
  foreignField: '_id',
  justOne: true,
});

OrderSchema.virtual('referrer', {
  ref: 'UserEntity',
  localField: 'referrerId',
  foreignField: '_id',
  justOne: false,
});

export type OrderDocument = HydratedDocument<OrderEntity> & {
  lineItems?: LineItemDocument[];
  user?: UserDocument;
  provider?: ProviderDocument;
  labelFile?: FileDocument;
  store?: StoreDocument;
};
