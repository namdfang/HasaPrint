import { Prop, raw, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { Tracking, TrackingLog } from 'shared';
import { getObjectValues, TrackingStatus } from 'shared';

import type { ProviderDocument } from '../provider/provider.entity';
import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'trackings' })
export class TrackingEntity extends DatabaseEntityAbstract {
  @Prop({
    required: true,
    trim: true,
  })
  trackingNumber: string;

  @Prop({
    required: true,
  })
  orderId: string;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(TrackingStatus),
  })
  status: TrackingStatus;

  @Prop()
  startDate?: Date;

  @Prop()
  detail?: string;

  @Prop()
  lastFetchedAt?: Date;

  @Prop({
    required: false,
    type: String,
  })
  carrier?: string;

  @Prop({
    required: true,
    ref: 'UserEntity',
  })
  userId: string;

  @Prop({
    ref: 'DepartmentEntity',
  })
  departmentId?: string;

  @Prop({
    required: true,
    ref: 'ProviderEntity',
  })
  providerId: string;

  @Prop()
  weight?: string;

  @Prop()
  shippingLabelUrl?: string;

  @Prop()
  note?: string;

  @Prop()
  price?: number;

  @Prop({
    required: true,
    _id: false,
    type: raw([
      {
        status: String,
        date: Date,
        message: String,
        statusChanged: Boolean,
        updatedById: String,
        hidden: Boolean,
      },
    ]),
  })
  logs?: TrackingLog[];
}

assertSameType<Tracking, TrackingEntity>();
assertSameType<TrackingEntity, Tracking>();

export const TrackingSchema = SchemaFactory.createForClass(TrackingEntity);
TrackingSchema.index({ trackingNumber: 1 }, { unique: true });

TrackingSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

TrackingSchema.virtual('department', {
  ref: 'DepartmentEntity',
  localField: 'departmentId',
  foreignField: '_id',
  justOne: true,
});

TrackingSchema.virtual('provider', {
  ref: 'ProviderEntity',
  localField: 'providerId',
  foreignField: '_id',
  justOne: true,
});

export type TrackingDocument = HydratedDocument<TrackingEntity> & {
  user?: UserDocument;
  provider?: ProviderDocument;
};
