import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { ContentDocument } from './content.entity';
import { ContentEntity } from './content.entity';

@Injectable()
export class ContentRepository extends DatabaseRepositoryAbstract<ContentEntity, ContentDocument> {
  constructor(
    @InjectModel(ContentEntity.name)
    private readonly contentModel: Model<ContentEntity>,
  ) {
    super(contentModel);
  }
}
