import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ApiAuditLogEntity, ApiAuditLogSchema } from './api-audit-log.entity';
import { ApiAuditLogRepository } from './api-audit-log.repository';
import { ApiKeyController } from './api-key.controller';
import { ApiKeyEntity, ApiKeySchema } from './api-key.entity';
import { ApiKeyRepository } from './api-key.repository';
import { ApiKeyService } from './api-key.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ApiKeyEntity.name, schema: ApiKeySchema },
      { name: ApiAuditLogEntity.name, schema: ApiAuditLogSchema },
    ]),
  ],
  controllers: [ApiKeyController],
  providers: [ApiKeyService, ApiKeyRepository, ApiAuditLogRepository],
  exports: [ApiKeyService, ApiKeyRepository, ApiAuditLogRepository, MongooseModule],
})
export class ApiKeyModule {}
