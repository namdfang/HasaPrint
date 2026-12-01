import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { WebhookConsumer } from './webhook.consumer';
import { WebhookController } from './webhook.controller';
import { WebhookEntity, WebhookSchema } from './webhook.entity';
import { WebhookRepository } from './webhook.repository';
import { WebhookService } from './webhook.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: WebhookEntity.name,
        schema: WebhookSchema,
      },
    ]),
  ],
  controllers: [WebhookController],
  providers: [WebhookService, WebhookRepository, WebhookConsumer],
  exports: [WebhookService],
})
export class WebhookModule {}
