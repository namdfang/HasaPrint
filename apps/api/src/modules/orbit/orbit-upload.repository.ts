import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { OrbitUploadDocument } from './orbit-upload.entity';
import { OrbitUploadEntity } from './orbit-upload.entity';

@Injectable()
export class OrbitUploadRepository extends DatabaseRepositoryAbstract<OrbitUploadEntity, OrbitUploadDocument> {
  constructor(
    @InjectModel(OrbitUploadEntity.name)
    private readonly orbitUploadModel: Model<OrbitUploadEntity>,
  ) {
    super(orbitUploadModel);
  }
}
