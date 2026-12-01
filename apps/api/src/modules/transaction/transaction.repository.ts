import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { TransactionDocument } from './transaction.entity';
import { TransactionEntity } from './transaction.entity';
@Injectable()
export class TransactionRepository extends DatabaseRepositoryAbstract<TransactionEntity, TransactionDocument> {
  constructor(
    @InjectModel(TransactionEntity.name)
    private readonly transactionModel: Model<TransactionEntity>,
  ) {
    super(transactionModel);
  }
}
