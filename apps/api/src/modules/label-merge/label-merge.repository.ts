import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { LabelMergeDocument } from './label-merge.entity';
import { LabelMergeEntity } from './label-merge.entity';

@Injectable()
export class LabelMergeRepository extends DatabaseRepositoryAbstract<LabelMergeEntity, LabelMergeDocument> {
  constructor(
    @InjectModel(LabelMergeEntity.name)
    private readonly labelMergeModel: Model<LabelMergeEntity>,
  ) {
    super(labelMergeModel);
  }
}
