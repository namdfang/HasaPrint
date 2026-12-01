import { Injectable } from '@nestjs/common';
import type { FilterQuery } from 'mongoose';
import type { GetArtworksDto, GetArtworksResDto, ResImage } from 'shared';
import { ImageType, RoleType } from 'shared';

import type { UserDocument } from '@/modules/user/user.entity';
import { ApiConfigService } from '@/shared/services';
import { applyDateFilters, parseUrls , escapeRegExp } from '@/utils';

import type { ImageEntity } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UserRepository } from '../user/user.repository';

@Injectable()
export class ArtworkService {
  constructor(
    private imageRepository: ImageRepository,
    private readonly configService: ApiConfigService,
    private userRepository: UserRepository,
  ) {}

  async getArtworks(getArtworksDto: GetArtworksDto, user: UserDocument): Promise<GetArtworksResDto> {
    const { search, limit, page, from, to, sort, order } = getArtworksDto;

    let filterQuery: FilterQuery<ImageEntity> = {
      type: ImageType.Artwork,
      fileName: {
        $regex: escapeRegExp(search || ''),
        $options: 'i',
      },
    };

    if ((user.role?.name !== RoleType.Admin && user.role?.name !== RoleType.SuperAdmin)) {
      if (!process.env.IS_PROD && user.role?.name === RoleType.SellerManager) {
        const users = await this.userRepository.findAll(
          {
            departmentId: user.departmentId,
          },
          {
            select: ['_id'],
          },
        );

        filterQuery = {
          ...filterQuery,
          userId: {
            $in: users,
          },
        };
      } else {
        filterQuery = {
          ...filterQuery,
          userId: user._id,
        };
      }
    }

    applyDateFilters(filterQuery, from, to);

    const { data: artworks, total } = await this.imageRepository.findAllAndCount(filterQuery, {
      select: ['fileName', 'previewUrl', 'thumbUrl', 'url', 'status', 'isGoogleDrive', 'createdAt', 'updatedAt'],
      paging: {
        skip: limit * (page - 1),
        limit,
      },
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
    });

    for (const artwork of artworks) {
      parseUrls(artwork);
    }

    return {
      data: artworks as ResImage[],
      total,
    };
  }

  // async getArtworkById(id: string): Promise<ImageEntity> {
  //   const artwork = await this.imageRepository.findOneById(id);

  //   if (!artwork) {
  //     throw new BadRequestException('Artwork not found');
  //   }

  //   const file = artwork.file;
  //   parseUrls(file)

  //   return artwork;
  // }

  // async updateArtwork(id: string, updateArtworkDto: UpdateArtworkDto): Promise<ImageEntity> {
  //   const artwork = await this.imageRepository.findOneByIdAndUpdate(id, { ...updateArtworkDto });

  //   if (!artwork) {
  //     throw new BadRequestException('Artwork not found');
  //   }

  //   return artwork;
  // }

  // async deleteArtworks(ids: string[]): Promise<boolean> {
  //   return await this.imageRepository.softDelete({ _id: { $in: ids } });
  // }
}
