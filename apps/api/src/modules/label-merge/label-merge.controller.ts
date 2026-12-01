import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { CreateLabelMergeDto, CreateLabelMergeResDto, GetLabelMergesResDto, PageQueryDto, RoleType } from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { LabelMergeService } from './label-merge.service';

@Controller('label-merges')
@ApiTags('label-merges')
export class LabelMergeController {
  constructor(
    private readonly labelMergeService: LabelMergeService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Post()
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Merge shipping labels of selected orders into one PDF (async)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CreateLabelMergeResDto })
  async createLabelMerge(
    @Body() createLabelMergeDto: CreateLabelMergeDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateLabelMergeResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createLabelMerge',
        method: 'POST',
        url: '/label-merges',
        userId: user._id,
        count: createLabelMergeDto.orderIds.length,
      }),
    });

    return { success: true, data: await this.labelMergeService.createLabelMerge(createLabelMergeDto, user) };
  }

  @Get()
  @Auth([RoleType.Admin])
  @ApiOperation({ summary: 'Get label merge history' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetLabelMergesResDto })
  async getLabelMerges(
    @Query() pageQueryDto: PageQueryDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetLabelMergesResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getLabelMerges',
        method: 'GET',
        url: '/label-merges',
        userId: user._id,
      }),
    });

    return { success: true, ...(await this.labelMergeService.getLabelMerges(pageQueryDto)) };
  }
}
