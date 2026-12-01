import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import type { GenerateIssueResDto } from 'shared';
import {
  CheckOrderResDto,
  CreateIssueResDto,
  CreateIssuesDto,
  GenerateIssueDto,
  GetIssueResDto,
  GetIssuesDto,
  GetIssuesResDto,
  GetIssueStatisticsResDto,
  RoleType,
  UpdateIssueDto,
  UpdateIssueResDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { IssueService } from './issue.service';

@Controller('issues')
@ApiTags('issues')
export class IssueController {
  constructor(
    private readonly issueService: IssueService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Seller, RoleType.Provider])
  @ApiOperation({ summary: 'Get all issues' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: GetIssuesResDto })
  async getAllIssues(@Query() getIssuesDto: GetIssuesDto, @AuthUser() user: UserDocument): Promise<GetIssuesResDto> {
    return {
      success: true,
      data: await this.issueService.getIssues(getIssuesDto, user),
    };
  }

  @Post()
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Seller, RoleType.Provider])
  @ApiOperation({ summary: 'Create issues' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CreateIssueResDto })
  async createIssues(
    @Body() createIssuesDto: CreateIssuesDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateIssueResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createIssues',
        method: 'POST',
        url: '/issues',
        message: 'Create issues',
        userId: user._id,
        body: createIssuesDto,
      }),
    });

    return {
      success: true,
      data: await this.issueService.createIssues(createIssuesDto, user),
    };
  }

  @Get(':issueId')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Seller])
  @ApiOperation({
    summary: 'Get issue',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetIssueResDto,
  })
  async getIssue(@Param('issueId') issueId: string, @AuthUser() user: UserDocument): Promise<GetIssueResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getIssue',
        method: 'GET',
        url: `/issues/${issueId}`,
        message: 'Get issue',
        userId: user._id,
        params: {
          issueId,
        },
      }),
    });

    return { success: true, data: await this.issueService.getIssue(issueId) };
  }

  @Patch(':issueId')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Seller])
  @ApiOperation({
    summary: 'Update issue',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateIssueResDto,
    description: 'Update issue',
  })
  async updateIssue(
    @Param('issueId') issueId: string,
    @Body() updateIssueDto: UpdateIssueDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateIssueResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateIssue',
        method: 'PATCH',
        url: `/issues/${issueId}`,
        message: 'Update issue',
        userId: user.id,
        body: UpdateIssueDto,
        params: {
          issueId,
        },
      }),
    });

    return { success: true, data: await this.issueService.updateIssue(issueId, updateIssueDto, user) };
  }

  @Post('/generate')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Provider, RoleType.Seller])
  @ApiOperation({
    summary: 'Generate issue',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GenerateIssueDto,
    description: 'Generate issue',
  })
  async generateIssue(
    @Body() generateIssueDto: GenerateIssueDto,
    @AuthUser() user: UserDocument,
  ): Promise<GenerateIssueResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'generateIssue',
        method: 'POST',
        url: `/issues/generate`,
        message: 'Generate issue',
        userId: user.id,
        body: generateIssueDto,
      }),
    });

    return { success: true, data: await this.issueService.generateIssue(generateIssueDto) };
  }

  @Get('/check/:id')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Provider, RoleType.Seller])
  @ApiOperation({
    summary: 'Check order',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CheckOrderResDto,
    description: 'Check order',
  })
  async checkOrderId(@Param('id') id: string, @AuthUser() user: UserDocument): Promise<CheckOrderResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'checkOrder',
        method: 'Get',
        url: `/checkOrder/${id}`,
        message: 'Check order',
        userId: user.id,
        params: {
          id,
        },
      }),
    });

    return { success: true, data: await this.issueService.checkOrder(id) };
  }

  @Get('/statistic')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Provider, RoleType.Seller])
  @ApiOperation({
    summary: 'Get Statistic',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetIssueStatisticsResDto,
    description: 'Get Statistic',
  })
  async getStatistic(@AuthUser() user: UserDocument): Promise<GetIssueStatisticsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatistic',
        method: 'Get',
        url: `/statistic`,
        message: 'Get Statistic',
        userId: user.id,
      }),
    });

    return { success: true, data: await this.issueService.getStatistic(user) };
  }
}
