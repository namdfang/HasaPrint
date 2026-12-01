import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { Store } from 'shared';
import { getObjectValues, Status, StoreType } from 'shared';

import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'stores' })
export class StoreEntity extends DatabaseEntityAbstract {
  @Prop({
    required: true,
    trim: true,
    index: true,
  })
  name: string;

  @Prop({
    required: true,
    trim: true,
    unique: true,
  })
  code: string;

  @Prop()
  description?: string;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(Status),
    default: Status.Active,
  })
  status: Status;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(StoreType),
    default: StoreType.Manual,
  })
  type: StoreType;

  @Prop({
    ref: 'UserEntity',
  })
  userId: string;
}

assertSameType<Store, StoreEntity>();
assertSameType<StoreEntity, Store>();

export const StoreSchema = SchemaFactory.createForClass(StoreEntity);
StoreSchema.index({ userId: 1, name: 1 }, { unique: true });
StoreSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

export type StoreDocument = HydratedDocument<StoreEntity> & {
  user?: UserDocument;
};
