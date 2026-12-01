import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { Provider } from 'shared';
import { getObjectValues, ProviderCode, ProviderType, Status } from 'shared';

import type { PermissionDocument } from '../permission/permission.entity';

@DatabaseEntity({ collection: 'providers' })
export class ProviderEntity extends DatabaseEntityAbstract {
  @Prop({
    required: true,
    unique: true,
  })
  name: string;

  @Prop({
    required: true,
    type: String,
    unique: true,
    // FIXME: need manual DB update
    enum: getObjectValues(ProviderCode),
    // uppercase: true,
  })
  code: ProviderCode;

  // @Prop({
  //   required: true,
  //   unique: true,
  //   uppercase: true,
  // })
  // privateCode: string;

  @Prop({
    required: true,
  })
  address: string;

  @Prop({
    required: true,
  })
  country: string;

  @Prop()
  description?: string;

  @Prop({
    type: String,
    enum: getObjectValues(Status),
    default: Status.Active,
  })
  status: Status;

  @Prop({
    type: String,
    enum: getObjectValues(ProviderType),
  })
  type: ProviderType;
}

assertSameType<Provider, ProviderEntity>();
assertSameType<ProviderEntity, Provider>();

export const ProviderSchema = SchemaFactory.createForClass(ProviderEntity);

export type ProviderDocument = HydratedDocument<ProviderEntity> & {
  permissions?: PermissionDocument[];
};
