import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type {
  SupplierFactoryDocument,
  SupplierGroupDocument,
  SupplierListingDocument,
} from './supplier-catalog.entity';
import { SupplierFactoryEntity, SupplierGroupEntity, SupplierListingEntity } from './supplier-catalog.entity';

@Injectable()
export class SupplierFactoryRepository extends DatabaseRepositoryAbstract<
  SupplierFactoryEntity,
  SupplierFactoryDocument
> {
  constructor(@InjectModel(SupplierFactoryEntity.name) model: Model<SupplierFactoryEntity>) {
    super(model);
  }
}

@Injectable()
export class SupplierListingRepository extends DatabaseRepositoryAbstract<
  SupplierListingEntity,
  SupplierListingDocument
> {
  constructor(@InjectModel(SupplierListingEntity.name) model: Model<SupplierListingEntity>) {
    super(model);
  }
}

@Injectable()
export class SupplierGroupRepository extends DatabaseRepositoryAbstract<SupplierGroupEntity, SupplierGroupDocument> {
  constructor(@InjectModel(SupplierGroupEntity.name) model: Model<SupplierGroupEntity>) {
    super(model);
  }
}
