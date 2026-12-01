import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { HydratedDocument } from 'mongoose';
import type { Content } from 'shared';

@DatabaseEntity({ collection: 'contents' })
export class ContentEntity extends DatabaseEntityAbstract {
  @Prop()
  describe: string;
}

assertSameType<Content, ContentEntity>();
assertSameType<ContentEntity, Content>();

export const ContentSchema = SchemaFactory.createForClass(ContentEntity);

export type ContentDocument = HydratedDocument<ContentEntity>;
