import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Put, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import type { ResImage } from 'shared';
import {
  ChangeParentFolderDto,
  CreateFolderArtworkDto,
  GetArtworksDto,
  GetArtworksResDto,
  ResDto,
  RoleType,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import type { FolderDocument } from './folder.entity';
import { FolderService } from './folder.service';

@Controller('folders')
@ApiTags('folders')
export class FolderController {
  constructor(
    private readonly folderService: FolderService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Post('/')
  @Auth([RoleType.Admin])
  @ApiOperation({
    summary: 'create folder Artwork',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateFolderArtworkDto,
  })
  async createArtworkFolder(
    @Body() createArtworkFolderDto: CreateFolderArtworkDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateFolderArtworkDto> {
    return this.folderService.createFolder(createArtworkFolderDto, user);
  }

  @Get('/')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Get all folders ',
  })
  @ApiQuery({
    name: 'parentFolderId',
    required: false,
    description: 'ID of the parent folder',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ResDto,
  })
  async getAllFolders(
    @Query('parentFolderId') parentFolderId: string | null,
    @AuthUser() user: UserDocument,
  ): Promise<unknown> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getFolders',
        method: 'GET',
        url: '/folder',
        message: 'Get folders',
        user,
        query: parentFolderId,
      }),
    });

    return this.folderService.getAllFolderFromParentFolder(parentFolderId, user);
  }

  @Get('/artworks')
  @Auth([RoleType.Admin, RoleType.Seller, RoleType.Manager])
  @ApiOperation({
    summary: 'Get artworks',
  })
  @ApiQuery({
    name: 'folderId',
    required: false,
    description: 'ID of the folder',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetArtworksResDto,
  })
  async getArtworks(
    @Query() getArtworksDto: GetArtworksDto,
    // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
    @Query('folderId') folderId: string | null,
    @AuthUser() user: UserDocument,
  ): Promise<GetArtworksResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getArtworksFolder',
        method: 'GET',
        url: '/folders/artworks',
        message: 'Get artworks',
        user,
        query: getArtworksDto,
        folderId,
      }),
    });

    return { success: true, ...(await this.folderService.getArtworks(folderId, getArtworksDto, user)) };
  }

  @Put('/')
  @ApiOperation({
    summary: 'Update Folder',
  })
  @ApiQuery({
    name: 'folderId',
    required: true,
    description: 'ID of the folder',
  })
  @HttpCode(HttpStatus.OK)
  @Auth([RoleType.Admin, RoleType.Seller, RoleType.Manager])
  @ApiOkResponse({
    type: CreateFolderArtworkDto,
  })
  async updateFolder(
    @Body() folderDto: CreateFolderArtworkDto,
    @Query('folderId') folderId: string,
    @AuthUser() user: UserDocument,
  ): Promise<CreateFolderArtworkDto> {
    return await this.folderService.updateFolder(folderDto, folderId, user);
  }

  @Get('/all')
  @HttpCode(HttpStatus.OK)
  @Auth([RoleType.Admin, RoleType.Seller, RoleType.Manager])
  @ApiOkResponse({
    type: CreateFolderArtworkDto,
  })
  @ApiOperation({
    summary: 'get All Folder',
  })
  async getAllFolder(@AuthUser() user: UserDocument): Promise<{ folders: FolderDocument[]; count: number }> {
    return await this.folderService.getAllFolder(user);
  }

  @Post('/changeParent')
  @HttpCode(HttpStatus.OK)
  @Auth([RoleType.Admin, RoleType.Seller, RoleType.Manager])
  @ApiOperation({
    summary: 'change folder for image artwork',
  })
  @ApiOkResponse({
    type: GetArtworksResDto,
  })
  async changeFolderImage(
    @AuthUser() user: UserDocument,
    @Body() changeParentFolderDto: ChangeParentFolderDto,
  ): Promise<GetArtworksResDto> {
    const folderId = changeParentFolderDto.folderId;
    const imageIds = changeParentFolderDto.imageIds;
    const images = await this.folderService.changeParentFolderImage(user, folderId, imageIds);
    const total = images.length;

    return { success: true, total, data: images as ResImage[] };
  }
}
