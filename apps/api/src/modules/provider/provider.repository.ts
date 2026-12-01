import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { ProviderDocument } from '../provider/provider.entity';
import { ProviderEntity } from '../provider/provider.entity';
@Injectable()
export class ProviderRepository extends DatabaseRepositoryAbstract<ProviderEntity, ProviderDocument> {
  constructor(
    @InjectModel(ProviderEntity.name)
    private readonly providerModel: Model<ProviderEntity>,
  ) {
    super(providerModel);
  }
}
