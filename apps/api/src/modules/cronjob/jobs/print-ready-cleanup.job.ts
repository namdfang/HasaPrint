import { Inject, Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Logger } from 'winston';

import { UploadService } from '@/modules/upload/upload.service';

@Injectable()
export class PrintReadyCleanupJob {
  constructor(
    @Inject('winston')
    private readonly logger: Logger,
    private readonly uploadService: UploadService,
  ) {}

  // Dọn file print-ready local theo TUỔI (createdAt) quá PRINT_READY_RETENTION_DAYS ngày (mặc định 1) —
  // KHÔNG quan tâm đã đẩy orbit thành công hay chưa, vì check "đã có design" chỉ dựa vào URL trong `orbitUploads`
  // (xem OrderService.pushOneImageToOrbit), không phụ thuộc file local. PRINT_READY_DIR trước đây không có cơ
  // chế dọn nào, file tích tụ vô hạn theo số đơn gây đầy đĩa VPS.
  // Đã test thành công 2026-10-14 (810 ảnh cleared) — xem log ở /var/log hoặc query trực tiếp DB vì logger
  // level 'activity' ở production đang bị cấu hình sai, chặn hết info/error log ra console (bug pre-existing,
  // không liên quan job này — cần fix riêng ở apps/api/src/app.module.ts WinstonModule.forRootAsync).
  @Cron('0 15 2 * * *', {
    name: 'PRINT-READY-CLEANUP',
  })
  async cleanupOldPrintReadyFiles() {
    this.logger.info('=== CronJob PRINT-READY-CLEANUP: Run ===');

    try {
      const retentionDays = Number(process.env.PRINT_READY_RETENTION_DAYS) || 1;
      const result = await this.uploadService.cleanupOldPrintReadyFiles(retentionDays);

      this.logger.info(
        `CronJob PRINT-READY-CLEANUP: scanned ${result.scanned}, deleted ${result.deleted} (retention ${retentionDays}d)`,
      );
    } catch (error) {
      this.logger.error(`CronJob PRINT-READY-CLEANUP: ${(error as Error).message}`);
    }
  }
}
