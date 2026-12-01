import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { SystemConfigModule } from '../system-config/system-config.module';
import { RiinUploadEntity, RiinUploadSchema } from './riin-upload.entity';
import { RiinUploadRepository } from './riin-upload.repository';
import { RiinService } from './riin.service';

@Module({
  imports: [
    SystemConfigModule, // RiinService đọc/ghi tài khoản active (riin_active_account)
    MongooseModule.forFeature([{ name: RiinUploadEntity.name, schema: RiinUploadSchema }]),
  ],
  providers: [RiinService, RiinUploadRepository],
  exports: [RiinService, RiinUploadRepository],
})
export class RiinModule {}
