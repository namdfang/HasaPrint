import type { ExecutionContext } from '@nestjs/common';
import { createParamDecorator } from '@nestjs/common';
import type { ApiKeyEnv, ApiScope } from 'shared';

export interface ApiUserContext {
  userId: string;
  apiKeyId: string;
  env: ApiKeyEnv;
  scopes: ApiScope[];
  ip: string;
}

export const ApiUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ApiUserContext => {
    const req = ctx.switchToHttp().getRequest();

    return {
      userId: req.partnerUserId,
      apiKeyId: req.partnerApiKeyId,
      env: req.partnerEnv,
      scopes: req.partnerScopes,
      ip: req.partnerIp,
    };
  },
);
