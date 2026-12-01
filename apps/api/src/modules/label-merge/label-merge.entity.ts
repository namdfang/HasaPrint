import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { LabelMergeStatus } from 'shared';

import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'labelMerges' })
export class LabelMergeEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, type: String })
  userId: string;

  @Prop({ required: true, type: [String] })
  orderIds: string[];

  @Prop({ required: true, type: Number })
  totalOrders: number;

  @Prop({ type: Number })
  mergedCount?: number;

  // externalId/code các đơn không gộp được (thiếu label, tải lỗi, file không đọc được)
  @Prop({ type: [String], default: [] })
  skippedOrders?: string[];

  @Prop({ required: true, type: String, default: LabelMergeStatus.Pending })
  status: LabelMergeStatus;

  // Lưu dạng "bucket/key" như ExportEntity — convert sang CDN URL khi đọc
  @Prop({ type: String })
  url?: string;

  // Key object trên R2 để cron cleanup xoá
  @Prop({ type: String })
  fileKey?: string;

  @Prop({ type: String })
  error?: string;

  @Prop({ type: Number })
  durationMs?: number;

  @Prop({ type: Date })
  expiresAt?: Date;
}

export const LabelMergeSchema = SchemaFactory.createForClass(LabelMergeEntity);

LabelMergeSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

export type LabelMergeDocument = HydratedDocument<LabelMergeEntity> & {
  user?: UserDocument;
};
