import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { S2bLabelStatus, type S2bOrderItem, S2bPushStatus } from 'shared';

// Trạng thái đẩy 1 đơn HasaPrint sang nhà máy S2B (Open API). Tách khỏi OrderEntity (kiểu Order dùng chung FE/BE)
// để không đụng schema đơn. 1 đơn = 1 bản ghi (orderId unique); đẩy lại sau khi lỗi/hủy thì ghi đè bản ghi cũ.
@DatabaseEntity({ collection: 's2bOrders' })
export class S2bOrderEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, unique: true, ref: 'OrderEntity' })
  orderId: string;

  @Prop({ required: true, index: true })
  orderCode: string;

  // third_order_id gửi S2B: lần đầu = mã đơn HasaPrint; đẩy lại sau khi đơn S2B bị hủy thì thêm hậu tố -<attempt>.
  @Prop()
  thirdOrderId?: string;

  @Prop({ default: 0 })
  attempt: number;

  @Prop({ required: true, index: true, type: String, enum: S2bPushStatus })
  pushStatus: S2bPushStatus;

  @Prop({ index: true })
  s2bOrderId?: number;

  @Prop()
  s2bStatus?: number; // status đơn bên S2B (2 chờ thanh toán, 3 đang duyệt, 6 đã gửi, 7 đã hủy...)

  @Prop()
  s2bStatusText?: string;

  @Prop({ required: true, default: false })
  isPaid: boolean;

  @Prop()
  totalAmount?: number; // CNY (¥) — ví và giá S2B tính bằng nhân dân tệ

  @Prop({ required: true, type: String, enum: S2bLabelStatus, default: S2bLabelStatus.None })
  labelStatus: S2bLabelStatus;

  @Prop()
  trackingNumber?: string;

  @Prop({ type: Array, default: [] })
  items: S2bOrderItem[];

  @Prop()
  error?: string;

  // Response gốc gần nhất của S2B (JSON, cắt 20KB) để đối chiếu khi lỗi.
  @Prop()
  rawResponse?: string;

  @Prop()
  pushedAt?: Date;

  @Prop()
  paidAt?: Date;

  @Prop()
  syncedAt?: Date;

  @Prop({ ref: 'UserEntity' })
  pushedById?: string;
}

export const S2bOrderSchema = SchemaFactory.createForClass(S2bOrderEntity);

export type S2bOrderDocument = HydratedDocument<S2bOrderEntity>;
