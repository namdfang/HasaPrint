import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { StockLineItemDocument } from './stock-order-item.entity';
import { StockLineItemEntity } from './stock-order-item.entity';

@Injectable()
export class StockLineItemRepository extends DatabaseRepositoryAbstract<StockLineItemEntity, StockLineItemDocument> {
  constructor(
    @InjectModel(StockLineItemEntity.name)
    private readonly lineItemModel: Model<StockLineItemEntity>,
  ) {
    super(lineItemModel);
  }
}
