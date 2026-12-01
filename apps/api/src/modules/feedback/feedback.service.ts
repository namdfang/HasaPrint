import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { FilterQuery } from 'mongoose';
import type {
  CreateFeedbackDto,
  Feedback,
  GetFeedbacksDto,
  ReplyFeedbackDto,
  UpdateFeedbackStatusDto,
} from 'shared';
import { FeedbackStatus, RoleType } from 'shared';
import { Logger } from 'winston';

import { parseUrls } from '@/utils';

import { ImageRepository } from '../upload/image.repository';
import { UserRepository } from '../user/user.repository';
import type { UserDocument } from '../user/user.entity';
import type { FeedbackEntity } from './feedback.entity';
import { FeedbackRepository } from './feedback.repository';

@Injectable()
export class FeedbackService {
  constructor(
    private readonly feedbackRepository: FeedbackRepository,
    private readonly userRepository: UserRepository,
    private readonly imageRepository: ImageRepository,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  private isAdmin(user: UserDocument): boolean {
    return (user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin);
  }

  async createFeedback(dto: CreateFeedbackDto, user: UserDocument): Promise<Feedback> {
    const feedback = await this.feedbackRepository.create({
      userId: user._id,
      isAnonymous: dto.isAnonymous ?? false,
      type: dto.type,
      title: dto.title,
      content: dto.content,
      imageIds: dto.imageIds ?? [],
      status: FeedbackStatus.Open,
      replies: [],
    });

    return this.toResponse((feedback as any).toObject ? (feedback as any).toObject() : feedback, user, true);
  }

  async getFeedbacks(
    dto: GetFeedbacksDto,
    user: UserDocument,
  ): Promise<{ data: Feedback[]; total: number; unrepliedCount?: number }> {
    const { limit, page, type, status, scope } = dto;
    const skip = limit * (page - 1);

    const filter: FilterQuery<FeedbackEntity> = {};
    const isAdminUser = this.isAdmin(user);

    if (!isAdminUser || scope === 'mine') {
      filter.userId = user._id;
    }

    if (type) {
      filter.type = type;
    }

    if (status) {
      filter.status = status;
    }

    const { data, total } = await this.feedbackRepository.findAllAndCount(filter, {
      paging: { skip, limit },
      sort: { createdAt: -1 },
    });

    const ownerIds = [...new Set(data.map((feedback) => feedback.userId))];
    const replyUserIds = [
      ...new Set(
        data.flatMap((feedback) => (feedback.replies || []).map((r: any) => r.repliedById)).filter(Boolean) as string[],
      ),
    ];
    const allUserIds = [...new Set([...ownerIds, ...replyUserIds])];
    const users = allUserIds.length
      ? await this.userRepository.findAll({ _id: { $in: allUserIds } }, { select: ['_id', 'fullName', 'email'] })
      : [];
    const userMap = new Map(users.map((u) => [u._id, u]));

    const imageIds = [
      ...new Set([
        ...data.flatMap((feedback) => feedback.imageIds || []),
        ...data.flatMap((feedback) => (feedback.replies || []).flatMap((r: any) => r.imageIds || [])),
      ]),
    ];
    const images = imageIds.length
      ? await this.imageRepository.findAll(
          { _id: { $in: imageIds } },
          { select: ['_id', 'url', 'previewUrl', 'thumbUrl', 'isGoogleDrive'] },
        )
      : [];
    const imageMap = new Map(images.map((img) => [img._id, img]));

    const mappedData = data.map((feedback) => this.buildResponse(feedback, userMap, imageMap, isAdminUser));

    let unrepliedCount: number | undefined;

    if (isAdminUser) {
      unrepliedCount = await this.feedbackRepository.getTotal({
        status: { $in: [FeedbackStatus.Open] },
      });
    }

    return { data: mappedData, total, unrepliedCount };
  }

  async getFeedback(feedbackId: string, user: UserDocument): Promise<Feedback> {
    const feedback = await this.feedbackRepository.findOneById(feedbackId);

    if (!feedback) {
      throw new NotFoundException('Feedback not found');
    }

    const isAdminUser = this.isAdmin(user);

    if (!isAdminUser && feedback.userId !== user._id) {
      throw new ForbiddenException('You can only view your own feedback');
    }

    return this.toResponse(feedback, user, isAdminUser);
  }

  async replyFeedback(feedbackId: string, dto: ReplyFeedbackDto, user: UserDocument): Promise<Feedback> {
    const feedback = await this.feedbackRepository.findOneById(feedbackId);

    if (!feedback) {
      throw new NotFoundException('Feedback not found');
    }

    const isAdminUser = this.isAdmin(user);
    const isOwner = feedback.userId === user._id;

    if (!isAdminUser && !isOwner) {
      throw new ForbiddenException('You can only reply to your own feedback');
    }

    const newReply = {
      content: dto.content,
      imageIds: dto.imageIds ?? [],
      repliedById: user._id,
      repliedAt: new Date(),
      isAdminReply: isAdminUser,
    };

    const newStatus =
      isAdminUser && feedback.status === FeedbackStatus.Open ? FeedbackStatus.InProgress : feedback.status;

    this.logger.info({
      message: JSON.stringify({
        action: 'replyFeedback.push',
        feedbackId,
        replyImageCount: newReply.imageIds.length,
        imageIds: newReply.imageIds,
      }),
    });

    const updated = await this.feedbackRepository.findOneByIdAndUpdate(feedbackId, {
      $push: { replies: newReply },
      $set: { status: newStatus },
    } as any);

    return this.toResponse(updated!, user, isAdminUser);
  }

  async updateStatus(feedbackId: string, dto: UpdateFeedbackStatusDto, user: UserDocument): Promise<Feedback> {
    if (!this.isAdmin(user)) {
      throw new ForbiddenException('Only admin can update status');
    }

    const feedback = await this.feedbackRepository.findOneByIdAndUpdate(feedbackId, { status: dto.status });

    if (!feedback) {
      throw new NotFoundException('Feedback not found');
    }

    return this.toResponse(feedback, user, true);
  }

  private async toResponse(feedback: any, viewer: UserDocument, isAdminViewer: boolean): Promise<Feedback> {
    const replyUserIds = (feedback.replies || []).map((r: any) => r.repliedById).filter(Boolean) as string[];
    const userIds = [...new Set([feedback.userId, ...replyUserIds].filter(Boolean))];

    const users = userIds.length
      ? await this.userRepository.findAll({ _id: { $in: userIds } }, { select: ['_id', 'fullName', 'email'] })
      : [];
    const userMap = new Map(users.map((u) => [u._id, u]));

    const imageIds = [
      ...new Set([
        ...((feedback.imageIds as string[]) || []),
        ...((feedback.replies || []).flatMap((r: any) => r.imageIds || []) as string[]),
      ]),
    ];
    const images = imageIds.length
      ? await this.imageRepository.findAll(
          { _id: { $in: imageIds } },
          { select: ['_id', 'url', 'previewUrl', 'thumbUrl', 'isGoogleDrive'] },
        )
      : [];
    const imageMap = new Map(images.map((img) => [img._id, img]));

    return this.buildResponse(feedback, userMap, imageMap, isAdminViewer);
  }

  private buildResponse(
    feedback: any,
    userMap: Map<string, any>,
    imageMap: Map<string, any>,
    isAdminViewer: boolean,
  ): Feedback {
    const owner = userMap.get(feedback.userId) || null;
    const showUserInfo = isAdminViewer || !feedback.isAnonymous;

    const mapImages = (ids: string[] = []) =>
      ids
        .map((id) => imageMap.get(id))
        .filter(Boolean)
        .map((img: any) => {
          const copy = { ...(img.toObject ? img.toObject() : img) };
          parseUrls(copy);

          return {
            _id: copy._id,
            url: copy.url,
            previewUrl: copy.previewUrl,
            thumbUrl: copy.thumbUrl,
          };
        });

    const replies = (feedback.replies || []).map((r: any) => {
      const replier = userMap.get(r.repliedById);
      const canShowReplierName = showUserInfo || r.isAdminReply;

      return {
        _id: r._id?.toString?.() ?? r._id,
        content: r.content,
        imageIds: r.imageIds || [],
        images: mapImages(r.imageIds || []),
        repliedById: r.repliedById,
        repliedAt: r.repliedAt,
        repliedByName: canShowReplierName ? replier?.fullName : undefined,
        isAdminReply: !!r.isAdminReply,
      };
    });

    return {
      _id: feedback._id,
      userId: feedback.userId,
      userName: showUserInfo ? owner?.fullName : undefined,
      userEmail: showUserInfo ? owner?.email : undefined,
      isAnonymous: feedback.isAnonymous,
      type: feedback.type,
      title: feedback.title,
      content: feedback.content,
      imageIds: feedback.imageIds || [],
      images: mapImages(feedback.imageIds || []),
      status: feedback.status,
      replies,
      createdAt: feedback.createdAt,
      updatedAt: feedback.updatedAt,
    };
  }
}
