import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { NexusProductCodeDocument } from './nexus-product-code.entity';
import { NexusProductCodeEntity } from './nexus-product-code.entity';

@Injectable()
export class NexusProductCodeRepository extends DatabaseRepositoryAbstract<NexusProductCodeEntity, NexusProductCodeDocument> {
  constructor(
    @InjectModel(NexusProductCodeEntity.name)
    private readonly nexusProductCodeModel: Model<NexusProductCodeEntity>,
  ) {
    super(nexusProductCodeModel);
  }
}
