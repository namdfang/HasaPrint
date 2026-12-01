import { DatabaseRepositoryAbstract } from 'core';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import type { ProductVariantLogDocument } from './product-variant-log.entity';
import { ProductVariantLogEntity } from './product-variant-log.entity';

@Injectable()
export class ProductVariantLogRepository extends DatabaseRepositoryAbstract<
  ProductVariantLogEntity,
  ProductVariantLogDocument
> {
  constructor(
    @InjectModel(ProductVariantLogEntity.name)
    private readonly productVariantLogModel: Model<ProductVariantLogEntity>,
  ) {
    super(productVariantLogModel);
  }
}
