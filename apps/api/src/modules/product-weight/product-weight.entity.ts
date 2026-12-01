import { Prop, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';

@DatabaseEntity({ collection: 'productWeights' })
export class ProductWeightEntity extends DatabaseEntityAbstract {
  @Prop()
  productId: string;

  @Prop()
  productName: string;

  @Prop()
  productUrl: string;

  @Prop()
  variants: string[];

  @Prop({ type: Object })
  properties: {
    weight: number;
  };
}

export const ProductWeightSchema = SchemaFactory.createForClass(ProductWeightEntity);
ProductWeightSchema.index({ productId: 1 }, { unique: true });

export type ProductWeightDocument = ProductWeightEntity & Document;
