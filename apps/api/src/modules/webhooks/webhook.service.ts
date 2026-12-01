import { BadRequestException, Injectable } from '@nestjs/common';
import type { CreateWebhookDto, GetWebhooksDto, GetWebhooksResDto, UpdateWebhookDto } from 'shared';
import { Status } from 'shared';

import type { UserDocument } from '../user/user.entity';
import type { WebhookDocument, WebhookEntity } from './webhook.entity';
import { WebhookRepository } from './webhook.repository';
import { escapeRegExp } from '@/utils';

@Injectable()
export class WebhookService {
  constructor(private webhookRepository: WebhookRepository) {}

  async getWebhooks(getWebhooksDto: GetWebhooksDto, user: UserDocument): Promise<GetWebhooksResDto> {
    const { search, limit, page, sort, order, topic } = getWebhooksDto;

    let filterQuery = {};
    const regexSearch = {
      $regex: escapeRegExp(search),
      $options: 'i',
    };

    if (topic) {
      filterQuery = { ...filterQuery, topic };
    }

    if (search) {
      filterQuery = { ...filterQuery, $or: [{ name: search }, { name: regexSearch }] };
    }

    filterQuery = {
      ...filterQuery,
      userId: user._id,
    };

    return await this.webhookRepository.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
    });
  }

  async createWebhook(createWebhookDto: CreateWebhookDto, user: UserDocument): Promise<WebhookDocument> {
    const newWebhook: WebhookEntity = {
      ...createWebhookDto,
      userId: user._id,
      status: Status.Active,
    };

    return this.webhookRepository.create(newWebhook);
  }

  async getWebhook(webhookId: string): Promise<WebhookDocument> {
    const webhook = await this.webhookRepository.findOneById(webhookId);

    if (!webhook) {
      throw new BadRequestException('Webhook not found');
    }

    return webhook;
  }

  async updateWebhook(webhookId: string, updateWebhookDto: UpdateWebhookDto): Promise<WebhookEntity> {
    const webhook = await this.webhookRepository.findOneByIdAndUpdate(webhookId, {
      $set: {
        ...updateWebhookDto,
      },
    });

    if (!webhook) {
      throw new BadRequestException('Webhook not found');
    }

    return webhook;
  }
}
