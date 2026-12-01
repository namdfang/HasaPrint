import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { ImageType, ImportStatus } from 'shared';

import { UserEntity } from '@/modules/user/user.entity';

@DatabaseEntity({ collection: 'imports' })
export class ImportEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, type: String })
  name: string;

  @Prop({ required: true, type: Number })
  fileSize: number;

  @Prop({ type: String, default: ImportStatus.Pending })
  status: ImportStatus;

  @Prop({ required: true, type: String, enum: ImageType })
  type: ImageType;

  @Prop({ required: true, ref: 'UserEntity' })
  userId: UserEntity;
}

export type ImportDocument = HydratedDocument<ImportEntity>;

export const ImportSchema = SchemaFactory.createForClass(ImportEntity);
