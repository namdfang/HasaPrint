import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import { getObjectValues, Status } from 'shared';

@DatabaseEntity({ collection: 'price_groups' })
export class PriceGroupEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, trim: true, index: true })
  name: string;

  @Prop({ required: true, trim: true, unique: true })
  code: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(Status),
    default: Status.Active,
  })
  status: Status;
}

export const PriceGroupSchema = SchemaFactory.createForClass(PriceGroupEntity);
PriceGroupSchema.index({ name: 1 });

export type PriceGroupDocument = HydratedDocument<PriceGroupEntity>;
