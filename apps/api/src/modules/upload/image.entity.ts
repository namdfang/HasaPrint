import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { ID_LENGTH, ImageType, Status } from 'shared';

import type { UserDocument } from '@/modules/user/user.entity';

@DatabaseEntity({ collection: 'images' })
export class ImageEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, index: true, type: String, enum: ImageType })
  type: ImageType;

  @Prop({ ref: 'FolderEntity' })
  folderId?: string;

  @Prop({ required: true, length: ID_LENGTH, ref: 'UserEntity' })
  userId: string;

  @Prop({ required: true })
  mimetype: string;

  @Prop({ required: true })
  region: string;

  @Prop({ required: true })
  bucket: string;

  @Prop({ required: true, unique: false })
  sha1: string;

  @Prop({ required: true, index: true, type: String, enum: Status, default: Status.Inactive })
  status: Status;

  @Prop({ required: true })
  fileName: string;

  // original
  @Prop({ required: true, unique: true })
  key: string;

  @Prop({ required: true })
  objectId: string;

  @Prop({ required: true })
  width: number;

  @Prop({ required: true })
  height: number;

  @Prop({ required: true })
  dpi: number;

  @Prop({ required: true })
  url: string;

  @Prop({ required: true })
  fileSize: number;

  // preview
  @Prop({ required: true })
  previewKey: string;

  @Prop({ required: true })
  previewObjectId: string;

  @Prop({ required: true })
  previewWidth: number;

  @Prop({ required: true })
  previewHeight: number;

  @Prop({ required: true })
  previewQuality: number;

  @Prop({ required: true })
  previewUrl: string;

  @Prop({ required: true })
  previewFileSize: number;

  // thumbnail
  @Prop()
  thumbKey?: string;

  @Prop()
  thumbObjectId?: string;

  @Prop()
  thumbWidth?: number;

  @Prop()
  thumbHeight?: number;

  @Prop()
  thumbQuality?: number;

  @Prop()
  thumbUrl?: string;

  @Prop()
  thumbFileSize?: number;

  // Màu gắn cho ảnh product (lọc mockup theo màu ở trang chi tiết). Rỗng = ảnh dùng chung mọi màu.
  @Prop({ index: true })
  color?: string;

  // Google drive
  @Prop()
  isGoogleDrive?: boolean;

  // Tiktok Image
  @Prop()
  isTiktok?: boolean;

  // Soát đơn: ảnh đã resize chuẩn in (42cm/300dpi). true = ảnh mới print-ready, khác ảnh gốc khách.
  @Prop()
  isPrintReady?: boolean;

  // Ảnh gốc mà ảnh print-ready này được resize từ đó.
  @Prop({ ref: 'ImageEntity' })
  sourceImageId?: string;

  // ===== Lưu trữ LOCAL trên server (ảnh print-ready sau Thay thế — KHÔNG upload CDN) =====
  // 'local' = file nằm ở PRINT_READY_DIR trên VPS; undefined = R2 như bình thường.
  @Prop()
  storage?: string;

  // Đường dẫn TƯƠNG ĐỐI so với PRINT_READY_DIR (vd '2026/08/abc123.png') — đổi ổ đĩa chỉ cần đổi env.
  @Prop()
  localPath?: string;

  @Prop()
  previewLocalPath?: string;

  // ===== Đẩy sang hệ thống ngoài (flow đẩy làm sau — đặt tên sẵn từ bây giờ) =====
  // Tên chuẩn trên hệ thống ngoài: CHỈ chữ+số viết liền, không đuôi file — <barcode chữ+số>FRONT/BACK/LEFT/RIGHT/COLLAR
  // (mockup: MU). Hệ thống kia lên đơn theo tên nên tên phải deterministic theo item + mặt in.
  @Prop()
  remoteName?: string;

  // Link file sau khi đã đẩy (imageUrl từ response orbit). Có giá trị = đã đẩy, người soát thấy cờ và không đẩy lại.
  @Prop()
  remoteUrl?: string;

  // thumbnailPath từ response orbit — bản nhỏ để FE hiển thị nhanh ảnh "như hệ thống ngoài thấy".
  @Prop()
  remoteThumbnailUrl?: string;

  @Prop()
  remotePushedAt?: Date;
}

export const ImageSchema = SchemaFactory.createForClass(ImageEntity);
ImageSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

ImageSchema.virtual('parent', {
  ref: 'UserEntity',
  localField: 'parentId',
  foreignField: '_id',
  justOne: true,
});

ImageSchema.virtual('folder', {
  ref: 'FolderEntity',
  localField: 'folderId',
  foreignField: '_id',
  justOne: true,
});

export type ImageDocument = HydratedDocument<ImageEntity> & {
  user?: UserDocument;
};
