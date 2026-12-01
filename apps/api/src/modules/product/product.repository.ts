import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import type { FilterQuery } from 'mongoose';
import { Model } from 'mongoose';

import type { ProductDocument } from '@/modules/product/product.entity';
import { ProductEntity } from '@/modules/product/product.entity';
@Injectable()
export class ProductRepository extends DatabaseRepositoryAbstract<ProductEntity, ProductDocument> {
  constructor(
    @InjectModel(ProductEntity.name)
    private readonly productModel: Model<ProductEntity>,
  ) {
    super(productModel);
  }

  /** Số sản phẩm gán trực tiếp vào từng category (không cộng dồn con/cháu). */
  async countByCategory(filter: FilterQuery<ProductEntity>): Promise<{ categoryId: string; count: number }[]> {
    const rows = await this.productModel.aggregate<{ _id: string; count: number }>([
      { $match: filter },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]);

    return rows.filter((row) => row._id).map((row) => ({ categoryId: String(row._id), count: row.count }));
  }
}
