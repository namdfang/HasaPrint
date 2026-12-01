import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { FolderDocument } from './folder.entity';
import { FolderEntity } from './folder.entity';

@Injectable()
export class FolderRepository extends DatabaseRepositoryAbstract<FolderEntity, FolderDocument> {
  constructor(
    @InjectModel(FolderEntity.name)
    private readonly folderModel: Model<FolderEntity>,
  ) {
    super(folderModel);
  }
}
