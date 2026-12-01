import type { Provider } from '@nestjs/common';
import { Global, Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { JwtService } from '@nestjs/jwt';
import { AwsS3Service, BackblazeService, TelegramService } from 'core';

import { RedisCacheService } from '@/modules/redis-cache/redis-cache.service';

import {
  ApiConfigService,
  BeefunService,
  BurgerPrintsService,
  CustomCatService,
  FlashshipService,
  MerchizeService,
  PrintCareService,
  PrinteesService,
  RateLimiterService,
  UsFulfillService,
} from './services';
import { DreamshipService } from './services/dream-ship.service';
import { GearmentService } from './services/gearment.service';
import { HubFulfillService } from './services/hub-fulfill.service';
import { OnosPodService } from './services/onospod.service';
import { SharedController } from './shared.controller';

const providers: Provider[] = [
  ApiConfigService,
  {
    provide: BackblazeService,
    useFactory: (configService: ApiConfigService) =>
      new BackblazeService({
        accountId: configService.awsS3Config.accessKey,
        applicationKey: configService.awsS3Config.secretKey,
        bucketName: configService.awsS3Config.imagesBucketName.split('/')[0],
        apiUrl: configService.awsS3Config.endpoint,
      }),
    inject: [ApiConfigService],
  },
  {
    provide: TelegramService,
    useFactory: (configService: ApiConfigService) =>
      new TelegramService({
        botToken: configService.telegram.botToken,
      }),
    inject: [ApiConfigService],
  },
  {
    provide: AwsS3Service,
    useFactory: (configService: ApiConfigService) =>
      new AwsS3Service({
        endpoint: configService.awsS3Config.endpoint,
        bucketApiVersion: configService.awsS3Config.bucketApiVersion,
        bucketRegion: configService.awsS3Config.bucketRegion.split('/')[0],
        bucketName: configService.awsS3Config.imagesBucketName,
        accessKey: configService.awsS3Config.accessKey,
        secretKey: configService.awsS3Config.secretKey,
      }),
    inject: [ApiConfigService],
  },
  {
    provide: BeefunService,
    useFactory: (configService: ApiConfigService) => new BeefunService(configService),
    inject: [ApiConfigService],
  },
  {
    provide: FlashshipService,
    useFactory: (configService: ApiConfigService) => new FlashshipService(configService),
    inject: [ApiConfigService],
  },
  {
    provide: BurgerPrintsService,
    useFactory: (configService: ApiConfigService) => new BurgerPrintsService(configService),
    inject: [ApiConfigService],
  },
  {
    provide: PrintCareService,
    useFactory: (configService: ApiConfigService) => new PrintCareService(configService),
    inject: [ApiConfigService],
  },
  {
    provide: OnosPodService,
    useFactory: (configService: ApiConfigService) => new OnosPodService(configService),
    inject: [ApiConfigService],
  },
  MerchizeService,
  GearmentService,
  CustomCatService,
  UsFulfillService,
  HubFulfillService,
  DreamshipService,
  PrinteesService,
  RedisCacheService,
  JwtService,
  RateLimiterService,
];

@Global()
@Module({
  providers,
  imports: [CqrsModule],
  exports: [...providers, CqrsModule],
  controllers: [SharedController],
})
export class SharedModule {}
