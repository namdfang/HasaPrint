import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { ApiKeyDocument } from './api-key.entity';
import { ApiKeyEntity } from './api-key.entity';

@Injectable()
export class ApiKeyRepository extends DatabaseRepositoryAbstract<ApiKeyEntity, ApiKeyDocument> {
  constructor(
    @InjectModel(ApiKeyEntity.name)
    private readonly apiKeyModel: Model<ApiKeyEntity>,
  ) {
    super(apiKeyModel);
  }
}
