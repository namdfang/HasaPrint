import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { ApiKeyEnv } from 'shared';

@DatabaseEntity({ collection: 'apiAuditLogs' })
export class ApiAuditLogEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, ref: 'UserEntity', index: true })
  userId: string;

  @Prop({ required: true, ref: 'ApiKeyEntity', index: true })
  apiKeyId: string;

  @Prop({ required: true, type: String, enum: ApiKeyEnv })
  env: ApiKeyEnv;

  @Prop({ required: true })
  method: string;

  @Prop({ required: true })
  path: string;

  @Prop({ required: true })
  statusCode: number;

  @Prop({ required: true })
  ip: string;

  @Prop()
  userAgent?: string;

  @Prop({ required: true, default: 0 })
  durationMs: number;

  @Prop()
  errorCode?: string;

  @Prop()
  errorMessage?: string;

  @Prop()
  resourceId?: string;

  @Prop({ default: 0 })
  requestBodySize: number;
}

export const ApiAuditLogSchema = SchemaFactory.createForClass(ApiAuditLogEntity);

// TTL — auto delete after 90 days
ApiAuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });
ApiAuditLogSchema.index({ userId: 1, createdAt: -1 });
ApiAuditLogSchema.index({ apiKeyId: 1, createdAt: -1 });

export type ApiAuditLogDocument = HydratedDocument<ApiAuditLogEntity>;
