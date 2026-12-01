import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { ModifierPriceDocument } from './modifier-price.entity';
import { ModifierPriceEntity } from './modifier-price.entity';

@Injectable()
export class ModifierPriceRepository extends DatabaseRepositoryAbstract<ModifierPriceEntity, ModifierPriceDocument> {
  constructor(
    @InjectModel(ModifierPriceEntity.name)
    private readonly modifierPriceModel: Model<ModifierPriceEntity>,
  ) {
    super(modifierPriceModel);
  }
}
