import { BadRequestException, Injectable } from '@nestjs/common';
import type { CreateStoreDto, GetStoresDto, GetStoresResDto, UpdateStoreDto } from 'shared';
import { RoleType } from 'shared';

import type { UserDocument } from '@/modules/user/user.entity';
import { genCode , escapeRegExp, isAdminRole } from '@/utils';

import { UserRepository } from '../user/user.repository';
import type { StoreDocument, StoreEntity } from './store.entity';
import { StoreRepository } from './store.repository';

@Injectable()
export class StoreService {
  constructor(
    private storeRepository: StoreRepository,
    private userRepository: UserRepository,
  ) {}

  async getStores(getStoresDto: GetStoresDto, user: UserDocument): Promise<GetStoresResDto> {
    const { search, limit, page, sort, order, email } = getStoresDto;

    let filterQuery = {};
    const regexSearch = {
      $regex: escapeRegExp(search),
      $options: 'i',
    };

    if (search) {
      filterQuery = { ...filterQuery, $or: [{ name: search }, { name: regexSearch }] };
    }

    if (!isAdminRole(user) && user.role?.name !== RoleType.Manager) {
      if (!process.env.IS_PROD && user.role?.name === RoleType.SellerManager) {
        const sellers = await this.userRepository.findAll(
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
            $in: sellers.map((seller) => seller._id),
          },
        };
      } else if (![RoleType.Accountant].includes(user.role?.name as RoleType)) {
        filterQuery = {
          ...filterQuery,
          userId: user._id,
        };
      }
    }

    if (email) {
      const userFilter = await this.userRepository.findOne({
        email,
      });

      filterQuery = {
        ...filterQuery,
        userId: userFilter?._id,
      };
    }

    return await this.storeRepository.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      populate: [
        {
          path: 'user',
          select: ['email', 'departmentId'],
          populate: [
            {
              path: 'department',
              select: ['name'],
            },
          ],
        },
      ],
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
    });
  }

  async createStore(createStoreDto: CreateStoreDto, user: UserDocument): Promise<StoreDocument> {
    let newStoreCode = genCode(8);
    let existedStore = await this.storeRepository.findOne({
      code: newStoreCode,
    });

    while (existedStore) {
      newStoreCode = genCode(8);
      // eslint-disable-next-line no-await-in-loop
      existedStore = await this.storeRepository.findOne({
        code: newStoreCode,
      });
    }

    const newStore: StoreEntity = {
      ...createStoreDto,
      code: newStoreCode,
      userId: user._id,
    };

    return this.storeRepository.create(newStore);
  }

  async getStore(storeId: string): Promise<StoreDocument> {
    const store = await this.storeRepository.findOneById(storeId);

    if (!store) {
      throw new BadRequestException('Store not found');
    }

    return store;
  }

  async updateStore(storeId: string, updateStoreDto: UpdateStoreDto): Promise<StoreEntity> {
    const store = await this.storeRepository.findOneByIdAndUpdate(storeId, {
      $set: {
        ...updateStoreDto,
      },
    });

    if (!store) {
      throw new BadRequestException('Store not found');
    }

    return store;
  }
}
