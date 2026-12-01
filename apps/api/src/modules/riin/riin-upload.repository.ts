import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { RiinUploadDocument } from './riin-upload.entity';
import { RiinUploadEntity } from './riin-upload.entity';

@Injectable()
export class RiinUploadRepository extends DatabaseRepositoryAbstract<RiinUploadEntity, RiinUploadDocument> {
  constructor(
    @InjectModel(RiinUploadEntity.name)
    private readonly riinUploadModel: Model<RiinUploadEntity>,
  ) {
    super(riinUploadModel);
  }
}
