import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { CustomerPriceDocument } from './customer-price.entity';
import { CustomerPriceEntity } from './customer-price.entity';

@Injectable()
export class CustomerPriceRepository extends DatabaseRepositoryAbstract<CustomerPriceEntity, CustomerPriceDocument> {
  constructor(
    @InjectModel(CustomerPriceEntity.name)
    private readonly customerPriceModel: Model<CustomerPriceEntity>,
  ) {
    super(customerPriceModel);
  }
}
