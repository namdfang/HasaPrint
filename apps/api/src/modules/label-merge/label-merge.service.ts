import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { Injectable } from '@nestjs/common';
import type { CreateLabelMergeDto, LabelMerge, PageQueryDto } from 'shared';
import { LabelMergeStatus } from 'shared';

import { ApiConfigService } from '@/shared/services';

import type { UserDocument } from '../user/user.entity';
import { LabelMergeRepository } from './label-merge.repository';

@Injectable()
export class LabelMergeService {
  constructor(
    private readonly labelMergeRepository: LabelMergeRepository,
    private readonly amqpConnection: AmqpConnection,
    private readonly configService: ApiConfigService,
  ) {}

  async createLabelMerge(createLabelMergeDto: CreateLabelMergeDto, user: UserDocument): Promise<LabelMerge> {
    const orderIds = [...new Set(createLabelMergeDto.orderIds)];

    const labelMerge = await this.labelMergeRepository.create<LabelMerge>({
      userId: user._id,
      orderIds,
      totalOrders: orderIds.length,
      status: LabelMergeStatus.Pending,
    });

    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.label-merge.merge',
      {
        labelMergeId: `${labelMerge._id}`,
      },
    );

    return labelMerge;
  }

  async getLabelMerges(pageQueryDto: PageQueryDto): Promise<{ data: LabelMerge[]; total: number }> {
    const { page, limit } = pageQueryDto;

    const { data, total } = await this.labelMergeRepository.findAllAndCount<LabelMerge>(
      {},
      {
        paging: {
          skip: limit * (page - 1),
          limit,
        },
        sort: {
          createdAt: -1,
        },
        populate: [{ path: 'user', select: ['email', 'fullName'] }],
      },
    );

    const bucketName = process.env.AWS_S3_IMAGES_BUCKET_NAME || '';
    const stripBucket = (path: string) =>
      bucketName && path.startsWith(bucketName + '/') ? path.slice(bucketName.length + 1) : path;

    return {
      data: data.map((labelMerge) => ({
        ...labelMerge,
        url: labelMerge.url ? `${this.configService.cdn.url}/${stripBucket(labelMerge.url)}` : undefined,
      })),
      total,
    };
  }
}
