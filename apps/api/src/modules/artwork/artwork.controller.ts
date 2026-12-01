import { Controller, Get, HttpCode, HttpStatus, Inject, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { GetArtworksDto, GetArtworksResDto, RoleType } from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';

import { ArtworkService } from './artwork.service';

@Controller('artworks')
@ApiTags('artworks')
export class ArtworkController {
  constructor(
    private readonly artworkService: ArtworkService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @Get()
  @Auth([RoleType.Admin, RoleType.Seller, RoleType.Manager])
  @ApiOperation({
    summary: 'Get artworks',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetArtworksResDto,
  })
  async getArtworks(
    @Query()
    getArtworksDto: GetArtworksDto,
    @AuthUser()
    user: UserDocument,
  ): Promise<GetArtworksResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getArtworks',
        method: 'GET',
        url: '/artworks',
        message: 'Get artworks',
        userId: user._id,
        query: getArtworksDto,
      }),
    });

    return { success: true, ...(await this.artworkService.getArtworks(getArtworksDto, user)) };
  }

  // @Get(':artworkId')
  // @Auth([RoleType.Admin, RoleType.Seller, RoleType.Manager])
  // @ApiOperation({
  //   summary: 'Get detail artwork',
  // })
  // @HttpCode(HttpStatus.OK)
  // @ApiOkResponse({
  //   type: ResponseDto,
  // })
  // async getArtworkById(@Param('artworkId') artworkId: string, @AuthUser() user: UserDocument): Promise<ResponseDto> {
  //   this.logger.info({
  //     message: JSON.stringify({
  //       action: 'getArtworkById',
  //       method: 'GET',
  //       url: `/artworks/${artworkId}`,
  //       message: 'Get detail artwork',
  //       user,
  //       params: {
  //         artworkId,
  //       },
  //     }),
  //   });

  //   return new ResponseDto(await this.artworkService.getArtworkById(artworkId));
  // }

  // @Post(':artworkId/download')
  // @Auth([RoleType.Admin, RoleType.Seller, RoleType.Manager])
  // @ApiOperation({
  //   summary: 'Download artwork',
  // })
  // @HttpCode(HttpStatus.OK)
  // @ApiOkResponse({
  //   type: ResponseDto,
  // })
  // async downloadArtwork(@Param('artworkId') artworkId: string, @AuthUser() user: UserDocument): Promise<ResponseDto> {
  //   this.logger.info({
  //     message: JSON.stringify({
  //       method: 'POST',
  //       url: `/artworks/${artworkId}/download`,
  //       message: 'Download artwork',
  //       action: 'downloadArtwork',
  //       user,
  //       params: {
  //         artworkId,
  //       },
  //     }),
  //   });

  //   return new ResponseDto(await this.artworkService.downloadArtwork(artworkId));
  // }

  // @Put(':artworkId')
  // @Auth([RoleType.Admin, RoleType.Seller, RoleType.Manager])
  // @ApiOperation({
  //   summary: 'Update artwork',
  // })
  // async updateArtwork(
  //   @Param('artworkId') artworkId: string,
  //   @Body() updateArtworkDto: UpdateArtworkDto,
  //   @AuthUser() user: UserDocument,
  // ): Promise<ResponseDto> {
  //   this.logger.info({
  //     message: JSON.stringify({
  //       method: 'PUT',
  //       url: `/artworks/${artworkId}`,
  //       message: 'Update artwork',
  //       action: 'updateArtwork',
  //       user,
  //       param: {
  //         artworkId,
  //       },
  //       body: updateArtworkDto,
  //     }),
  //   });

  //   return new ResponseDto(await this.artworkService.updateArtwork(artworkId, updateArtworkDto));
  // }

  // @Delete()
  // @Auth([RoleType.Admin])
  // @ApiOperation({
  //   summary: 'Delete Artworks',
  // })
  // @HttpCode(HttpStatus.OK)
  // @ApiOkResponse({
  //   type: DeleteArtworkResDto,
  // })
  // async deleteArtworks(@Body() artworkIds: string[], @AuthUser() user: UserDocument): Promise<DeleteArtworkResDto> {
  //   this.logger.info({
  //     message: JSON.stringify({
  //       method: 'DELETE',
  //       url: `/artworks`,
  //       message: 'Delete Artworks',
  //       action: 'deleteArtworks',
  //       user,
  //       body: {
  //         artworkIds,
  //       },
  //     }),
  //   });

  //   const success = await this.artworkService.deleteArtworks(artworkIds);

  //   return {
  //     success,
  //     data: null,
  //   };
  // }
}
