import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Logger } from 'winston';

import { NexusService } from './nexus.service';

// Mỗi 30 phút: kéo trạng thái các đơn đã đẩy Nexus chưa xong (chưa gửi hàng / chưa hủy) về bảng nexusOrders.
@Injectable()
export class NexusOrderSyncJob {
  constructor(
    @Inject('winston') private readonly logger: Logger,
    private readonly nexusService: NexusService,
  ) {}

  @Cron(CronExpression.EVERY_30_MINUTES, { name: 'NEXUS-ORDER-SYNC' })
  async run(): Promise<void> {
    try {
      await this.nexusService.syncOrders();
    } catch (error) {
      this.logger.info({ message: `[NEXUS-ORDER-SYNC] ${(error as Error).message}` });
    }
  }
}
