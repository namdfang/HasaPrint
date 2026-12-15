import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Logger } from 'winston';

import { S2bService } from './s2b.service';

// Mỗi 30 phút: kéo trạng thái các đơn đã đẩy S2B chưa xong (chưa gửi hàng / chưa hủy) về bảng s2bOrders.
@Injectable()
export class S2bOrderSyncJob {
  constructor(
    @Inject('winston') private readonly logger: Logger,
    private readonly s2bService: S2bService,
  ) {}

  @Cron(CronExpression.EVERY_30_MINUTES, { name: 'S2B-ORDER-SYNC' })
  async run(): Promise<void> {
    try {
      await this.s2bService.syncOrders();
    } catch (error) {
      this.logger.error(`[S2B-ORDER-SYNC] ${(error as Error).message}`);
    }
  }
}
