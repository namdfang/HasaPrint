import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { API_KEY_HEADERS, ApiKeyEnv, canUseApi, PartnerApiErrorCode } from 'shared';
import { Logger } from 'winston';

import { ApiConfigService } from '@/shared/services';

import { ApiKeyService } from '../../api-key/api-key.service';
import { RedisCacheService } from '../../redis-cache/redis-cache.service';
import { UserService } from '../../user/user.service';
import { computeHmacSignature, constantTimeEqual, normalizeQueryString } from '../helpers/hmac.helper';

interface FastifyLikeRequest {
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  raw?: { url?: string; method?: string };
  ip?: string;
  rawBody?: Buffer | string;
}

function header(req: FastifyLikeRequest, name: string): string | undefined {
  const v = req.headers[name.toLowerCase()];

  return Array.isArray(v) ? v[0] : v;
}

function buildErrorPayload(code: PartnerApiErrorCode, message: string) {
  return { success: false, error: { code, message } };
}

@Injectable()
export class HmacAuthGuard implements CanActivate {
  constructor(
    private readonly apiKeyService: ApiKeyService,
    private readonly redisCacheService: RedisCacheService,
    private readonly configService: ApiConfigService,
    private readonly userService: UserService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<FastifyLikeRequest>();

    const partnerKey = header(req, API_KEY_HEADERS.PartnerKey);
    const timestamp = header(req, API_KEY_HEADERS.Timestamp);
    const nonce = header(req, API_KEY_HEADERS.Nonce);
    const signature = header(req, API_KEY_HEADERS.Signature);

    if (!partnerKey || !timestamp || !nonce || !signature) {
      throw new UnauthorizedException(
        buildErrorPayload(PartnerApiErrorCode.Unauthorized, 'Missing one of required headers: X-Partner-Key, X-Timestamp, X-Nonce, X-Signature'),
      );
    }

    const tsNumber = Number(timestamp);

    if (!Number.isFinite(tsNumber)) {
      throw new UnauthorizedException(
        buildErrorPayload(PartnerApiErrorCode.TimestampOutOfRange, 'X-Timestamp must be a unix timestamp in seconds'),
      );
    }

    const window = this.configService.partnerApi.timestampWindowSeconds;
    const nowSec = Math.floor(Date.now() / 1000);

    if (Math.abs(nowSec - tsNumber) > window) {
      throw new UnauthorizedException(
        buildErrorPayload(
          PartnerApiErrorCode.TimestampOutOfRange,
          `X-Timestamp must be within ${window}s of server time`,
        ),
      );
    }

    const apiKey = await this.apiKeyService.findActiveByPublicKey(partnerKey);

    if (!apiKey) {
      throw new UnauthorizedException(
        buildErrorPayload(PartnerApiErrorCode.InvalidKey, 'API key not found or revoked'),
      );
    }

    const ip = (req.ip || (req.headers['x-forwarded-for'] as string)?.split(',')[0] || '').trim();

    // Nonce replay protection
    const nonceKey = `partner-nonce:${apiKey.publicKey}:${nonce}`;
    const nonceTtl = this.configService.partnerApi.nonceTtlSeconds;
    const acquired = await this.redisCacheService.setIfNotExists(nonceKey, '1', nonceTtl);

    if (!acquired) {
      throw new UnauthorizedException(
        buildErrorPayload(PartnerApiErrorCode.NonceReplay, 'Nonce already used'),
      );
    }

    // Compute signature
    const secret = this.apiKeyService.decryptKeySecret(apiKey);
    const url = req.url || req.raw?.url || '';
    const [pathOnly, queryRaw = ''] = url.split('?');
    const method = (req.method || req.raw?.method || 'GET').toUpperCase();
    const bodyString = this.serializeBody(req);

    const expected = computeHmacSignature({
      method,
      path: pathOnly,
      queryString: normalizeQueryString(queryRaw),
      body: bodyString,
      timestamp,
      nonce,
      secret,
    });

    if (!constantTimeEqual(expected, signature)) {
      this.logger.info({
        message: JSON.stringify({
          event: 'partner-api.signature-mismatch',
          publicKeyPrefix: apiKey.publicKey.slice(0, 12),
          path: pathOnly,
        }),
      });
      throw new UnauthorizedException(
        buildErrorPayload(PartnerApiErrorCode.InvalidSignature, 'Signature mismatch'),
      );
    }

    // Seller bị tắt quyền API → key cũ cũng không gọi được (cache user:{id} bị xóa khi admin đổi quyền).
    const owner = await this.userService.getUserById(apiKey.userId).catch(() => null);

    if (!canUseApi(owner)) {
      throw new ForbiddenException(
        buildErrorPayload(PartnerApiErrorCode.ApiAccessDisabled, 'API access is not enabled for this account'),
      );
    }

    // Attach context to request
    (req as any).partnerUserId = apiKey.userId;
    (req as any).partnerApiKeyId = (apiKey as any)._id;
    (req as any).partnerEnv = apiKey.env as ApiKeyEnv;
    (req as any).partnerScopes = apiKey.scopes;
    (req as any).partnerIp = ip;
    (req as any).partnerKeyName = apiKey.name;

    // Fire-and-forget usage update
    this.apiKeyService.recordUsage((apiKey as any)._id, ip).catch(() => undefined);

    return true;
  }

  private serializeBody(req: FastifyLikeRequest): string {
    if (req.rawBody) {
      return Buffer.isBuffer(req.rawBody) ? req.rawBody.toString('utf8') : req.rawBody;
    }

    if (!req.body || typeof req.body !== 'object') return '';

    return JSON.stringify(req.body);
  }
}
