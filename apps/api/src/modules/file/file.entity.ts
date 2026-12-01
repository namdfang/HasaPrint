import { Prop, raw, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { FileType, ID_LENGTH, Status } from 'shared';

import type { UserDocument } from '@/modules/user/user.entity';

@DatabaseEntity({ collection: 'files' })
export class FileEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, index: true, type: String, enum: FileType })
  type: FileType;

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
  url: string;

  @Prop()
  sourceUrl?: string;

  @Prop({ required: true })
  fileSize: number;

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

  @Prop({ required: true })
  localFile: string;

  @Prop({ type: raw({}) })
  meta?: Record<string, unknown>;
}

export const FileSchema = SchemaFactory.createForClass(FileEntity);
FileSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

export type FileDocument = HydratedDocument<FileEntity> & {
  user?: UserDocument;
};
