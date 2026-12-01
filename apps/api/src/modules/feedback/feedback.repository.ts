import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { FeedbackDocument } from './feedback.entity';
import { FeedbackEntity } from './feedback.entity';

@Injectable()
export class FeedbackRepository extends DatabaseRepositoryAbstract<FeedbackEntity, FeedbackDocument> {
  constructor(
    @InjectModel(FeedbackEntity.name)
    private readonly feedbackModel: Model<FeedbackEntity>,
  ) {
    super(feedbackModel);
  }
}
