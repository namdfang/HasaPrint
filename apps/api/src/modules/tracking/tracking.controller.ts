import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Post, Query, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { FastifyReply } from 'fastify';
import {
  CreateTrackingDto,
  CreateTrackingResDto,
  GetTrackingResDto,
  GetTrackingsDto,
  GetTrackingsResDto,
  GetTrackingStatisticsDto,
  GetTrackingStatisticsResDto,
  ImportTrackingsDto,
  PermissionType,
  ResDto,
  RoleType,
  UpdateTrackingDto,
  UpdateTrackingNoteDto,
  UpdateTrackingResDto,
} from 'shared';
import { Readable } from 'stream';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { TrackingRepository } from './tracking.repository';
import { TrackingService } from './tracking.service';

@Controller('trackings')
@ApiTags('trackings')
export class TrackingController {
  constructor(
    private readonly trackingService: TrackingService,
    private readonly trackingRepository: TrackingRepository,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @Auth(
    [RoleType.Logistics, RoleType.Seller, RoleType.Manager, RoleType.SellerManager, RoleType.Admin],
    [PermissionType.ViewTracking],
  )
  @ApiOperation({
    summary: 'Get trackings',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetTrackingsResDto,
  })
  async getTrackings(
    @Query()
    getTrackingsDto: GetTrackingsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetTrackingsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getTrackings',
        method: 'GET',
        url: '/trackings',
        message: 'Get trackings',
        userId: user._id,
        query: getTrackingsDto,
      }),
    });

    return { success: true, ...(await this.trackingService.getTrackings(getTrackingsDto, user)) };
  }

  @Get('/label-info')
  @Auth([RoleType.Logistics, RoleType.Admin])
  @ApiOperation({
    summary: 'Get trackings with label info',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetTrackingsResDto,
  })
  async getTrackingsAndLabelInfo(
    @Query()
    getTrackingsDto: GetTrackingsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetTrackingsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getTrackingsAndLabelInfo',
        method: 'GET',
        url: '/trackings/label-info',
        message: 'Get trackings with label info',
        userId: user._id,
        query: getTrackingsDto,
      }),
    });

    return { success: true, ...(await this.trackingService.getTrackingsAndLabelInfo(getTrackingsDto, user)) };
  }

  @Get('/statistics')
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  @Auth([RoleType.Logistics, RoleType.Seller, RoleType.Manager, RoleType.SellerManager, RoleType.Admin])
  @ApiOperation({
    summary: 'Get tracking statistics',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetTrackingStatisticsResDto,
  })
  async getStatistics(
    @Query() getTrackingStatisticsDto: GetTrackingStatisticsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetTrackingStatisticsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatistics',
        method: 'GET',
        url: '/trackings/statistic',
        message: 'Get tracking statistics',
        userId: user._id,
        query: getTrackingStatisticsDto,
      }),
    });

    return { success: true, data: await this.trackingService.getTrackingStatistics(getTrackingStatisticsDto) };
  }

  @Post()
  @Auth([RoleType.Admin, RoleType.Logistics], [PermissionType.CreateTracking])
  @ApiOperation({
    summary: 'Create tracking',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateTrackingResDto,
  })
  async createTracking(
    @Body() createTrackingDto: CreateTrackingDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateTrackingResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createTracking',
        method: 'POST',
        url: '/trackings',
        message: 'Create tracking',
        userId: user._id,
        body: createTrackingDto,
      }),
    });

    return { success: true, data: await this.trackingService.createTracking(createTrackingDto, user) };
  }

  @Post('/refetch')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Refetch tracking status',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async refetchTracking(): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'refetchTracking',
        method: 'POST',
        url: '/trackings/refetch',
        message: 'Refetch tracking status',
      }),
    });

    return { success: true, data: await this.trackingService.refetchTracking() };
  }

  @Post('/refetch-override')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Refetch override tracking status',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async refetchTrackingOverride(): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'refetchOverrideTracking',
        method: 'POST',
        url: '/trackings/refetch-override',
        message: 'Refetch override tracking status',
      }),
    });

    return { success: true, data: await this.trackingService.refetchOverrideTracking() };
  }

  @Post('/refresh-single/:trackingId')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Refresh Single tracking status',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async refreshSingle(@Param('trackingId') trackingId: string, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'refreshSingleTracking',
        method: 'POST',
        url: `/trackings/refresh-single/${trackingId}`,
        message: 'Refresh single tracking status',
      }),
    });

    return { success: true, data: await this.trackingService.refreshSingle(trackingId, user) };
  }

  @Post('/import')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Trackings import via Excel files',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async importTrackings(
    @Body() importTrackingsDto: ImportTrackingsDto,
    @Res() response: FastifyReply,
    @AuthUser() user: UserDocument,
  ): Promise<void> {
    this.logger.info({
      message: JSON.stringify({
        action: 'importTrackings',
        method: 'POST',
        url: '/trackings/import',
        message: 'Trackings import via Excel files',
        userId: user._id,
        body: importTrackingsDto,
      }),
    });

    // return { success: true, data: await this.trackingService.importTrackings(importTrackingsDto, user) };

    const fileData = await this.trackingService.importTrackings(importTrackingsDto, user);

    void response.header('Content-Type', 'text/csv');

    void response.header(
      'Content-Disposition',
      `attachment; filename=trackings_import_result_${new Date().toISOString()}.csv`,
    );

    const stream = Readable.from(fileData);
    void response.send(stream);
  }

  @Post(':trackingId')
  @Auth([RoleType.Admin, RoleType.Logistics], [PermissionType.EditTracking])
  @ApiOperation({
    summary: 'Update tracking',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateTrackingResDto,
    description: 'Update tracking',
  })
  async updateTracking(
    @Param('trackingId') trackingId: string,
    @Body() updateTrackingDto: UpdateTrackingDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateTrackingResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateTracking',
        method: 'POST',
        url: `/trackings/${trackingId}`,
        message: 'Update tracking',
        userId: user.id,
        body: updateTrackingDto,
        params: {
          trackingId,
        },
      }),
    });

    return { success: true, data: await this.trackingService.updateTracking(trackingId, updateTrackingDto) };
  }

  @Post('/:trackingId/update-tracking-note')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: UpdateTrackingResDto,
  })
  async updateTrackingNote(
    @Param('trackingId') trackingId: string,
    @Body() updateNoteDto: UpdateTrackingNoteDto,
    @AuthUser() user: UserDocument,
  ): Promise<UpdateTrackingResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateTrackingNote',
        method: 'POST',
        url: '/orders/:id/update-tracking-note',
        message: 'Update tracking note',
        userId: user._id,
        params: {
          trackingId,
        },
        body: updateNoteDto,
      }),
    });

    return { success: true, data: await this.trackingService.updateTrackingNote(trackingId, updateNoteDto, user) };
  }

  @Get(':trackingId')
  @Auth([RoleType.Logistics, RoleType.Seller, RoleType.Manager, RoleType.SellerManager, RoleType.Admin])
  @ApiOperation({
    summary: 'Get tracking',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetTrackingResDto,
  })
  async getTracking(
    @Param('trackingId') trackingId: string,
    @AuthUser() user: UserDocument,
  ): Promise<GetTrackingResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getTracking',
        method: 'GET',
        url: `/trackings/${trackingId}`,
        message: 'Get tracking',
        userId: user._id,
        params: {
          trackingId,
        },
      }),
    });

    return { success: true, data: await this.trackingService.getTracking(trackingId) };
  }

  @Delete(':trackingId')
  @Auth([RoleType.Admin, RoleType.Logistics])
  @ApiOperation({
    summary: 'Delete tracking',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async deleteTracking(@Param('trackingId') trackingId: string, @AuthUser() user: UserDocument): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'deleteTracking',
        method: 'Delete',
        url: `/trackings/${trackingId}`,
        message: 'Delete tracking',
        userId: user._id,
        params: {
          trackingId,
        },
      }),
    });

    await this.trackingRepository.softDelete({ _id: trackingId });

    return { success: true };
  }
}
