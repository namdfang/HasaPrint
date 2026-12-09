import { z } from 'zod';

import { FileType, getObjectValues, IDZod, ImageType, ResZod, Status, UserZod } from '..';
import { createZodDto } from '@anatine/zod-nestjs';

export const ResImageZod = z.object({
  _id: IDZod,
  fileName: z.string().optional(),
  url: z.string(),
  folderId: IDZod.optional(),
  previewUrl: z.string(),
  thumbUrl: z.string().optional(),
  // Gắn ảnh với 1 màu variant (optional) → FE lọc mockup theo màu đang chọn ở trang chi tiết
  color: z.string().optional(),
  status: z.enum(getObjectValues(Status)).default(Status.Active).optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
  user: UserZod.optional(),
});
export type ResImage = z.infer<typeof ResImageZod>;
export class ResImageDto extends createZodDto(ResImageZod) {}

//
export const ResFileZod = z.object({
  _id: IDZod,
  fileName: z.string().optional(),
  url: z.string(),
  thumbUrl: z.string().optional(),
  status: z.enum(getObjectValues(Status)).default(Status.Active),
});
export class ResFileDto extends createZodDto(ResFileZod) {}

//
export const UploadImageZod = z.object({
  type: z.nativeEnum(ImageType),
});
export class UploadImageDto extends createZodDto(UploadImageZod) {}
export const UploadImageResZod = ResZod.extend({
  data: ResImageZod,
});
export class UploadImageResDto extends createZodDto(UploadImageResZod) {}

//
export const UploadFileZod = z.object({
  type: z.nativeEnum(FileType),
});
export class UploadFileDto extends createZodDto(UploadFileZod) {}
export const UploadFileResZod = ResZod.extend({
  data: ResFileZod,
});
export class UploadFileResDto extends createZodDto(UploadFileResZod) {}

// Copy/Paste sản phẩm giữa 2 môi trường (local → VPS) dùng chung bucket ảnh: chép bản ghi ảnh, không chép file.
export const ImageRecordZod = z.object({
  key: z.string().min(1).max(500),
  bucket: z.string().max(200),
  region: z.string().max(100),
  objectId: z.string().max(500),
  mimetype: z.string().max(100),
  fileName: z.string().max(500),
  sha1: z.string().max(100),
  width: z.number(),
  height: z.number(),
  dpi: z.number(),
  fileSize: z.number(),
  url: z.string().max(1000),
  previewKey: z.string().max(500),
  previewObjectId: z.string().max(500),
  previewWidth: z.number(),
  previewHeight: z.number(),
  previewQuality: z.number(),
  previewUrl: z.string().max(1000),
  previewFileSize: z.number(),
  thumbKey: z.string().max(500).optional(),
  thumbObjectId: z.string().max(500).optional(),
  thumbWidth: z.number().optional(),
  thumbHeight: z.number().optional(),
  thumbQuality: z.number().optional(),
  thumbUrl: z.string().max(1000).optional(),
  thumbFileSize: z.number().optional(),
  // Link CDN tuyệt đối của ảnh gốc — dùng để tải về upload lại khi đích không dùng chung bucket
  cdnUrl: z.string().url().max(1000),
});
export type ImageRecord = z.infer<typeof ImageRecordZod>;

export const ExportImageRecordsZod = z.object({ ids: z.array(IDZod).min(1).max(50) });
export class ExportImageRecordsDto extends createZodDto(ExportImageRecordsZod) {}
export class ExportImageRecordsResDto extends createZodDto(ResZod.extend({ data: z.array(ImageRecordZod.extend({ _id: IDZod })) })) {}

export const ImportImageRecordsZod = z.object({ images: z.array(ImageRecordZod).min(1).max(50) });
export type ImportImageRecords = z.infer<typeof ImportImageRecordsZod>;
export class ImportImageRecordsDto extends createZodDto(ImportImageRecordsZod) {}

export const ImportImageRecordResultZod = z.object({
  key: z.string(),
  image: ResImageZod.nullable(),
  // reused = đích đã có ảnh cùng key; linked = tạo bản ghi trỏ file sẵn có; uploaded = tải về rồi upload lại
  mode: z.enum(['reused', 'linked', 'uploaded']).nullable(),
  error: z.string().nullable(),
});
export type ImportImageRecordResult = z.infer<typeof ImportImageRecordResultZod>;
export class ImportImageRecordsResDto extends createZodDto(ResZod.extend({ data: z.array(ImportImageRecordResultZod) })) {}
