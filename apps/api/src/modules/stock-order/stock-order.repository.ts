import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { StockOrderDocument } from './stock-order.entity';
import { StockOrderEntity } from './stock-order.entity';

@Injectable()
export class StockOrderRepository extends DatabaseRepositoryAbstract<StockOrderEntity, StockOrderDocument> {
  constructor(
    @InjectModel(StockOrderEntity.name)
    private readonly orderModel: Model<StockOrderEntity>,
  ) {
    super(orderModel);
  }
}
