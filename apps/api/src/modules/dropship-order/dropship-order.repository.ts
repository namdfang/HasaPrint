import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { DropShipOrderDocument } from './dropship-order.entity';
import { DropShipOrderEntity } from './dropship-order.entity';

@Injectable()
export class DropShipOrderRepository extends DatabaseRepositoryAbstract<DropShipOrderEntity, DropShipOrderDocument> {
  constructor(
    @InjectModel(DropShipOrderEntity.name)
    private readonly orderModel: Model<DropShipOrderEntity>,
  ) {
    super(orderModel);
  }
}
