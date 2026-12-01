import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ApiScope } from 'shared';
import { PartnerApiErrorCode } from 'shared';

import { REQUIRE_SCOPE_KEY } from '../decorators/require-scope.decorator';

@Injectable()
export class ApiPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredScope = this.reflector.getAllAndOverride<ApiScope | undefined>(REQUIRE_SCOPE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredScope) return true;

    const req = context.switchToHttp().getRequest();
    const scopes: ApiScope[] = req.partnerScopes || [];

    if (!scopes.includes(requiredScope)) {
      throw new ForbiddenException({
        success: false,
        error: {
          code: PartnerApiErrorCode.ForbiddenScope,
          message: `Missing required scope: ${requiredScope}`,
        },
      });
    }

    return true;
  }
}
