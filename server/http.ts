export type ApiErrorCode =
  | 'invalid_input'
  | 'too_large'
  | 'rate_limited'
  | 'forbidden_origin'
  | 'method_not_allowed'
  | 'not_configured'
  | 'upstream_error'
  | 'provider_error'
  | 'empty_transcript'
  | 'output_invalid'
  | 'blocked'
  | 'internal_error';

const JSON_HEADERS: Readonly<Record<string, string>> = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: HeadersInit,
): Response {
  const headers = new Headers(extraHeaders);
  for (const [name, value] of Object.entries(JSON_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export function errorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
  extraHeaders?: HeadersInit,
): Response {
  return jsonResponse({ ok: false, error: { code, message } }, status, extraHeaders);
}

export function methodNotAllowed(allow: string): Response {
  return errorResponse(405, 'method_not_allowed', 'Only POST is supported.', {
    Allow: allow,
  });
}

/**
 * Browser same-origin guard. Requests without an Origin header are allowed so
 * local scripts and health checks can call the endpoint; browsers send Origin
 * for every cross-origin POST. A mismatched Origin is always rejected.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  if (origin === 'null') return false;

  try {
    const originUrl = new URL(origin);
    const forwardedHost = request.headers.get('x-forwarded-host');
    const host = forwardedHost ?? request.headers.get('host') ?? new URL(request.url).host;
    const expectedHost = host.split(',')[0]?.trim() ?? '';
    return expectedHost.length > 0 && originUrl.host === expectedHost;
  } catch {
    return false;
  }
}

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 2_000;
const BUCKET_RETENTION_MS = 10 * 60_000;

export interface RateLimitOptions {
  readonly limit: number;
  readonly windowMs: number;
}

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly retryAfterSec: number;
}

export function consumeRateLimit(
  key: string,
  options: RateLimitOptions,
): RateLimitDecision {
  const now = Date.now();
  const existing = rateBuckets.get(key);

  if (!existing && rateBuckets.size >= MAX_BUCKETS) {
    for (const [bucketKey, bucket] of rateBuckets) {
      const newest = bucket.timestamps[bucket.timestamps.length - 1];
      if (newest === undefined || now - newest > BUCKET_RETENTION_MS) {
        rateBuckets.delete(bucketKey);
      }
    }
    if (rateBuckets.size >= MAX_BUCKETS) rateBuckets.clear();
  }

  const bucket = existing ?? { timestamps: [] };
  if (!existing) rateBuckets.set(key, bucket);

  bucket.timestamps = bucket.timestamps.filter(
    (timestamp) => now - timestamp < options.windowMs,
  );

  if (bucket.timestamps.length >= options.limit) {
    const oldest = bucket.timestamps[0];
    const waitMs = oldest === undefined ? options.windowMs : options.windowMs - (now - oldest);
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)) };
  }

  bucket.timestamps.push(now);
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimits(): void {
  rateBuckets.clear();
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const forwardedIp = forwarded?.split(',')[0]?.trim();
  if (forwardedIp) return forwardedIp;
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp && realIp.length > 0 ? realIp : 'unknown';
}

export function envValue(name: string): string | null {
  const value = process.env[name];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function contentLength(request: Request): number | null {
  const raw = request.headers.get('content-length');
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function isJsonRequest(request: Request): boolean {
  const contentType = request.headers.get('content-type');
  return contentType?.split(';')[0]?.trim().toLowerCase() === 'application/json';
}
