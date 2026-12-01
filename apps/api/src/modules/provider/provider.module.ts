import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { PermissionEntity, PermissionSchema } from '@/modules/permission/permission.entity';
import { UserEntity, UserSchema } from '@/modules/user/user.entity';

import { ProviderController } from './provider.controller';
import { ProviderEntity, ProviderSchema } from './provider.entity';
import { ProviderRepository } from './provider.repository';
import { ProviderService } from './provider.service';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: ProviderEntity.name,
        schema: ProviderSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: PermissionEntity.name,
        schema: PermissionSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: UserEntity.name,
        schema: UserSchema,
      },
    ]),
  ],
  controllers: [ProviderController],
  providers: [ProviderService, ProviderRepository],
  exports: [ProviderService, ProviderRepository],
})
export class ProviderModule {}
