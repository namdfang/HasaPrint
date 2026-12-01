import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { PriceGroupDocument } from './price-group.entity';
import { PriceGroupEntity } from './price-group.entity';

@Injectable()
export class PriceGroupRepository extends DatabaseRepositoryAbstract<PriceGroupEntity, PriceGroupDocument> {
  constructor(
    @InjectModel(PriceGroupEntity.name)
    private readonly priceGroupModel: Model<PriceGroupEntity>,
  ) {
    super(priceGroupModel);
  }
}
