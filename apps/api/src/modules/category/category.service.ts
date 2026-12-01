import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CATEGORY_MAX_DEPTH } from 'shared';
import type { CreateCategoryDto, GetCategoriesDto, GetCategoriesResDto, UpdateCategoryDto } from 'shared';

import { ProductRepository } from './../product/product.repository';
import type { CategoryDocument } from './category.entity';
import { CategoryRepository } from './category.repository';
import { escapeRegExp } from '@/utils';
@Injectable()
export class CategoryService {
  constructor(
    private categoryRepository: CategoryRepository,
    private productRepository: ProductRepository,
  ) {}

  async getCategories(getCategoriesDto: GetCategoriesDto): Promise<GetCategoriesResDto> {
    const { page, limit, search, sort, order } = getCategoriesDto;

    let filterQuery = {};
    const regexSearch = {
      $regex: escapeRegExp(search),
      $options: 'i',
    };

    if (search) {
      filterQuery = { ...filterQuery, $or: [{ name: search }, { name: regexSearch }] };
    }

    const { data: categories, total } = await this.categoryRepository.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      populate: {
        path: 'parent',
        select: ['name'],
      },
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
    });

    const promises = categories.map(async (category) => {
      const productCount = await this.productRepository.getTotal({
        categoryId: category._id,
      });

      return { ...category, productCount };
    });

    const data = await Promise.all(promises);

    return {
      data,
      total,
    };
  }

  async getAllCategories(): Promise<GetCategoriesResDto> {
    return await this.categoryRepository.findAllAndCount(
      {},
      {
        populate: {
          path: 'parent',
          select: ['name'],
        },
        sort: {
          createdAt: -1,
        },
      },
    );
  }

  async createCategory(createCategoryDto: CreateCategoryDto): Promise<CategoryDocument> {
    const existingCategory = await this.categoryRepository.findOne({
      $or: [{ name: createCategoryDto.name }, { code: createCategoryDto.code }],
    });

    if (existingCategory) {
      throw new BadRequestException("Can't duplicate code or name");
    }

    if (createCategoryDto.parentId) {
      const parent = await this.categoryRepository.findOneById(createCategoryDto.parentId);

      if (!parent) {
        throw new BadRequestException('Parent category not found');
      }

      if ((await this.categoryRepository.getDepth(parent._id)) >= CATEGORY_MAX_DEPTH) {
        throw new BadRequestException(`Categories can be nested at most ${CATEGORY_MAX_DEPTH} levels deep`);
      }
    }

    return await this.categoryRepository.create(createCategoryDto);
  }

  async updateCategory(categoryId: string, updateCategoryDto: UpdateCategoryDto): Promise<CategoryDocument> {
    const currentCategory = await this.categoryRepository.findOneById(categoryId);

    if (!currentCategory) {
      throw new NotFoundException('Category not found');
    }

    if (categoryId === updateCategoryDto.parentId) {
      throw new BadRequestException('Parent category can not be itself');
    }

    const existingCategory = await this.categoryRepository.findOne({
      _id: {
        $ne: categoryId,
      },
      $or: [{ name: updateCategoryDto.name }, { code: updateCategoryDto.code }],
    });

    if (existingCategory) {
      throw new BadRequestException("Can't duplicate code or name");
    }

    let isRemoveParentId = false;

    if (currentCategory.parentId && !updateCategoryDto.parentId) {
      isRemoveParentId = true;
    }

    if (updateCategoryDto.parentId) {
      const parent = await this.categoryRepository.findOneById(updateCategoryDto.parentId);

      if (!parent) {
        throw new BadRequestException('Parent category not found');
      }

      const descendantIds = await this.categoryRepository.findDescendantIds(categoryId);

      if (descendantIds.includes(parent._id)) {
        throw new BadRequestException('Parent category can not be one of its own sub-categories');
      }

      const parentDepth = await this.categoryRepository.getDepth(parent._id);
      const subtreeHeight = await this.categoryRepository.getSubtreeHeight(categoryId);

      if (parentDepth + subtreeHeight > CATEGORY_MAX_DEPTH) {
        throw new BadRequestException(`Categories can be nested at most ${CATEGORY_MAX_DEPTH} levels deep`);
      }
    }

    const category = await this.categoryRepository.findOneByIdAndUpdate(categoryId, {
      ...updateCategoryDto,
      parentId: isRemoveParentId ? null : updateCategoryDto.parentId,
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  async deleteCategory(categoryId: string): Promise<boolean> {
    const productCount = await this.productRepository.getTotal({ categoryId });

    if (productCount > 0) {
      throw new BadRequestException(`Category still has ${productCount} products`);
    }

    const childCategories = await this.categoryRepository.findAll({ parentId: categoryId });

    if (childCategories.length > 0) {
      throw new BadRequestException(`Category still has child categories - ${childCategories.join(', ')}`);
    }

    const category = await this.categoryRepository.softDelete({ _id: categoryId });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return true;
  }
}
