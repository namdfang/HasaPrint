import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { ApiKeyEnv, ApiKeyStatus, ApiScope } from 'shared';

@DatabaseEntity({ collection: 'apiKeys' })
export class ApiKeyEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, ref: 'UserEntity', index: true })
  userId: string;

  @Prop({ required: true, unique: true, index: true })
  publicKey: string;

  @Prop({ required: true })
  encryptedSecret: string;

  @Prop({ required: true })
  iv: string;

  @Prop({ required: true })
  authTag: string;

  @Prop({ required: true })
  secretLast4: string;

  @Prop({ required: true, type: String, enum: ApiKeyEnv })
  env: ApiKeyEnv;

  @Prop({ required: true })
  name: string;

  @Prop({ type: [String], default: [] })
  scopes: ApiScope[];

  @Prop({ required: true, type: String, enum: ApiKeyStatus, default: ApiKeyStatus.Active })
  status: ApiKeyStatus;

  @Prop()
  lastUsedAt?: Date;

  @Prop()
  lastUsedIp?: string;

  @Prop()
  revokedAt?: Date;

  @Prop()
  expiresAt?: Date;
}

export const ApiKeySchema = SchemaFactory.createForClass(ApiKeyEntity);

ApiKeySchema.index({ userId: 1, status: 1 });

ApiKeySchema.virtual('user', {
  ref: 'UserEntity',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

export type ApiKeyDocument = HydratedDocument<ApiKeyEntity>;
