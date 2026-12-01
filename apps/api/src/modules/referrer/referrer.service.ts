import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { GetDropShipOrdersDto, GetOrdersDto } from '@shared/dtos';
import type { FilterQuery } from 'mongoose';
import { Model } from 'mongoose';

import { applyDateFilters, genCode } from '@/utils';

import type { DropShipOrderDocument } from '../dropship-order/dropship-order.entity';
import { DropShipOrderEntity } from '../dropship-order/dropship-order.entity';
import type { OrderDocument } from '../order/order.entity';
import { OrderEntity } from '../order/order.entity';
import type { UserDocument } from '../user/user.entity';
import { UserRepository } from '../user/user.repository';

@Injectable()
export class ReferrerService {
  constructor(
    private userRepository: UserRepository,
    @InjectModel(OrderEntity.name)
    private orderModel: Model<OrderDocument>,
    @InjectModel(DropShipOrderEntity.name)
    private dropShipOrderModel: Model<DropShipOrderDocument>,
  ) {}

  async getRefCode(getOrdersDto: GetOrdersDto, user: UserDocument): Promise<string> {
    if (!user.refCode) {
      let refCode = genCode(8);
      let existRefCode = await this.userRepository.exists({ refCode });

      while (existRefCode) {
        refCode = genCode(8);
        // eslint-disable-next-line no-await-in-loop
        existRefCode = await this.userRepository.exists({ refCode });
      }

      await this.userRepository.updateOne({ _id: user._id }, { refCode });
    }

    return user.refCode as string;
  }

  async getOrders(
    getOrdersDto: GetOrdersDto,
    user: UserDocument,
  ): Promise<{
    total: number;
    data: OrderDocument[];
  }> {
    const { limit, page, status, from, to, sort, order: sortOrder } = getOrdersDto;

    const filterQuery: FilterQuery<OrderEntity> = {
      deletedAt: {
        $exists: false,
      },
      referrerId: user._id,
    };

    if (status) {
      filterQuery.status = status;
    }

    applyDateFilters(filterQuery, from, to);

    const orderQueryResults = await this.orderModel.aggregate([
      {
        $match: filterQuery,
      },
      { $sort: { [sort || 'createdAt']: sortOrder === 'asc' ? 1 : -1 } },
      { $skip: limit * (page - 1) },
      { $limit: limit },
      {
        $project: {
          externalId: 1,
          code: 1,
          status: 1,
          createdAt: 1,
          updatedAt: 1,
          subTotal: 1,
          isPaid: 1,
          userId: 1,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
          pipeline: [{ $project: { email: 1 } }],
        },
      },
      {
        $unwind: '$user',
      },
    ]);

    const orders: OrderDocument[] = orderQueryResults;
    const total = await this.orderModel.count(filterQuery);

    return {
      data: orders,
      total,
    };
  }

  async getDropShipOrders(
    getDropShipOrdersDto: GetDropShipOrdersDto,
    user: UserDocument,
  ): Promise<{
    total: number;
    data: DropShipOrderDocument[];
  }> {
    const { limit, page, status, from, to, sort, order: sortOrder } = getDropShipOrdersDto;

    const filterQuery: FilterQuery<OrderEntity> = {
      deletedAt: {
        $exists: false,
      },
      referrerId: user._id,
    };

    if (status) {
      filterQuery.status = status;
    }

    applyDateFilters(filterQuery, from, to);

    const orderQueryResults = await this.dropShipOrderModel.aggregate([
      {
        $match: filterQuery,
      },
      { $sort: { [sort || 'createdAt']: sortOrder === 'asc' ? 1 : -1 } },
      { $skip: limit * (page - 1) },
      { $limit: limit },
      {
        $project: {
          orderId: 1,
          status: 1,
          createdAt: 1,
          updatedAt: 1,
          subTotal: 1,
          isPaid: 1,
          userId: 1,
          total: 1,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
          pipeline: [{ $project: { email: 1 } }],
        },
      },
      {
        $unwind: '$user',
      },
    ]);

    const orders: DropShipOrderDocument[] = orderQueryResults;
    const total = await this.dropShipOrderModel.count(filterQuery);

    return {
      data: orders,
      total,
    };
  }
}
