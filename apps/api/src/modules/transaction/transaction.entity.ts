import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { Transaction } from 'shared';
import { DEFAULT_CURRENCY, TopupType, TransactionMethod, TransactionStatus, TransactionType } from 'shared';

import type { OrderDocument } from '../order/order.entity';
import type { StoreDocument } from '../store/store.entity';
import type { ImageDocument } from '../upload/image.entity';
import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'transactions' })
export class TransactionEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, trim: true, index: true })
  code: string;

  @Prop({ type: String })
  sellerNote?: string;

  @Prop({ type: String })
  systemNote?: string;

  // @Prop({ type: String })
  // rejectReason?: string;

  @Prop({ type: String })
  externalId?: string;

  @Prop({ type: Number })
  amount: number;

  @Prop({
    type: Number,
    default: null,
  })
  balanceBefore: number | null;

  @Prop({ type: Number, default: null })
  balanceAfter: number | null;

  @Prop({
    ref: 'ImageEntity',
  })
  imageId?: string;

  @Prop({
    ref: 'OrderEntity',
    default: [],
  })
  referenceIds?: string[];

  @Prop({ ref: 'StoreEntity' })
  storeCode?: string;

  @Prop({ required: true, enum: TransactionStatus, type: String })
  status: TransactionStatus;

  @Prop({ required: true, enum: TransactionMethod, type: String })
  method: TransactionMethod;

  @Prop({ required: true, enum: TransactionType, type: String })
  type: TransactionType;

  @Prop({ enum: TopupType, type: String })
  topupType?: TopupType;

  @Prop({ required: true, type: String, default: DEFAULT_CURRENCY })
  currency?: string;

  @Prop({
    required: true,
    ref: 'UserEntity',
  })
  userId: string;

  @Prop({
    type: String,
    ref: 'UserEntity',
    default: null,
  })
  processById: string | null;

  // message_id của tin Telegram báo topup request mới — dùng để sửa lại tin (ẩn nút Duyệt/Từ chối, hiện kết quả)
  // khi admin bấm nút xử lý ngay trên Telegram.
  @Prop({ type: Number })
  telegramMessageId?: number;
}

assertSameType<Transaction, TransactionEntity>();
assertSameType<TransactionEntity, Transaction>();

export const TransactionSchema = SchemaFactory.createForClass(TransactionEntity);
TransactionSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

TransactionSchema.virtual('processBy', {
  ref: 'UserEntity',
  localField: 'processById',
  foreignField: '_id',
  justOne: true,
});

TransactionSchema.virtual('orders', {
  ref: 'OrderEntity',
  localField: 'referenceIds',
  foreignField: '_id',
});

TransactionSchema.virtual('store', {
  ref: 'StoreEntity',
  localField: 'storeCode',
  foreignField: 'code',
});

TransactionSchema.virtual('image', {
  ref: 'ImageEntity',
  localField: 'imageId',
  foreignField: '_id',
});

export type TransactionDocument = HydratedDocument<TransactionEntity> & {
  user?: UserDocument;
  image?: ImageDocument;
  store?: StoreDocument;
  processBy?: UserDocument;
  orders?: OrderDocument[];
};
