import { SetMetadata } from '@nestjs/common';
import type { ApiScope } from 'shared';

export const REQUIRE_SCOPE_KEY = 'partner.requireScope';

export const RequireScope = (scope: ApiScope) => SetMetadata(REQUIRE_SCOPE_KEY, scope);
