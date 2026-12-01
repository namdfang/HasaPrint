import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { LineItemDocument } from './order-item.entity';
import { LineItemEntity } from './order-item.entity';

@Injectable()
export class LineItemRepository extends DatabaseRepositoryAbstract<LineItemEntity, LineItemDocument> {
  constructor(
    @InjectModel(LineItemEntity.name)
    private readonly lineItemModel: Model<LineItemEntity>,
  ) {
    super(lineItemModel);
  }
}
