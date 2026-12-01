import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { DropShipLineItemDocument } from './dropship-order-item.entity';
import { DropShipLineItemEntity } from './dropship-order-item.entity';

@Injectable()
export class DropShipLineItemRepository extends DatabaseRepositoryAbstract<
  DropShipLineItemEntity,
  DropShipLineItemDocument
> {
  constructor(
    @InjectModel(DropShipLineItemEntity.name)
    private readonly lineItemModel: Model<DropShipLineItemEntity>,
  ) {
    super(lineItemModel);
  }
}
