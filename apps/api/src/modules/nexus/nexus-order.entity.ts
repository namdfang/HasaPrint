import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { NexusLabelStatus, type NexusOrderItem, NexusPushStatus } from 'shared';

// Trạng thái đẩy 1 đơn HasaPrint sang nhà máy Nexus (Open API). Tách khỏi OrderEntity (kiểu Order dùng chung FE/BE)
// để không đụng schema đơn. 1 đơn = 1 bản ghi (orderId unique); đẩy lại sau khi lỗi/hủy thì ghi đè bản ghi cũ.
@DatabaseEntity({ collection: 'nexusOrders' })
export class NexusOrderEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, unique: true, ref: 'OrderEntity' })
  orderId: string;

  @Prop({ required: true, index: true })
  orderCode: string;

  // third_order_id gửi Nexus: lần đầu = External ID của đơn (mã đơn sàn), không có thì mã đơn HasaPrint; đẩy lại sau khi đơn Nexus bị hủy thì thêm hậu tố -<attempt>.
  @Prop()
  thirdOrderId?: string;

  @Prop({ default: 0 })
  attempt: number;

  @Prop({ required: true, index: true, type: String, enum: NexusPushStatus })
  pushStatus: NexusPushStatus;

  @Prop({ index: true })
  nexusOrderId?: number;

  @Prop()
  nexusStatus?: number; // status đơn bên Nexus (2 chờ thanh toán, 3 đang duyệt, 6 đã gửi, 7 đã hủy...)

  @Prop()
  nexusStatusText?: string;

  @Prop({ required: true, default: false })
  isPaid: boolean;

  @Prop()
  totalAmount?: number; // CNY (¥) — ví và giá Nexus tính bằng nhân dân tệ

  @Prop({ required: true, type: String, enum: NexusLabelStatus, default: NexusLabelStatus.None })
  labelStatus: NexusLabelStatus;

  @Prop()
  trackingNumber?: string;

  @Prop({ type: Array, default: [] })
  items: NexusOrderItem[];

  @Prop()
  error?: string;

  // Response gốc gần nhất của Nexus (JSON, cắt 20KB) để đối chiếu khi lỗi.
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

export const NexusOrderSchema = SchemaFactory.createForClass(NexusOrderEntity);

export type NexusOrderDocument = HydratedDocument<NexusOrderEntity>;
