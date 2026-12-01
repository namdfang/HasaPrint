import { DatabaseEntityAbstract } from 'core';
import { DatabaseEntity } from 'core';
import { assertSameType } from 'core';
import { Prop, SchemaFactory } from '@nestjs/mongoose';
import type { ProductVariantLog } from 'shared';
import type { HydratedDocument } from 'mongoose';

@DatabaseEntity({ collection: 'productVariantLogs' })
export class ProductVariantLogEntity extends DatabaseEntityAbstract {
  @Prop()
  productVariantId: string;

  @Prop()
  after: string;

  @Prop()
  before: string;

  @Prop()
  userId: string;

  @Prop()
  field: string;

  @Prop()
  type: string;

  @Prop()
  note: string;
}

assertSameType<ProductVariantLog, ProductVariantLogEntity>();
assertSameType<ProductVariantLogEntity, ProductVariantLog>();

export const ProductVariantLogsSchema = SchemaFactory.createForClass(ProductVariantLogEntity);

export type ProductVariantLogDocument = HydratedDocument<ProductVariantLogEntity>;
