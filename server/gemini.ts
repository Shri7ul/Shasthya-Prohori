const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export const GEMINI_PRIMARY_TIMEOUT_MS = 15_000;
export const GEMINI_FALLBACK_TIMEOUT_MS = 10_000;
export const GEMINI_DEFAULT_TIMEOUT_MS = GEMINI_PRIMARY_TIMEOUT_MS;

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const DEFAULT_GEMINI_MODEL_FALLBACK = 'gemini-3.5-flash-lite';

export type GeminiThinkingLevel = 'MINIMAL' | 'LOW';

export class GeminiRequestError extends Error {
  readonly status: number;
  readonly retryAfter: string | null;

  constructor(status: number, message: string, retryAfter: string | null = null) {
    super(message);
    this.name = 'GeminiRequestError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function geminiEndpoint(model: string): string {
  const id = model.trim().replace(/^models\//, '');
  if (!id) throw new GeminiRequestError(502, 'Gemini model is empty.');
  return `${GEMINI_BASE}/${encodeURIComponent(id)}:generateContent`;
}

/**
 * Gemini 3.8 Flash does not support MINIMAL; LOW is its minimum documented
 * level. Flash-Lite and 3.6 Flash support MINIMAL. Earlier models must not
 * receive a thinkingConfig at all.
 */
export function thinkingLevelForModel(model: string): GeminiThinkingLevel | null {
  const id = model.trim().toLowerCase().replace(/^models\//, '');
  if (!id.includes('gemini-3')) return null;
  if (id.includes('3.8-flash')) return 'LOW';
  if (id.includes('flash-lite') || id.includes('3.6-flash') || id.includes('3-flash-preview')) {
    return 'MINIMAL';
  }
  return 'LOW';
}

function withMinimumThinking(
  body: Record<string, unknown>,
  model: string,
): Record<string, unknown> {
  const level = thinkingLevelForModel(model);
  if (!level) return body;

  const generationConfig = isRecord(body.generationConfig)
    ? body.generationConfig
    : {};
  const existingThinking = isRecord(generationConfig.thinkingConfig)
    ? generationConfig.thinkingConfig
    : {};
  return {
    ...body,
    generationConfig: {
      ...generationConfig,
      thinkingConfig: {
        ...existingThinking,
        thinkingLevel: existingThinking.thinkingLevel ?? level,
      },
    },
  };
}

function textFromParts(parts: unknown): string {
  if (!Array.isArray(parts)) return '';
  return parts
    .filter(isRecord)
    .filter((part) => typeof part.text === 'string' && part.thought !== true)
    .map((part) => part.text as string)
    .join('');
}

function outputText(payload: unknown): string {
  if (!isRecord(payload) || !Array.isArray(payload.candidates)) return '';
  const candidate = payload.candidates[0];
  if (!isRecord(candidate) || !isRecord(candidate.content)) return '';
  return textFromParts(candidate.content.parts);
}

/** Calls the stable generateContent REST endpoint and returns parsed JSON. */
export async function geminiGenerateJson(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  timeoutMs = GEMINI_DEFAULT_TIMEOUT_MS,
): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.max(1, timeoutMs));
  const requestBody = withMinimumThinking(body, model);

  let response: Response;
  try {
    response = await fetch(geminiEndpoint(model), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      throw new GeminiRequestError(504, 'Gemini request timed out.');
    }
    throw new GeminiRequestError(502, 'Gemini request failed.');
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new GeminiRequestError(
      response.status,
      'Gemini request failed.',
      response.headers.get('retry-after'),
    );
  }

  const payload: unknown = await response.json().catch(() => null);
  const text = outputText(payload).trim();
  if (!text) {
    const candidate = isRecord(payload) && Array.isArray(payload.candidates)
      ? payload.candidates[0]
      : null;
    const finishReason = isRecord(candidate) && typeof candidate.finishReason === 'string'
      ? candidate.finishReason
      : '';
    throw new GeminiRequestError(
      502,
      finishReason === 'MAX_TOKENS'
        ? 'Gemini output was truncated.'
        : 'Gemini returned no text.',
    );
  }

  const unfenced = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    return JSON.parse(unfenced);
  } catch {
    throw new GeminiRequestError(502, 'Gemini returned invalid JSON.');
  }
}
