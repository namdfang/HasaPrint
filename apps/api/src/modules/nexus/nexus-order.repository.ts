import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { NexusOrderDocument } from './nexus-order.entity';
import { NexusOrderEntity } from './nexus-order.entity';

@Injectable()
export class NexusOrderRepository extends DatabaseRepositoryAbstract<NexusOrderEntity, NexusOrderDocument> {
  constructor(
    @InjectModel(NexusOrderEntity.name)
    private readonly nexusOrderModel: Model<NexusOrderEntity>,
  ) {
    super(nexusOrderModel);
  }
}
