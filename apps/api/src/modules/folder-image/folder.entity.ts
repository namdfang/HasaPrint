import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { Document } from 'mongoose';
import { getObjectValues, ID_LENGTH, Status } from 'shared';

import type { UserDocument } from '@/modules/user/user.entity';

@DatabaseEntity({ collection: 'folders' })
export class FolderEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, maxlength: 255 })
  name: string;

  @Prop({ type: String, ref: 'FolderEntity', default: null })
  parentFolderId?: string;

  @Prop({
    required: true,
    index: true,
    type: String,
    enum: getObjectValues(Status),
    default: Status.Inactive,
  })
  status: Status;

  @Prop({ required: true, maxlength: ID_LENGTH, ref: 'UserEntity' })
  userId: string;

  @Prop({ type: Map, of: String })
  meta?: Record<string, unknown>;

  @Prop({ required: true, maxlength: ID_LENGTH, ref: 'UserEntity' })
  createdById: string;

  @Prop({ required: true, maxlength: ID_LENGTH, ref: 'UserEntity' })
  updatedById: string;

  @Prop({ maxlength: ID_LENGTH, ref: 'UserEntity' })
  deleteById?: string;
}

export const FolderSchema = SchemaFactory.createForClass(FolderEntity);
FolderSchema.virtual('parentFolder', {
  ref: 'FolderEntity',
  localField: 'parentFolderId',
  foreignField: '_id',
  justOne: true,
});

FolderSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

FolderSchema.set('toJSON', { virtuals: true });
FolderSchema.set('toObject', { virtuals: true });

export type FolderDocument = FolderEntity &
  Document & {
    parentFolder?: FolderEntity;
    user?: UserDocument;
  };
