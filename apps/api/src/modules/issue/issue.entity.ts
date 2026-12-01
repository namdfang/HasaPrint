import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import type { Issue } from 'shared';
import { IssueSolution, IssueStatus, IssueType } from 'shared';

import type { OrderDocument } from '../order/order.entity';
import type { UserDocument } from '../user/user.entity';
@DatabaseEntity({ collection: 'issues' })
export class IssueEntity extends DatabaseEntityAbstract {
  @Prop({
    required: true,
    unique: true,
  })
  code: string; // PS + userCode + counter

  @Prop({
    required: true,
    ref: 'OrderEntity',
  })
  orderId: string;

  @Prop()
  orderCode?: string;

  @Prop()
  externalId?: string;

  @Prop({
    required: true,
    ref: 'UserEntity',
  })
  userId: string;

  @Prop({
    required: true,
    type: String,
    enum: IssueStatus,
    default: IssueStatus.Opening,
  })
  status: IssueStatus;

  @Prop({
    required: true,
    type: String,
    enum: IssueType,
  })
  type: IssueType;

  @Prop({
    required: false,
    type: String,
    enum: IssueSolution,
  })
  solution?: IssueSolution;

  @Prop({
    required: true,
    default: 0,
    min: 0,
    max: 3,
  })
  priority: number;

  @Prop()
  effectedItem?: string;

  @Prop()
  supportNote?: string;

  @Prop()
  description: string;

  @Prop()
  link?: string;
}

assertSameType<Issue, IssueEntity>();
assertSameType<IssueEntity, Issue>();

export const IssueSchema = SchemaFactory.createForClass(IssueEntity);

IssueSchema.index({ userId: 1 });
IssueSchema.index({ orderId: 1 });

IssueSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

IssueSchema.virtual('order', {
  ref: 'OrderEntity',
  localField: 'orderId',
  foreignField: '_id',
  justOne: true,
});

export type IssueDocument = HydratedDocument<IssueEntity> & {
  user?: UserDocument;
  order?: OrderDocument;
};
