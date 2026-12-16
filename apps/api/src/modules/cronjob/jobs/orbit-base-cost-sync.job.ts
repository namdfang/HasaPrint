import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Model } from 'mongoose';
import { IN_PRODUCTION_ONWARD_STATUSES } from 'shared';
import { Logger } from 'winston';

import { OrderRepository } from '@/modules/order/order.repository';
import { OrbitService } from '@/modules/orbit/orbit.service';

const CHUNK = 100;

// Mỗi giờ: đơn từ InProduction trở đi (IN_PRODUCTION_ONWARD_STATUSES — InProduction/InTransit/Delivered/
// Canceled/Refunded) nhưng CHƯA có baseCost → tra orbit funds theo externalId (= platformOid) → fill
// baseCost = realTotalAmount. Trước đây chỉ quét đúng InProduction nên đơn trôi sang trạng thái khác
// trước khi nhà máy trả dữ liệu bị kẹt null vĩnh viễn — đã mở rộng sang cả các trạng thái sau đó.
// Đơn đã có baseCost thì bỏ qua (không gọi lại), nên tải tăng dần rồi tắt dần.
// Đơn không tra được funds bằng externalId gốc được thử lại đúng 1 lần với externalId + "-1" trong cùng lượt chạy.
@Injectable()
export class OrbitBaseCostSyncJob {
  constructor(
    @Inject('winston')
    private readonly logger: Logger,
    private readonly orderRepository: OrderRepository,
    private readonly orbitService: OrbitService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR, { name: 'ORBIT-BASE-COST-SYNC' })
  async syncOrbitBaseCost(): Promise<{ scanned: number; updated: number }> {
    try {
      // baseCost: null khớp cả document thiếu field lẫn null (Mongo). externalId là platformOid để query funds.
      const orders = await this.orderRepository.findAll(
        {
          status: { $in: IN_PRODUCTION_ONWARD_STATUSES },
          baseCost: null,
          externalId: { $exists: true, $nin: [null, ''] },
        },
        { select: ['_id', 'externalId', 'createdAt'] },
      );

      if (orders.length === 0) {
        this.logger.info('[ORBIT-BASE-COST-SYNC] run: no order missing baseCost');

        return { scanned: 0, updated: 0 };
      }

      this.logger.info(`[ORBIT-BASE-COST-SYNC] run: scanning ${orders.length} order(s) missing baseCost`);

      const account = await this.orbitService.resolveActiveAccountKey();
      // Model không ràng buộc kiểu cho bulkWrite — filter { baseCost: null } (khớp cả missing lẫn null) không
      // hợp lệ với Filter<OrderEntity> (field number), nhưng đúng ở runtime Mongo.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const model = (await this.orderRepository.model()) as unknown as Model<any>;
      let updated = 0;

      for (let i = 0; i < orders.length; i += CHUNK) {
        const batch = orders.slice(i, i + CHUNK);
        const externalIds = batch.map((order) => order.externalId).filter(Boolean) as string[];

        if (externalIds.length === 0) {
          continue;
        }

        // Khung thời gian bao trùm batch (kết quả vẫn bị giới hạn bởi platformOidList nên không tải thừa).
        const oldest = batch.reduce((min, order) => {
          const createdAt = order.createdAt ? new Date(order.createdAt).getTime() : Date.now();

          return createdAt < min ? createdAt : min;
        }, Date.now());
        const from = new Date(oldest - 24 * 3_600_000);
        const to = new Date(Date.now() + 24 * 3_600_000);

        let funds: Map<string, number>;

        try {
          // eslint-disable-next-line no-await-in-loop
          funds = await this.orbitService.fetchOrderFundsByPlatformOids(account, externalIds, from, to);
        } catch (error) {
          this.logger.error(`[ORBIT-BASE-COST-SYNC] batch funds lookup failed: ${(error as Error).message}`);
          continue;
        }

        // Đơn vẫn chưa có funds (combo/multi-item có thể lưu dưới platformOid dạng "{oid}-1") → thử lại 1 lần với hậu tố -1.
        const missing = batch.filter((order) => order.externalId && !((funds.get(order.externalId) ?? 0) > 0));

        if (missing.length > 0) {
          const retryIds = missing.map((order) => `${order.externalId}-1`);

          try {
            // eslint-disable-next-line no-await-in-loop
            const retryFunds = await this.orbitService.fetchOrderFundsByPlatformOids(account, retryIds, from, to);

            for (const order of missing) {
              const retryAmount = retryFunds.get(`${order.externalId}-1`);

              if (retryAmount !== undefined && retryAmount > 0) {
                funds.set(order.externalId as string, retryAmount);
              }
            }
          } catch (error) {
            this.logger.error(`[ORBIT-BASE-COST-SYNC] retry (-1) funds lookup failed: ${(error as Error).message}`);
          }
        }

        const ops = batch
          .filter((order) => order.externalId && (funds.get(order.externalId) ?? 0) > 0)
          .map((order) => ({
            updateOne: {
              // guard baseCost null phòng race với import thủ công giữa chừng.
              filter: { _id: order._id, baseCost: null },
              update: { $set: { baseCost: funds.get(order.externalId as string) as number } },
            },
          }));

        if (ops.length > 0) {
          // eslint-disable-next-line no-await-in-loop
          await model.bulkWrite(ops, { ordered: false });
          updated += ops.length;
        }
      }

      if (updated > 0) {
        this.logger.info(`[ORBIT-BASE-COST-SYNC] filled baseCost for ${updated} order(s)`);
      }

      return { scanned: orders.length, updated };
    } catch (error) {
      this.logger.error(`[ORBIT-BASE-COST-SYNC] failed: ${(error as Error).message}`);

      return { scanned: 0, updated: 0 };
    }
  }
}
