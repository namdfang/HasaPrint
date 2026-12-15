import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { SystemConfigModule } from '../system-config/system-config.module';
import { OrbitUploadEntity, OrbitUploadSchema } from './orbit-upload.entity';
import { OrbitUploadRepository } from './orbit-upload.repository';
import { OrbitService } from './orbit.service';

@Module({
  imports: [
    SystemConfigModule, // OrbitService đọc/ghi tài khoản active (orbit_active_account)
    MongooseModule.forFeature([{ name: OrbitUploadEntity.name, schema: OrbitUploadSchema }]),
  ],
  providers: [OrbitService, OrbitUploadRepository],
  exports: [OrbitService, OrbitUploadRepository],
})
export class OrbitModule {}
