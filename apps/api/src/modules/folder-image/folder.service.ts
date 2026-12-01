import { Injectable } from '@nestjs/common';
import type { CreateFolderArtworkDto, GetArtworksDto, GetArtworksResDto, ResImage } from 'shared';
import { ImageType, RoleType, Status } from 'shared';

import type { UserDocument } from '@/modules/user/user.entity';
import { ApiConfigService } from '@/shared/services';
import { applyDateFilters, parseUrls , escapeRegExp, isAdminRole } from '@/utils';

import type { ImageDocument } from '../upload/image.entity';
import { ImageRepository } from '../upload/image.repository';
import { UserRepository } from '../user/user.repository';
import type { FolderDocument } from './folder.entity';
import { FolderRepository } from './folder.repository';

@Injectable()
export class FolderService {
  constructor(
    private imageRepository: ImageRepository,
    private readonly configService: ApiConfigService,
    private folderRepository: FolderRepository,
    private userRepository: UserRepository,
  ) {}

  async createFolder(createFolderDto: CreateFolderArtworkDto, user: UserDocument): Promise<CreateFolderArtworkDto> {
    if ((user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin)) {
      const createdFolder = await this.folderRepository.create({
        ...createFolderDto,
        userId: user._id,
        createdById: user._id,
        updatedById: user._id,
        status: Status.Active,
      });

      // eslint-disable-next-line no-restricted-properties
      return createdFolder.save();
    }

    throw new Error('User is not authorized to create a folder.');
  }

  async getAllFolderFromParentFolder(folderId: string | null, user: UserDocument): Promise<unknown[]> {
    const query = folderId
      ? { parentFolderId: folderId, userId: user._id }
      : { parentFolderId: null, userId: user._id };
    const folders = await this.folderRepository.findAll(query);

    return folders.map((folder) => ({
      id: folder._id,
      name: folder.name,
      status: folder.status,
      parentFolderId: folder.parentFolderId,
      userId: folder.userId,
      createdById: folder.createdById,
      updatedById: folder.updatedById,
    }));
  }

  async getArtworks(
    folderId: string | null,
    getArtworksDto: GetArtworksDto,
    user: UserDocument,
  ): Promise<GetArtworksResDto> {
    const { search, limit, page, from, to, email } = getArtworksDto;
    let filterQuery: Record<string, unknown> = {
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

    if (email) {
      const userFilter = await this.userRepository.findOne({ email });

      if (userFilter) {
        filterQuery.userId = userFilter._id;
      }
    }

    if (folderId !== '') {
      filterQuery.folderId = folderId;
    }

    applyDateFilters(filterQuery, from, to);

    const { data: artworks, total } = await this.imageRepository.findAllAndCount(filterQuery, {
      paging: {
        skip: limit * (page - 1),
        limit,
      },
      select: [
        'fileName',
        'previewUrl',
        'thumbUrl',
        'url',
        'status',
        'isGoogleDrive',
        'createdAt',
        'updatedAt',
        'userId',
        'ownerId',
      ],
      populate: [
        {
          path: 'user',
          select: ['email'],
        },
      ],
      withDeleted: true,
      sort: {
        updatedAt: -1,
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

  async updateFolder(folderDto: CreateFolderArtworkDto, folderId: string, user: UserDocument): Promise<FolderDocument> {
    const folder = await this.folderRepository.findOne({ _id: folderId });

    if (!folder) {
      throw new Error(`Folder with ID ${folderId} not found`);
    }

    if (!isAdminRole(user) && user.role?.name !== RoleType.Seller) {
      throw new Error('User are not a seller or Admin');
    }

    const updateData = { ...folderDto, updatedById: user._id };

    await this.folderRepository.updateOne({ _id: folderId }, { $set: updateData });

    const updatedFolder = await this.folderRepository.findOne({ _id: folderId });

    if (!updatedFolder) {
      throw new Error(`Updated folder with ID ${folderId} not found`);
    }

    return updatedFolder;
  }

  async getAllFolder(user: UserDocument): Promise<{ folders: FolderDocument[]; count: number }> {
    const { data: folders, total } = await this.folderRepository.findAllAndCount({ userId: user._id });

    return { folders, count: total };
  }

  async changeParentFolderImage(user: UserDocument, folderId: string, imageIds: string[]): Promise<ImageDocument[]> {
    const images = await this.imageRepository.findAll({ _id: { $in: imageIds } });

    if (images.length === 0) {
      throw new Error('Images not found');
    }

    // const folder = await this.folderRepository.findOne({ _id: folderId });

    // if (!folder) {
    //   throw new Error('Folder not found');
    // }
    await this.imageRepository.updateMany(
      { _id: { $in: imageIds } },
      {
        $set: { folderId },
      },
    );

    return await this.imageRepository.findAll({ _id: { $in: imageIds } });
  }
}
