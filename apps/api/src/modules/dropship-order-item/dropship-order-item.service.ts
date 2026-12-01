/* eslint-disable quote-props */
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import Bottleneck from 'bottleneck';
import type { FilterQuery } from 'mongoose';
import { Model } from 'mongoose';
import type { Order, UpdateNoteDto } from 'shared';

import type { UserDocument } from '../user/user.entity';
import type { DropShipLineItemDocument } from './dropship-order-item.entity';
import { DropShipLineItemEntity } from './dropship-order-item.entity';
import { DropShipLineItemRepository } from './dropship-order-item.repository';

@Injectable()
export class DropShipLineItemService {
  downloadLimiter = new Bottleneck();

  uploadLimiter = new Bottleneck();

  constructor(
    @InjectModel(DropShipLineItemEntity.name)
    private lineItemModel: Model<DropShipLineItemDocument>,
    private lineItemRepository: DropShipLineItemRepository,
  ) {}

  async updateNote(id: string, updateNoteDto: UpdateNoteDto): Promise<DropShipLineItemEntity | null> {
    const { note } = updateNoteDto;
    const lineItem = await this.lineItemRepository.findOneById(id);

    if (!lineItem) {
      throw new BadRequestException('Line item not found');
    }

    return await this.lineItemRepository.findOneByIdAndUpdate(id, { sellerNote: note });
  }

  async updateSystemNote(id: string, updateNoteDto: UpdateNoteDto): Promise<DropShipLineItemEntity | null> {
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
    let filterDropShipLineItem = {};

    if (typeof filterOrder === 'object') {
      for (const [key, value] of Object.entries(filterOrder)) {
        filterDropShipLineItem = {
          ...filterDropShipLineItem,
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
      { $match: filterDropShipLineItem },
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
