import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { FeedbackStatus, FeedbackType } from 'shared';

@Schema({ _id: true, timestamps: false })
export class FeedbackReplyEmbedded {
  @Prop({ required: true })
  content: string;

  @Prop({ type: [String], default: [] })
  imageIds: string[];

  @Prop({ required: true, ref: 'UserEntity' })
  repliedById: string;

  @Prop({ required: true })
  repliedAt: Date;

  @Prop({ required: true, default: false })
  isAdminReply: boolean;
}

export const FeedbackReplyEmbeddedSchema = SchemaFactory.createForClass(FeedbackReplyEmbedded);

@DatabaseEntity({ collection: 'feedbacks' })
export class FeedbackEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, ref: 'UserEntity' })
  userId: string;

  @Prop({ required: true, default: false })
  isAnonymous: boolean;

  @Prop({ required: true, type: String, enum: FeedbackType })
  type: FeedbackType;

  @Prop()
  title?: string;

  @Prop({ required: true })
  content: string;

  @Prop({ type: [String], default: [] })
  imageIds: string[];

  @Prop({ required: true, type: String, enum: FeedbackStatus, default: FeedbackStatus.Open })
  status: FeedbackStatus;

  @Prop({ type: [FeedbackReplyEmbeddedSchema], default: [] })
  replies: FeedbackReplyEmbedded[];
}

export const FeedbackSchema = SchemaFactory.createForClass(FeedbackEntity);

FeedbackSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

FeedbackSchema.virtual('images', {
  ref: 'ImageEntity',
  localField: 'imageIds',
  foreignField: '_id',
});

FeedbackSchema.index({ userId: 1, createdAt: -1 });
FeedbackSchema.index({ status: 1, createdAt: -1 });

export type FeedbackDocument = HydratedDocument<FeedbackEntity>;
