import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { CategoryDocument } from '@/modules/category/category.entity';
import { CategoryEntity } from '@/modules/category/category.entity';
@Injectable()
export class CategoryRepository extends DatabaseRepositoryAbstract<CategoryEntity, CategoryDocument> {
  constructor(
    @InjectModel(CategoryEntity.name)
    private readonly categoryModel: Model<CategoryEntity>,
  ) {
    super(categoryModel);
  }

  /** Mọi id con/cháu (không gồm chính nó), duyệt theo tầng. */
  async findDescendantIds(categoryId: string): Promise<string[]> {
    const result: string[] = [];
    let frontier = [categoryId];

    while (frontier.length) {
      const children = await this.findAll({ parentId: { $in: frontier } });
      frontier = children.map((child) => child._id).filter((id) => !result.includes(id));
      result.push(...frontier);
    }

    return result;
  }

  /** Cấp của category: gốc = 1. */
  async getDepth(categoryId: string): Promise<number> {
    let depth = 0;
    let current = await this.findOneById(categoryId);
    const seen = new Set<string>();

    while (current && !seen.has(current._id)) {
      seen.add(current._id);
      depth += 1;
      current = current.parentId ? await this.findOneById(current.parentId) : null;
    }

    return depth;
  }

  /** Số tầng của cây con tính cả chính nó: không có con = 1. */
  async getSubtreeHeight(categoryId: string): Promise<number> {
    let height = 1;
    let frontier = [categoryId];
    const seen = new Set<string>(frontier);

    for (;;) {
      const children = await this.findAll({ parentId: { $in: frontier } });
      frontier = children.map((child) => child._id).filter((id) => !seen.has(id));
      if (!frontier.length) return height;
      frontier.forEach((id) => seen.add(id));
      height += 1;
    }
  }
}
