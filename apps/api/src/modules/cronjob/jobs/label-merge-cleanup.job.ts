import { Inject, Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AwsS3Service } from 'core';
import { LabelMergeStatus } from 'shared';
import { Logger } from 'winston';

import { LabelMergeRepository } from '@/modules/label-merge/label-merge.repository';

@Injectable()
export class LabelMergeCleanupJob {
  constructor(
    @Inject('winston')
    private readonly logger: Logger,
    private readonly labelMergeRepository: LabelMergeRepository,
    private readonly awsS3Service: AwsS3Service,
  ) {}

  // Xoá file PDF gộp label trên R2 sau khi hết hạn (7 ngày), đánh dấu record Expired
  @Cron('0 30 2 * * *', {
    name: 'LABEL-MERGE-CLEANUP',
  })
  async cleanupExpiredLabelMerges() {
    this.logger.info('=== CronJob LABEL-MERGE-CLEANUP: Run ===');

    try {
      const expiredMerges = await this.labelMergeRepository.findAll({
        status: LabelMergeStatus.Done,
        expiresAt: { $lte: new Date() },
      });

      if (expiredMerges.length === 0) {
        return;
      }

      const keys = expiredMerges.map((labelMerge) => labelMerge.fileKey).filter(Boolean) as string[];

      if (keys.length > 0) {
        const result = await this.awsS3Service.deleteMultiImages(keys);

        if (!result.success) {
          this.logger.error(`CronJob LABEL-MERGE-CLEANUP: delete R2 objects failed - ${result.message}`);

          return;
        }
      }

      for (const labelMerge of expiredMerges) {
        await this.labelMergeRepository.updateOne(
          { _id: labelMerge._id },
          { status: LabelMergeStatus.Expired, url: '', fileKey: '' },
        );
      }

      this.logger.info(`CronJob LABEL-MERGE-CLEANUP: expired ${expiredMerges.length} label merges`);
    } catch (error) {
      this.logger.error(`CronJob LABEL-MERGE-CLEANUP: ${(error as Error).message}`);
    }
  }
}
