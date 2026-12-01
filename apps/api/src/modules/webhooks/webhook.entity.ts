import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { Webhook } from 'shared';
import { getObjectValues, Status, WebhookTopic } from 'shared';

import type { UserDocument } from '../user/user.entity';

@DatabaseEntity({ collection: 'webhooks' })
export class WebhookEntity extends DatabaseEntityAbstract {
  @Prop({
    required: true,
    trim: true,
  })
  name: string;

  @Prop({
    required: true,
    trim: true,
  })
  url: string;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(WebhookTopic),
  })
  topic: WebhookTopic;

  @Prop({
    required: true,
    type: String,
    enum: Status,
    default: Status.Active,
  })
  status: Status;

  // @Prop({
  //   required: true,
  //   type: String,
  //   enum: getObjectValues(WebhookActionType),
  // })
  // action: WebhookActionType;

  @Prop({
    required: true,
    ref: 'UserEntity',
  })
  userId: string;
}

assertSameType<Webhook, WebhookEntity>();
assertSameType<WebhookEntity, Webhook>();

export const WebhookSchema = SchemaFactory.createForClass(WebhookEntity);
WebhookSchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

export type WebhookDocument = HydratedDocument<WebhookEntity> & {
  user?: UserDocument;
};
