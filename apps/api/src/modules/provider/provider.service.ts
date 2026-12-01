import { Injectable, NotFoundException } from '@nestjs/common';
import type { FilterQuery, UpdateQuery } from 'mongoose';
import {
  type CreateProviderDto,
  type GetProvidersDto,
  type GetProvidersResDto,
  RoleType,
  type UpdateProviderDto,
} from 'shared';

import type { UserDocument } from '../user/user.entity';
import type { ProviderDocument, ProviderEntity } from './provider.entity';
import { ProviderRepository } from './provider.repository';
import { escapeRegExp } from '@/utils';

@Injectable()
export class ProviderService {
  constructor(private providerRepository: ProviderRepository) {}

  public async createProvider(createProviderDto: CreateProviderDto): Promise<ProviderDocument> {
    const providerData: ProviderEntity = createProviderDto;

    return this.providerRepository.create(providerData);
  }

  async getProviders(getProvidersDto: GetProvidersDto, user?: UserDocument): Promise<GetProvidersResDto> {
    const { page, limit, status, search, sort, order } = getProvidersDto;

    let filterQuery: FilterQuery<ProviderEntity> = {};
    const regexSearch = {
      $regex: escapeRegExp(search),
      $options: 'i',
    };

    if (search) {
      filterQuery = { ...filterQuery, $or: [{ title: regexSearch }] };
    }

    if (status) {
      filterQuery = {
        ...filterQuery,
        status,
      };
    }

    // Provider role can only see their own
    if (user && user.providerId) {
      filterQuery = {
        ...filterQuery,
        _id: user.providerId,
      };
    }

    const moreSelects = [RoleType.Admin, RoleType.SuperAdmin, RoleType.ProductManager].includes(user?.role?.name as RoleType)
      ? ['code', 'description', 'address', 'country', 'type', 'createdAt', 'updatedAt']
      : [];

    return await this.providerRepository.findAllAndCount(filterQuery, {
      paging: {
        limit,
        skip: limit * (page - 1),
      },
      select: ['name', 'status', 'country', 'type', ...moreSelects],
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
    });
  }

  async findOneById(providerId: string): Promise<ProviderDocument> {
    const provider = await this.providerRepository.findOneById(providerId, { populate: { path: 'permissions' } });

    if (!provider) {
      throw new NotFoundException('Provider not found');
    }

    return provider;
  }

  public async updateProvider(providerId: string, updateProviderDto: UpdateProviderDto): Promise<ProviderDocument> {
    const providerData: UpdateQuery<ProviderEntity> = updateProviderDto;
    const provider = await this.providerRepository.findOneByIdAndUpdate(providerId, providerData);

    if (!provider) {
      throw new NotFoundException('Provider not found');
    }

    return provider;
  }
}
