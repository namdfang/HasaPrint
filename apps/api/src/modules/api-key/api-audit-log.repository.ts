import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { DatabaseRepositoryAbstract } from 'core';
import { Model } from 'mongoose';

import type { ApiAuditLogDocument } from './api-audit-log.entity';
import { ApiAuditLogEntity } from './api-audit-log.entity';

@Injectable()
export class ApiAuditLogRepository extends DatabaseRepositoryAbstract<ApiAuditLogEntity, ApiAuditLogDocument> {
  constructor(
    @InjectModel(ApiAuditLogEntity.name)
    private readonly apiAuditLogModel: Model<ApiAuditLogEntity>,
  ) {
    super(apiAuditLogModel);
  }
}
