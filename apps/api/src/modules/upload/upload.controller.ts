import { ZodValidationPipe } from '@anatine/zod-nestjs';
import { Body, Controller, HttpCode, HttpStatus, Inject, Post, Query, UploadedFile, UsePipes } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ApiFile, AuthUser, IFile } from 'core';
import {
  ExportImageRecordsDto,
  ExportImageRecordsResDto,
  ImportImageRecordsDto,
  ImportImageRecordsResDto,
  RoleType,
  UploadFileDto,
  UploadFileResDto,
  UploadImageDto,
  UploadImageResDto,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';

import { UserDocument } from '../user/user.entity';
import { UploadService } from './upload.service';

@Controller('upload')
@ApiTags('upload')
export class UploadController {
  constructor(
    private readonly uploadService: UploadService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Post('image-records/export')
  @Auth([RoleType.Admin, RoleType.ProductManager])
  @UsePipes(ZodValidationPipe)
  @ApiOperation({ summary: 'Export full image records (Copy product to another environment)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ExportImageRecordsResDto })
  async exportImageRecords(
    @Body() dto: ExportImageRecordsDto,
    @AuthUser() user: UserDocument,
  ): Promise<ExportImageRecordsResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/upload/image-records/export',
        userId: user._id,
        count: dto.ids.length,
      }),
    });

    return { success: true, data: await this.uploadService.exportImageRecords(dto.ids) };
  }

  @Post('image-records/import')
  @Auth([RoleType.Admin, RoleType.ProductManager])
  @UsePipes(ZodValidationPipe)
  @ApiOperation({ summary: 'Create images from records of another environment (Paste product)' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ImportImageRecordsResDto })
  async importImageRecords(
    @Body() dto: ImportImageRecordsDto,
    @AuthUser() user: UserDocument,
  ): Promise<ImportImageRecordsResDto> {
    this.logger.info({
      message: JSON.stringify({
        method: 'POST',
        url: '/upload/image-records/import',
        userId: user._id,
        count: dto.images.length,
      }),
    });

    return { success: true, data: await this.uploadService.importImageRecords(user, dto.images) };
  }

  @Post('image')
  @Auth([RoleType.Seller, RoleType.Admin, RoleType.ProductManager, RoleType.Logistics]) //[RoleType.Admin, RoleType.Seller]
  @ApiOperation({
    summary: 'Upload image',
  })
  @ApiOkResponse({
    type: UploadImageResDto,
  })
  @ApiQuery({
    name: 'folderId',
    required: false,
    description: 'ID of the folder',
  })
  @ApiFile({ name: 'file' })
  async uploadImage(
    @Body() uploadImageDto: UploadImageDto,
    @AuthUser() user: UserDocument,
    // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
    @Query('folderId') folderId: string | '',
    @UploadedFile()
    file: IFile,
  ): Promise<UploadImageResDto> {
    const { type } = uploadImageDto;

    const data = await this.uploadService.uploadImage(type, file, user, folderId);

    return {
      success: true,
      data,
    };
  }

  @Post('file')
  @Auth([RoleType.Seller, RoleType.Admin]) //[RoleType.Admin, RoleType.Seller]
  @ApiOperation({
    summary: 'Upload file',
  })
  @ApiOkResponse({
    type: UploadFileResDto,
  })
  @ApiFile({ name: 'file' })
  async uploadFile(
    @Body() uploadFileDto: UploadFileDto,
    @AuthUser() user: UserDocument,
    @UploadedFile()
    file: IFile,
  ): Promise<UploadFileResDto> {
    const { type } = uploadFileDto;

    const data = await this.uploadService.uploadFile(type, file, user);

    return {
      success: true,
      data,
    };
  }

  // @Delete()
  // @Auth([RoleType.Admin])
  // @ApiOperation({
  //   summary: 'Delete unused files',
  // })
  // @ApiOkResponse({
  //   type: ResDto,
  // })
  // async deleteUnusedFile(): Promise<ResDto> {
  //   const data = await this.uploadService.deleteUnusedFiles();

  //   return {
  //     success: true,
  //     data,
  //   };
  // }
}
