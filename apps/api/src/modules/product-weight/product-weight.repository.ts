import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { ProductWeightDocument } from './product-weight.entity';
import { ProductWeightEntity } from './product-weight.entity';

@Injectable()
export class ProductWeightRepository extends DatabaseRepositoryAbstract<ProductWeightEntity, ProductWeightDocument> {
  constructor(
    @InjectModel(ProductWeightEntity.name)
    private readonly productWeightModel: Model<ProductWeightEntity>,
  ) {
    super(productWeightModel);
  }
}
