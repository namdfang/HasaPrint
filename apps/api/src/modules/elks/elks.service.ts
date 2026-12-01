/* eslint-disable @typescript-eslint/no-explicit-any */
import { Client } from '@elastic/elasticsearch';
import { Injectable } from '@nestjs/common';
import { myNanoid } from 'shared';

import { ApiConfigService } from '@/shared/services';

@Injectable()
export class ElksService {
  private readonly client: Client;

  constructor(private readonly configService: ApiConfigService) {
    this.client = new Client({
      node: this.configService.elasticsearch.host,
      auth: {
        apiKey: this.configService.elasticsearch.apiKey,
      },
      ssl: {
        rejectUnauthorized: false,
      },
    });
  }

  async search(index: string, query: any) {
    try {
      const res = await this.client.search({
        index,
        body: query,
      });
      const body = (res as any).body;
      const bodyHits = body?.hits;
      const data: any[] = bodyHits?.hits.map((item: any) => ({ ...item?._source }));
      const total = bodyHits?.total || 0;

      return {
        data,
        total,
      };
    } catch (error) {
      console.log(error);
    }
  }

  async index(index: string, id: string, body: any) {
    try {
      const ts = new Date();
      const indexPure = index.replace('-*', '');
      const indexWithTime = `${indexPure}-${ts.getUTCFullYear()}.${ts.getUTCMonth()}`;
      const bodyWithTime = { ...body, ts: ts.toISOString() };

      await this.client.index({
        index: indexWithTime,
        id,
        type: '_doc',
        body: bodyWithTime,
      });
    } catch (error) {
      console.log(error);
    }
  }

  async logAction(action: any) {
    await this.index(this.configService.elasticsearch.userActionIndex, myNanoid(), action);
  }

  async searchAction(query: any) {
    return await this.search(this.configService.elasticsearch.userActionIndex, query);
  }
}
