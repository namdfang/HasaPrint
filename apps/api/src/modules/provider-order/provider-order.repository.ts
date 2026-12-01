import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { ProviderOrderDocument } from './provider-order.entity';
import { ProviderOrderEntity } from './provider-order.entity';

@Injectable()
export class ProviderOrderRepository extends DatabaseRepositoryAbstract<ProviderOrderEntity, ProviderOrderDocument> {
  constructor(
    @InjectModel(ProviderOrderEntity.name)
    private readonly providerOrderModel: Model<ProviderOrderEntity>,
  ) {
    super(providerOrderModel);
  }
}
