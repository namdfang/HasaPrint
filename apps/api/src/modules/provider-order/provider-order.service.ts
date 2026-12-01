import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  CreateProviderOrderDto,
  GetProviderOrdersDto,
  GetProviderOrdersResDto,
  UpdateProviderOrderDto,
} from 'shared';
import { RoleType } from 'shared';

import { genCode , escapeRegExp } from '@/utils';

import type { UserDocument } from '../user/user.entity';
import type { ProviderOrderDocument, ProviderOrderEntity } from './provider-order.entity';
import { ProviderOrderRepository } from './provider-order.repository';

@Injectable()
export class ProviderOrderService {
  constructor(private providerOrderRepository: ProviderOrderRepository) {}

  async getProviderOrders(
    getProviderOrdersDto: GetProviderOrdersDto,
    user: UserDocument,
  ): Promise<GetProviderOrdersResDto> {
    const { search, limit, page, sort, order } = getProviderOrdersDto;

    let filterQuery = {};
    const regexSearch = {
      $regex: escapeRegExp(search),
      $options: 'i',
    };

    if (search) {
      filterQuery = { ...filterQuery, $or: [{ name: search }, { name: regexSearch }] };
    }

    if (![RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant].includes(user.role?.name as RoleType)) {
      filterQuery = {
        ...filterQuery,
        userId: user._id,
      };
    }

    return await this.providerOrderRepository.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
    });
  }

  async createProviderOrder(createProviderOrderDto: CreateProviderOrderDto): Promise<ProviderOrderDocument> {
    if (!createProviderOrderDto.name.startsWith('PKD')) {
      throw new BadRequestException('ProviderOrder code must start with PKD');
    }

    let newProviderOrderCode = genCode(8);
    let existedProviderOrder = await this.providerOrderRepository.findOne({
      code: newProviderOrderCode,
    });

    while (existedProviderOrder) {
      newProviderOrderCode = genCode(8);
      // eslint-disable-next-line no-await-in-loop
      existedProviderOrder = await this.providerOrderRepository.findOne({
        code: newProviderOrderCode,
      });
    }

    const newProviderOrder: ProviderOrderEntity = {
      ...createProviderOrderDto,
      code: newProviderOrderCode,
    };

    return this.providerOrderRepository.create(newProviderOrder);
  }

  async getProviderOrder(providerOrderId: string): Promise<ProviderOrderDocument> {
    const providerOrder = await this.providerOrderRepository.findOneById(providerOrderId);

    if (!providerOrder) {
      throw new BadRequestException('ProviderOrder not found');
    }

    return providerOrder;
  }

  async updateProviderOrder(
    providerOrderId: string,
    updateProviderOrderDto: UpdateProviderOrderDto,
  ): Promise<ProviderOrderEntity> {
    if (updateProviderOrderDto.name && !updateProviderOrderDto.name.startsWith('PKD')) {
      throw new BadRequestException('ProviderOrder code must start with PKD');
    }

    const providerOrder = await this.providerOrderRepository.findOneByIdAndUpdate(providerOrderId, {
      $set: {
        ...updateProviderOrderDto,
      },
    });

    if (!providerOrder) {
      throw new BadRequestException('ProviderOrder not found');
    }

    return providerOrder;
  }
}
