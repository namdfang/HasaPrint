import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';

import { INexusBasicProduct } from './nexus-api.service';

// Mã phôi Nexus đã tra (vd WDT85W) → chi tiết phôi (id, view, màu, size, item). Import dán đọc ở đây trước,
// chỉ gọi Open API khi chưa có hoặc bản lưu cũ hơn NEXUS_CODE_CACHE_DAYS.
@DatabaseEntity({ collection: 'nexusProductCodes' })
export class NexusProductCodeEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ required: true, index: true })
  basicProductId: number;

  @Prop({ type: Object, required: true })
  product: INexusBasicProduct;

  @Prop({ required: true })
  checkedAt: Date;
}

export const NexusProductCodeSchema = SchemaFactory.createForClass(NexusProductCodeEntity);

export type NexusProductCodeDocument = HydratedDocument<NexusProductCodeEntity>;
