const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const GEMINI_API_REVISION = '2026-05-20';
const GEMINI_TIMEOUT_MS = 25_000;

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const DEFAULT_GEMINI_MODEL_FALLBACK = 'gemini-3.5-flash-lite';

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

function textFromContent(content: unknown): string {
  if (!Array.isArray(content)) return '';
  return content
    .filter(isRecord)
    .filter((part) => part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text as string)
    .join('');
}

function outputText(payload: unknown): string {
  if (!isRecord(payload)) return '';
  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text;
  }

  if (Array.isArray(payload.steps)) {
    const text = payload.steps
      .filter(isRecord)
      .filter((step) => step.type === 'model_output')
      .map((step) => textFromContent(step.content))
      .join('');
    if (text) return text;
  }

  if (Array.isArray(payload.outputs)) {
    const text = payload.outputs
      .filter(isRecord)
      .map((output) => (typeof output.text === 'string' ? output.text : ''))
      .join('');
    if (text) return text;
  }

  if (Array.isArray(payload.candidates)) {
    const first = payload.candidates[0];
    if (isRecord(first) && isRecord(first.content)) {
      const text = textFromContent(first.content.parts);
      if (text) return text;
    }
  }

  return '';
}

export async function geminiGenerateJson(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
        'Api-Revision': GEMINI_API_REVISION,
      },
      body: JSON.stringify({ model, ...body }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new GeminiRequestError(
        response.status,
        'Gemini request failed.',
        response.headers.get('retry-after'),
      );
    }

    const payload: unknown = await response.json().catch(() => null);
    const text = outputText(payload).trim();
    if (!text) throw new GeminiRequestError(502, 'Gemini returned no text.');

    const unfenced = text
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    try {
      return JSON.parse(unfenced);
    } catch {
      throw new GeminiRequestError(502, 'Gemini returned invalid JSON.');
    }
  } finally {
    clearTimeout(timeout);
  }
}
