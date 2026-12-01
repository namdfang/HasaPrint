import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { IssueDocument } from './issue.entity';
import { IssueEntity } from './issue.entity';
@Injectable()
export class IssueRepository extends DatabaseRepositoryAbstract<IssueEntity, IssueDocument> {
  constructor(
    @InjectModel(IssueEntity.name)
    private readonly issueModel: Model<IssueEntity>,
  ) {
    super(issueModel);
  }
}
