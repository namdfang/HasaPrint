import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { Catch, HttpException, HttpStatus } from '@nestjs/common';
import { PartnerApiErrorCode } from 'shared';
import { ZodError } from 'zod';

interface ZodIssueLike {
  code: string;
  message: string;
  path: (string | number)[];
}

interface PartnerOrderErrorGrouped {
  index: number;
  externalRef?: string;
  issues: Array<{ field: string; code: string; message: string }>;
}

function formatPath(path: (string | number)[]): string {
  return path
    .map((p, i) => (typeof p === 'number' ? `[${p}]` : i === 0 ? p : `.${p}`))
    .join('');
}

function groupZodIssues(issues: ZodIssueLike[], bodyOrders?: any[]): PartnerOrderErrorGrouped[] {
  const grouped = new Map<number, PartnerOrderErrorGrouped>();
  const ungrouped: ZodIssueLike[] = [];

  for (const issue of issues) {
    // path[0] === 'orders' và path[1] là số → group theo index
    if (issue.path[0] === 'orders' && typeof issue.path[1] === 'number') {
      const idx = issue.path[1];
      let entry = grouped.get(idx);

      if (!entry) {
        entry = {
          index: idx,
          externalRef: bodyOrders?.[idx]?.externalRef,
          issues: [],
        };
        grouped.set(idx, entry);
      }

      // strip "orders[idx]." prefix from field path
      const subPath = issue.path.slice(2);

      entry.issues.push({
        field: subPath.length ? formatPath(subPath) : '<order>',
        code: issue.code,
        message: issue.message,
      });
    } else {
      ungrouped.push(issue);
    }
  }

  const result = [...grouped.values()].sort((a, b) => a.index - b.index);

  // Ungrouped issues → đặt vào index -1 hoặc bỏ vào order 0
  if (ungrouped.length > 0) {
    result.unshift({
      index: -1,
      issues: ungrouped.map((i) => ({
        field: formatPath(i.path),
        code: i.code,
        message: i.message,
      })),
    });
  }

  return result;
}

@Catch()
export class PartnerApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    // 1. ZodError (từ ZodValidationPipe trực tiếp)
    if (exception instanceof ZodError) {
      return this.sendZodErrors(response, exception.issues as ZodIssueLike[], request.body?.orders);
    }

    // 2. HttpException với payload đã đúng format (do service throw)
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();

      // Nếu res đã có shape { success: false, error: {...} } → pass through
      if (typeof res === 'object' && res !== null && (res as any).success === false) {
        return response.status(status).send(res);
      }

      // Detect ZodError stringified trong message field (do global ZodValidationPipe wrap)
      const rawMessage =
        typeof res === 'string' ? res : (res as any).message || (res as any).response || exception.message;

      const zodIssues = this.tryParseZodIssues(rawMessage);

      if (zodIssues) {
        return this.sendZodErrors(response, zodIssues, request.body?.orders);
      }

      return response.status(status).send({
        success: false,
        error: {
          code: this.codeFromStatus(status),
          message: Array.isArray(rawMessage) ? rawMessage.join('; ') : rawMessage,
        },
      });
    }

    // 3. Unknown error → 500. Log via winston upstream — never return raw error
    // message because it may contain internal details (file paths, connection strings).
    return response.status(HttpStatus.INTERNAL_SERVER_ERROR).send({
      success: false,
      error: {
        code: PartnerApiErrorCode.InternalError,
        message: 'Internal server error',
      },
    });
  }

  private sendZodErrors(response: any, issues: ZodIssueLike[], bodyOrders?: any[]) {
    const errors = groupZodIssues(issues, bodyOrders);

    return response.status(HttpStatus.BAD_REQUEST).send({
      success: false,
      error: {
        code: PartnerApiErrorCode.ValidationError,
        message:
          errors.length > 0
            ? `${errors.length} order${errors.length > 1 ? 's' : ''} không hợp lệ. Không có order nào được tạo.`
            : 'Validation failed',
        details: { errors },
      },
    });
  }

  /**
   * Detect ZodError đã bị stringify trong message của HttpException.
   * Trả về parsed issues array nếu match, null nếu không.
   */
  private tryParseZodIssues(raw: unknown): ZodIssueLike[] | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();

    if (!trimmed.startsWith('[')) return null;

    try {
      const parsed = JSON.parse(trimmed);

      if (
        Array.isArray(parsed) &&
        parsed.length > 0 &&
        typeof parsed[0] === 'object' &&
        parsed[0] !== null &&
        'code' in parsed[0] &&
        'path' in parsed[0] &&
        'message' in parsed[0]
      ) {
        return parsed as ZodIssueLike[];
      }
    } catch {
      return null;
    }

    return null;
  }

  private codeFromStatus(status: number): PartnerApiErrorCode {
    switch (status) {
      case 400:
        return PartnerApiErrorCode.ValidationError;
      case 401:
        return PartnerApiErrorCode.Unauthorized;
      case 403:
        return PartnerApiErrorCode.ForbiddenScope;
      case 404:
        return PartnerApiErrorCode.NotFound;
      case 409:
        return PartnerApiErrorCode.DuplicateExternalRef;
      case 429:
        return PartnerApiErrorCode.RateLimited;
      default:
        return PartnerApiErrorCode.InternalError;
    }
  }
}
