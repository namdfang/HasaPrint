/* eslint-disable quote-props */
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import Bottleneck from 'bottleneck';
import type { FilterQuery } from 'mongoose';
import { Model } from 'mongoose';
import type { Order, UpdateNoteDto } from 'shared';

import { OrderRepository } from '../order/order.repository';
import type { UserDocument } from '../user/user.entity';
import type { LineItemDocument } from './order-item.entity';
import { LineItemEntity } from './order-item.entity';
import { LineItemRepository } from './order-item.repository';

@Injectable()
export class LineItemService {
  downloadLimiter = new Bottleneck();

  uploadLimiter = new Bottleneck();

  constructor(
    @InjectModel(LineItemEntity.name)
    private lineItemModel: Model<LineItemDocument>,
    private orderRepository: OrderRepository,
    private lineItemRepository: LineItemRepository,
  ) {}

  async updateNote(id: string, updateNoteDto: UpdateNoteDto): Promise<LineItemEntity | null> {
    const { note } = updateNoteDto;
    const lineItem = await this.lineItemRepository.findOneById(id);

    if (!lineItem) {
      throw new BadRequestException('Line item not found');
    }

    return await this.lineItemRepository.findOneByIdAndUpdate(id, { sellerNote: note });
  }

  async updateSystemNote(id: string, updateNoteDto: UpdateNoteDto): Promise<LineItemEntity | null> {
    const { note } = updateNoteDto;
    const lineItem = await this.lineItemRepository.findOneById(id);

    if (!lineItem) {
      throw new BadRequestException('Line item not found');
    }

    return await this.lineItemRepository.findOneByIdAndUpdate(id, { systemNote: note });
  }

  extractFileNameFromContent(content: string): string | undefined {
    const match = content.match(/<title>(.*?)<\/title>/i);

    if (!match || !match[1]) {
      return undefined;
    }

    const nestedMatch = match[1].split(' - ')[0];

    return nestedMatch && nestedMatch !== '' ? nestedMatch : undefined;
  }

  async countItem(
    user: UserDocument,
    filterOrder: FilterQuery<Order>,
  ): Promise<{ totalQuantity: number; totalItem: number }> {
    let filterLineItem = {};

    if (typeof filterOrder === 'object') {
      for (const [key, value] of Object.entries(filterOrder)) {
        filterLineItem = {
          ...filterLineItem,
          [`order.${key}`]: value,
        };
      }
    }

    const result = await this.lineItemModel.aggregate([
      {
        $lookup: {
          from: 'orders',
          localField: 'orderId',
          foreignField: '_id',
          as: 'order',
        },
      },
      {
        $unwind: '$order',
      },
      { $match: filterLineItem },
      {
        $group: {
          _id: null,
          totalQuantity: { $sum: '$quantity' },
          totalItem: { $sum: 1 },
        },
      },
    ]);

    return {
      totalQuantity: result[0]?.totalQuantity || 0,
      totalItem: result[0]?.totalItem || 0,
    };
  }
}
