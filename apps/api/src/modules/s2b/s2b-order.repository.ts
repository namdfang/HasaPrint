import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { S2bOrderDocument } from './s2b-order.entity';
import { S2bOrderEntity } from './s2b-order.entity';

@Injectable()
export class S2bOrderRepository extends DatabaseRepositoryAbstract<S2bOrderEntity, S2bOrderDocument> {
  constructor(
    @InjectModel(S2bOrderEntity.name)
    private readonly s2bOrderModel: Model<S2bOrderEntity>,
  ) {
    super(s2bOrderModel);
  }
}
