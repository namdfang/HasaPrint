import { Body, Controller, HttpCode, HttpStatus, Inject, Param, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { ResDto, RoleType, UpdateNoteDto } from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { LineItemService } from './order-item.service';
@Controller('order-items')
@ApiTags('order-items')
export class LineItemController {
  constructor(
    @Inject('winston') private readonly logger: Logger,
    private readonly lineItemService: LineItemService,
  ) {}

  @Post('/:id/update-note')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Update seller note',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async updateNote(
    @Param('id') id: string,
    @Body() updateNoteDto: UpdateNoteDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateNote',
        method: 'POST',
        url: `/order-items/${id}/update-note`,
        message: 'Update seller note',
        userId: user._id,
        body: updateNoteDto,
        params: {
          id,
        },
      }),
    });

    return { success: true, data: await this.lineItemService.updateNote(id, updateNoteDto) };
  }

  @Post('/:id/update-system-note')
  @Auth([RoleType.Admin, RoleType.Manager])
  @ApiOperation({
    summary: 'Update system note',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async updateSystemNote(
    @Param('id') id: string,
    @Body() updateNoteDto: UpdateNoteDto,
    @AuthUser() user: UserDocument,
  ): Promise<ResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'updateSystemNote',
        method: 'POST',
        url: `/order-items/${id}/update-system-note`,
        message: 'Update system note',
        userId: user._id,
        body: updateNoteDto,
        params: {
          id,
        },
      }),
    });

    return { success: true, data: await this.lineItemService.updateSystemNote(id, updateNoteDto) };
  }
}
