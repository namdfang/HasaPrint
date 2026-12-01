import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { StoreDocument } from './store.entity';
import { StoreEntity } from './store.entity';
@Injectable()
export class StoreRepository extends DatabaseRepositoryAbstract<StoreEntity, StoreDocument> {
  constructor(
    @InjectModel(StoreEntity.name)
    private readonly storeModel: Model<StoreEntity>,
  ) {
    super(storeModel);
  }
}
