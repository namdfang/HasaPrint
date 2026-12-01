import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import {
  CreateFeedbackDto,
  CreateFeedbackResDto,
  GetFeedbackResDto,
  GetFeedbacksDto,
  GetFeedbacksResDto,
  ReplyFeedbackDto,
  UpdateFeedbackResDto,
  UpdateFeedbackStatusDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { FeedbackService } from './feedback.service';

@Controller('feedbacks')
@ApiTags('feedbacks')
export class FeedbackController {
  constructor(
    private readonly feedbackService: FeedbackService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Post()
  @Auth([])
  @ApiOperation({ summary: 'Create feedback' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CreateFeedbackResDto })
  async create(@Body() dto: CreateFeedbackDto, @AuthUser() user: UserDocument): Promise<CreateFeedbackResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createFeedback',
        method: 'POST',
        url: '/feedbacks',
        userId: user._id,
      }),
    });

    return { success: true, data: await this.feedbackService.createFeedback(dto, user) };
  }

  @Get()
  @Auth([])
  @ApiOperation({ summary: 'List feedbacks' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetFeedbacksResDto })
  async list(@Query() dto: GetFeedbacksDto, @AuthUser() user: UserDocument): Promise<GetFeedbacksResDto> {
    return { success: true, ...(await this.feedbackService.getFeedbacks(dto, user)) };
  }

  @Get(':feedbackId')
  @Auth([])
  @ApiOperation({ summary: 'Get feedback detail' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetFeedbackResDto })
  async detail(
    @Param('feedbackId') feedbackId: string,
    @AuthUser() user: UserDocument,
  ): Promise<GetFeedbackResDto> {
    return { success: true, data: await this.feedbackService.getFeedback(feedbackId, user) };
  }

  @Patch(':feedbackId/reply')
  @Auth([])
  @ApiOperation({ summary: 'Admin reply feedback' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: UpdateFeedbackResDto })
  async reply(
    @Param('feedbackId') feedbackId: string,
    @Body() dto: ReplyFeedbackDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateFeedbackResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'replyFeedback',
        method: 'PATCH',
        url: `/feedbacks/${feedbackId}/reply`,
        userId: user._id,
      }),
    });

    return { success: true, data: await this.feedbackService.replyFeedback(feedbackId, dto, user) };
  }

  @Patch(':feedbackId/status')
  @Auth([])
  @ApiOperation({ summary: 'Admin update feedback status' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: UpdateFeedbackResDto })
  async updateStatus(
    @Param('feedbackId') feedbackId: string,
    @Body() dto: UpdateFeedbackStatusDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateFeedbackResDto> {
    return { success: true, data: await this.feedbackService.updateStatus(feedbackId, dto, user) };
  }
}
