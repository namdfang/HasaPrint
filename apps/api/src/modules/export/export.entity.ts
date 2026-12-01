import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import type { Export } from 'shared';
import { ExportStatus, ExportType } from 'shared';

import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'exports' })
export class ExportEntity extends DatabaseEntityAbstract {
  @Prop({ type: String })
  url?: string;

  @Prop({ type: Number })
  total?: number;

  @Prop({ required: true, type: String, default: ExportStatus.Pending })
  status: ExportStatus;

  @Prop({ required: true, type: String })
  userId: string;

  @Prop({})
  from: Date;

  @Prop({})
  to: Date;

  @Prop({ required: true, type: String, default: ExportType.Order })
  type: ExportType;

  @Prop({ type: Object })
  meta?: Record<string, unknown>;

  @Prop({ type: String })
  summary?: string;
}

assertSameType<Export, ExportEntity>();
assertSameType<ExportEntity, Export>();

export const ExportSchema = SchemaFactory.createForClass(ExportEntity);

ExportSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

export type ExportDocument = HydratedDocument<ExportEntity> & {
  user: UserDocument;
};
