import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { TrackingDocument } from './tracking.entity';
import { TrackingEntity } from './tracking.entity';

@Injectable()
export class TrackingRepository extends DatabaseRepositoryAbstract<TrackingEntity, TrackingDocument> {
  constructor(
    @InjectModel(TrackingEntity.name)
    private readonly trackingModel: Model<TrackingEntity>,
  ) {
    super(trackingModel);
  }
}
