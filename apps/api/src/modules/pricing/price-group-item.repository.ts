import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { PriceGroupItemDocument } from './price-group-item.entity';
import { PriceGroupItemEntity } from './price-group-item.entity';

@Injectable()
export class PriceGroupItemRepository extends DatabaseRepositoryAbstract<PriceGroupItemEntity, PriceGroupItemDocument> {
  constructor(
    @InjectModel(PriceGroupItemEntity.name)
    private readonly priceGroupItemModel: Model<PriceGroupItemEntity>,
  ) {
    super(priceGroupItemModel);
  }
}
