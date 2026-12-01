import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PartnerApiErrorCode } from 'shared';

import { ApiConfigService } from '@/shared/services';

import { RedisCacheService } from '../../redis-cache/redis-cache.service';

@Injectable()
export class ApiRateLimitGuard implements CanActivate {
  constructor(
    private readonly redisCacheService: RedisCacheService,
    private readonly configService: ApiConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const apiKeyId: string | undefined = req.partnerApiKeyId;

    if (!apiKeyId) return true;

    const perMinLimit = this.configService.partnerApi.rateLimitPerMin;
    const perDayLimit = this.configService.partnerApi.rateLimitPerDay;

    const nowSec = Math.floor(Date.now() / 1000);
    const minuteWindow = Math.floor(nowSec / 60);
    const dayWindow = Math.floor(nowSec / (60 * 60 * 24));

    const minuteKey = `rl:partner:${apiKeyId}:m:${minuteWindow}`;
    const dayKey = `rl:partner:${apiKeyId}:d:${dayWindow}`;

    const [minuteCount, dayCount] = await Promise.all([
      this.redisCacheService.incrementWithExpire(minuteKey, 65),
      this.redisCacheService.incrementWithExpire(dayKey, 60 * 60 * 24 + 60),
    ]);

    const remainingMin = Math.max(0, perMinLimit - minuteCount);
    const resetEpoch = (minuteWindow + 1) * 60;

    const res = context.switchToHttp().getResponse();

    if (res && typeof res.header === 'function') {
      res.header('X-RateLimit-Limit', String(perMinLimit));
      res.header('X-RateLimit-Remaining', String(remainingMin));
      res.header('X-RateLimit-Reset', String(resetEpoch));
    }

    if (minuteCount > perMinLimit || dayCount > perDayLimit) {
      throw new HttpException(
        {
          success: false,
          error: {
            code: PartnerApiErrorCode.RateLimited,
            message: 'Too many requests',
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
