import { Prop, raw, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import type { DropShipOrder, DropShipOrderLog } from 'shared';
import {
  DROPSHIP_ORDER_TYPE,
  DropshipOrderStatus,
  getObjectValues,
  Marketplace,
  OrderTracking,
  ShippingAddress,
  TrackingStatus,
} from 'shared';

import type { DropShipLineItemDocument } from '../dropship-order-item/dropship-order-item.entity';
import type { FileDocument } from '../file/file.entity';
import type { ProviderDocument } from '../provider/provider.entity';
import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'dropShipOrders' })
export class DropShipOrderEntity extends DatabaseEntityAbstract {
  @Prop({
    unique: true,
    required: true,
    trim: true,
  })
  orderId: string;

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
    ref: 'ProviderEntity',
  })
  providerId?: string;

  @Prop({
    required: true,
    ref: 'UserEntity',
  })
  userId: string;

  @Prop({
    required: true,
    index: true,
    type: String,
    enum: DropshipOrderStatus,
    default: DropshipOrderStatus.Pending,
  })
  status: DropshipOrderStatus;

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
      },
    ]),
  })
  logs: DropShipOrderLog[];

  @Prop({
    required: true,
    type: [{ type: String, ref: 'DropShipLineItemEntity' }],
  })
  lineItemIds: string[];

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

  @Prop()
  subTotal: number;

  @Prop()
  total: number;

  @Prop()
  sellerNote: string;

  @Prop()
  cancelNote?: string;

  @Prop()
  refundPercentage?: number;

  @Prop()
  refundAmount?: number;

  @Prop()
  refundNote?: string;

  @Prop()
  shipOutDate?: Date;

  @Prop()
  shipmentReceivedDate?: Date;

  @Prop()
  fulfillDate?: Date;

  @Prop()
  inTransitDate?: Date;

  @Prop()
  deliveredDate?: Date;

  @Prop()
  manifestDate?: Date;

  @Prop()
  usArrivalDate?: Date;

  @Prop()
  carrierReceiveDate?: Date;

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

  @Prop({
    default: new Date(),
  })
  lastFetchedAt?: Date;

  @Prop({})
  createdDate: Date;

  @Prop({})
  scanTracking?: boolean;

  // @Prop({})
  // sku?: string;

  // @Prop({})
  // barcode?: string;

  // @Prop({})
  // localTracking?: string;

  @Prop({})
  labelFee?: number;

  @Prop({})
  scanFee?: number;

  @Prop({})
  fulfillmentFee?: number;

  @Prop({
    type: String,
    enum: getObjectValues(DROPSHIP_ORDER_TYPE),
  })
  type?: DROPSHIP_ORDER_TYPE;

  @Prop()
  adjustmentFee?: number;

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
}

assertSameType<DropShipOrder, DropShipOrderEntity>();
assertSameType<DropShipOrderEntity, DropShipOrder>();

export const DropShipOrderSchema = SchemaFactory.createForClass(DropShipOrderEntity);

DropShipOrderSchema.index({ userId: 1, orderId: 1 }, { unique: true });
DropShipOrderSchema.index(
  // eslint-disable-next-line quote-props
  { 'tracking.trackingNumber': 1, cancelCode: 1 },
  { unique: true, partialFilterExpression: { 'tracking.trackingNumber': { $exists: true } } },
);

DropShipOrderSchema.virtual('dropshipOrderItems', {
  ref: 'DropShipLineItemEntity',
  localField: 'lineItemIds',
  foreignField: '_id',
  justOne: false,
});

DropShipOrderSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

DropShipOrderSchema.virtual('labelFile', {
  ref: 'FileEntity',
  localField: 'labelFileId',
  foreignField: '_id',
  justOne: true,
});

DropShipOrderSchema.virtual('provider', {
  ref: 'ProviderEntity',
  localField: 'providerId',
  foreignField: '_id',
  justOne: true,
});

DropShipOrderSchema.virtual('referrer', {
  ref: 'UserEntity',
  localField: 'referrerId',
  foreignField: '_id',
  justOne: false,
});

export type DropShipOrderDocument = HydratedDocument<DropShipOrderEntity> & {
  lineItems?: DropShipLineItemDocument[];
  user?: UserDocument;
  provider?: ProviderDocument;
  labelFile?: FileDocument;
};
