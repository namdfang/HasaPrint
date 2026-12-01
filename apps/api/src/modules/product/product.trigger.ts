import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type mongoose from 'mongoose';

import { RedisCacheService } from '../redis-cache/redis-cache.service';
import type { ProductDocument } from './product.entity';
import { ProductService } from './product.service';

@Injectable()
export class ProductTrigger {
  private productService: ProductService;

  constructor(
    private moduleRef: ModuleRef,
    private redisCacheService: RedisCacheService,
  ) {}

  initializeProductSchema(productSchema: mongoose.Schema<ProductDocument>) {
    productSchema.post(['findOneAndUpdate', 'updateOne', 'updateMany'], async (doc: ProductDocument) => {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (!this.productService) {
        this.productService = this.moduleRef.get(ProductService, { strict: false });
      }

      const cachedKey = `product:${doc._id}`;

      await this.redisCacheService.deleteKey(cachedKey);
    });
  }
}
