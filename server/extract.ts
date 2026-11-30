import {
  clientIp,
  consumeRateLimit,
  contentLength,
  envValue,
  errorResponse,
  isJsonRequest,
  isSameOrigin,
  jsonResponse,
  methodNotAllowed,
} from './http';
import { ProviderError } from './providerError';
import { extractSymptomsFromText } from './textExtraction';

export const MAX_TEXT_CHARS = 1_000;
const MAX_BODY_BYTES = 16 * 1024;
const EXTRACT_RATE_LIMIT = { limit: 20, windowMs: 60_000 } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rateLimitHeaders(error: ProviderError): HeadersInit | undefined {
  return error.retryAfter ? { 'Retry-After': error.retryAfter } : undefined;
}

export async function handleExtract(request: Request): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!isSameOrigin(request)) {
    return errorResponse(403, 'forbidden_origin', 'Cross-origin request rejected.');
  }

  const declaredLength = contentLength(request);
  if (declaredLength !== null && declaredLength > MAX_BODY_BYTES) {
    return errorResponse(413, 'too_large', 'Request body is too large.');
  }

  const decision = consumeRateLimit(
    `extract:${clientIp(request)}`,
    EXTRACT_RATE_LIMIT,
  );
  if (!decision.allowed) {
    return errorResponse(429, 'rate_limited', 'Too many extraction requests.', {
      'Retry-After': String(decision.retryAfterSec),
    });
  }

  if (!isJsonRequest(request)) {
    return errorResponse(400, 'invalid_input', 'Expected application/json.');
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return errorResponse(400, 'invalid_input', 'Could not read the request body.');
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return errorResponse(413, 'too_large', 'Request body is too large.');
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return errorResponse(400, 'invalid_input', 'Request body must be valid JSON.');
  }

  if (!isRecord(body) || typeof body.text !== 'string') {
    return errorResponse(400, 'invalid_input', 'Expected a text field.');
  }

  const text = body.text.trim();
  if (!text) {
    return errorResponse(400, 'invalid_input', 'Text is empty.');
  }
  if (text.length > MAX_TEXT_CHARS) {
    return errorResponse(413, 'too_large', `Text exceeds ${MAX_TEXT_CHARS} characters.`);
  }

  if (!envValue('GEMINI_API_KEY') && !envValue('GROQ_API_KEY')) {
    return errorResponse(503, 'not_configured', 'Symptom extraction is not configured.');
  }

  try {
    const result = await extractSymptomsFromText(text);
    return jsonResponse(result.data);
  } catch (error) {
    if (error instanceof ProviderError && error.rateLimited) {
      return errorResponse(
        429,
        'rate_limited',
        'Extraction service is rate limited.',
        rateLimitHeaders(error),
      );
    }
    return errorResponse(502, 'upstream_error', 'Extraction service unavailable.');
  }
}
