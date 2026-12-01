import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { Observable, catchError, tap, throwError } from 'rxjs';

import { ApiAuditLogRepository } from '../../api-key/api-audit-log.repository';

@Injectable()
export class ApiAuditLogInterceptor implements NestInterceptor {
  constructor(private readonly apiAuditLogRepository: ApiAuditLogRepository) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const start = Date.now();
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();

    return next.handle().pipe(
      tap((data) => {
        const durationMs = Date.now() - start;
        const statusCode: number = res?.statusCode || 200;
        const resourceId = this.extractResourceId(data);

        this.write(req, statusCode, durationMs, resourceId).catch(() => undefined);
      }),
      catchError((err) => {
        const durationMs = Date.now() - start;
        const statusCode: number = err?.status || err?.response?.statusCode || 500;
        const errorCode = err?.response?.error?.code || err?.response?.code;
        const errorMessage = err?.response?.error?.message || err?.message;

        this.write(req, statusCode, durationMs, undefined, errorCode, errorMessage).catch(() => undefined);

        return throwError(() => err);
      }),
    );
  }

  private extractResourceId(data: unknown): string | undefined {
    if (!data || typeof data !== 'object') return undefined;
    const d: any = data;

    return d?.data?.orderCode || d?.data?.variantCode || d?.data?._id;
  }

  private async write(
    req: any,
    statusCode: number,
    durationMs: number,
    resourceId?: string,
    errorCode?: string,
    errorMessage?: string,
  ) {
    if (!req.partnerApiKeyId) return;

    const bodySize = req.headers?.['content-length'] ? Number(req.headers['content-length']) : 0;

    try {
      await this.apiAuditLogRepository.create({
        userId: req.partnerUserId,
        apiKeyId: req.partnerApiKeyId,
        env: req.partnerEnv,
        method: (req.method || 'GET').toUpperCase(),
        path: (req.url || '').split('?')[0],
        statusCode,
        ip: req.partnerIp || req.ip || '',
        userAgent: req.headers?.['user-agent'],
        durationMs,
        errorCode,
        errorMessage,
        resourceId,
        requestBodySize: Number.isFinite(bodySize) ? bodySize : 0,
      });
    } catch {
      // swallow — audit log must not break request
    }
  }
}
