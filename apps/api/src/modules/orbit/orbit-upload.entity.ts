import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';

// 1 file (design/mockup) ĐÃ upload lên hệ thống fulfillment ngoài (orbit).
// Khóa dedupe = (account, sourceUrl) — link gốc khách XUYÊN đơn nhưng RIÊNG từng tài khoản orbit: cùng link gốc
// đã up trên cùng tài khoản -> dùng lại tên + url, không upload lại (upload sang orbit rất chậm); switch sang
// tài khoản khác thì phải đẩy lại từ đầu. Tên đã up là tên điền khi lên đơn bên orbit.
@DatabaseEntity({ collection: 'orbitUploads' })
export class OrbitUploadEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, index: true })
  sourceUrl: string;

  // Tài khoản orbit đã đẩy file này (key trong cấu hình multi-account). Record cũ THIẾU field = tài khoản
  // mặc định 'main' — mọi query đều lọc theo (account, sourceUrl) để mỗi tài khoản có trạng thái đẩy riêng.
  @Prop({ index: true })
  account?: string;

  @Prop({ required: true })
  kind: string; // 'design' | 'mockup'

  @Prop({ required: true })
  remoteName: string; // imageName/imageCode bên orbit (chữ+số viết liền, không đuôi)

  // 'Uploading' | 'Success' | 'Failed' — Uploading ghi ngay khi bắt đầu (dialog hiện "Đang đẩy"),
  // Failed lưu lại để xem lỗi/raw response; dedupe CHỈ tính Success.
  @Prop({ required: true, index: true })
  status: string;

  // Tổng thời gian đẩy file này ở lượt gần nhất (giây, gồm cả tải nguồn + retry).
  @Prop()
  durationSeconds?: number;

  @Prop()
  remoteUrl?: string; // imageUrl (Tencent COS) — chỉ có khi Success

  // Response GỐC từ orbit (JSON string, cắt 20KB) — cả thành công lẫn lỗi, để admin đối chiếu raw data.
  @Prop()
  rawResponse?: string;

  @Prop()
  errorMessage?: string;

  @Prop()
  attempts?: number; // số lần đã thử ở lượt đẩy gần nhất

  @Prop()
  remoteImageId?: string; // data.id bên orbit

  @Prop()
  thumbnailUrl?: string;

  @Prop()
  dpi?: number;

  @Prop()
  widthCm?: number;

  @Prop()
  heightCm?: number;

  // true = upload từ bản in print-ready local; false = upload file gốc khách (design chưa resize) hoặc mockup.
  @Prop()
  usedPrintReady?: boolean;

  @Prop({ ref: 'UserEntity' })
  pushedById?: string;
}

export const OrbitUploadSchema = SchemaFactory.createForClass(OrbitUploadEntity);

export type OrbitUploadDocument = HydratedDocument<OrbitUploadEntity>;
