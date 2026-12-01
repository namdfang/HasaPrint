import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { WebhookDocument } from './webhook.entity';
import { WebhookEntity } from './webhook.entity';
@Injectable()
export class WebhookRepository extends DatabaseRepositoryAbstract<WebhookEntity, WebhookDocument> {
  constructor(
    @InjectModel(WebhookEntity.name)
    private readonly webhookModel: Model<WebhookEntity>,
  ) {
    super(webhookModel);
  }
}
