import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ProductEntity, ProductSchema } from '../product/product.entity';
import { ProductRepository } from '../product/product.repository';
import { CategoryController } from './category.controller';
import { CategoryEntity, CategorySchema } from './category.entity';
import { CategoryRepository } from './category.repository';
import { CategoryService } from './category.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: CategoryEntity.name,
        schema: CategorySchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: ProductEntity.name,
        schema: ProductSchema,
      },
    ]),
  ],
  controllers: [CategoryController],
  providers: [CategoryService, CategoryRepository, ProductRepository],
  exports: [CategoryService],
})
export class CategoryModule {}
