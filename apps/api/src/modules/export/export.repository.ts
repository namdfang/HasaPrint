import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { ExportDocument } from './export.entity';
import { ExportEntity } from './export.entity';
@Injectable()
export class ExportRepository extends DatabaseRepositoryAbstract<ExportEntity, ExportDocument> {
  constructor(
    @InjectModel(ExportEntity.name)
    private readonly exportModel: Model<ExportEntity>,
  ) {
    super(exportModel);
  }
}
