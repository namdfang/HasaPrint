import crypto from 'node:crypto';

export interface HmacComputeParams {
  method: string;
  path: string;
  queryString: string;
  body: string;
  timestamp: string;
  nonce: string;
  secret: string;
}

export function computeHmacSignature(params: HmacComputeParams): string {
  const bodyHash = crypto.createHash('sha256').update(params.body || '').digest('hex');
  const canonical = [
    params.method.toUpperCase(),
    params.path,
    params.queryString || '',
    bodyHash,
    params.timestamp,
    params.nonce,
  ].join('\n');

  return crypto.createHmac('sha256', params.secret).update(canonical).digest('hex');
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);

  if (bufA.length !== bufB.length) return false;

  return crypto.timingSafeEqual(bufA, bufB);
}

export function normalizeQueryString(qs: string): string {
  if (!qs) return '';
  const trimmed = qs.startsWith('?') ? qs.slice(1) : qs;

  if (!trimmed) return '';

  const params = new URLSearchParams(trimmed);
  const sorted = [...params.entries()].sort(([a], [b]) => a.localeCompare(b));

  return sorted.map(([k, v]) => `${k}=${v}`).join('&');
}
