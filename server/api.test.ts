import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleExtract, MAX_TEXT_CHARS } from './extract';
import { handleTranscribe, MAX_AUDIO_BYTES } from './transcribe';
import { parseExtraction } from './extraction';
import { consumeRateLimit, resetRateLimits } from './http';

function jsonRequest(body: unknown, extraHeaders?: HeadersInit): Request {
  return new Request('https://example.test/api/extract-symptoms', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(extraHeaders ?? {}) },
    body: JSON.stringify(body),
  });
}

function mockJson(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function errorCode(response: Response): Promise<string> {
  const body: unknown = await response.json();
  if (typeof body === 'object' && body !== null && 'error' in body) {
    const error = (body as { error?: { code?: unknown } }).error;
    if (typeof error?.code === 'string') return error.code;
  }
  return '';
}

function extractionResponse(): Response {
  return mockJson({
    choices: [
      {
        message: {
          content: JSON.stringify({
            symptoms: ['fever', 'headache'],
            unmapped: [],
            confidence: 'high',
          }),
        },
      },
    ],
  });
}

function geminiTextResponse(): Response {
  return mockJson({
    candidates: [
      {
        content: {
          parts: [
            {
              text: JSON.stringify({
                symptoms: ['fever', 'headache'],
                unmapped: [],
                confidence: 'high',
              }),
            },
          ],
        },
        finishReason: 'STOP',
      },
    ],
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetRateLimits();
});

describe('parseExtraction', () => {
  it('keeps only allowed, unique symptom IDs and caps unmapped text', () => {
    const result = parseExtraction({
      symptoms: ['fever', 'not_real', 'fever', 'low_urine'],
      unmapped: ['  একটি  ', 'একটি', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়'],
      confidence: 'high',
    });
    expect(result.symptoms).toEqual(['fever', 'low_urine']);
    expect(result.unmapped).toHaveLength(8);
    expect(result.unmapped[0]).toBe('একটি');
  });

  it('falls back to low confidence and empty arrays for loose JSON', () => {
    expect(parseExtraction({ confidence: 'certain' })).toEqual({
      symptoms: [],
      unmapped: [],
      confidence: 'low',
    });
  });

  it('rejects a non-object payload', () => {
    expect(() => parseExtraction(null)).toThrow();
  });
});

describe('handleExtract', () => {
  it('returns a validated extraction on success', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock.mockResolvedValue(extractionResponse());
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleExtract(jsonRequest({ text: 'জ্বর আর মাথাব্যথা' }));
    expect(response.status).toBe(200);
    const body: unknown = await response.json();
    expect(body).toEqual({
      symptoms: ['fever', 'headache'],
      unmapped: [],
      confidence: 'high',
    });
  });

  it('uses Gemini first for typed-text extraction when configured', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'gemini-test-key');
    vi.stubEnv('GROQ_API_KEY', 'groq-test-key');
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock.mockResolvedValue(geminiTextResponse());
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleExtract(jsonRequest({ text: 'জ্বর আর মাথাব্যথা' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      symptoms: ['fever', 'headache'],
      unmapped: [],
      confidence: 'high',
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/v1beta/models/gemini-3.8-flash:generateContent',
    );
    const request = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      systemInstruction: unknown;
      contents: unknown;
      generationConfig: {
        responseMimeType: string;
        responseSchema: unknown;
        thinkingConfig: { thinkingLevel: string };
      };
    };
    expect(request.systemInstruction).toBeTruthy();
    expect(request.contents).toBeTruthy();
    expect(request.generationConfig.responseMimeType).toBe('application/json');
    expect(request.generationConfig.responseSchema).toBeTruthy();
    expect(request.generationConfig.thinkingConfig.thinkingLevel).toBe('LOW');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to the existing Groq model when Gemini text extraction fails', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'gemini-test-key');
    vi.stubEnv('GROQ_API_KEY', 'groq-test-key');
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(new Response('{}', { status: 429 }))
      .mockResolvedValueOnce(extractionResponse());
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleExtract(jsonRequest({ text: 'জ্বর আর মাথাব্যথা' }));
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
      'https://api.groq.com/openai/v1/chat/completions',
    );
  });

  it('rejects empty text with invalid_input', async () => {
    const response = await handleExtract(jsonRequest({ text: '   ' }));
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('invalid_input');
  });

  it('rejects text longer than the cap with too_large', async () => {
    const response = await handleExtract(
      jsonRequest({ text: 'ক'.repeat(MAX_TEXT_CHARS + 1) }),
    );
    expect(response.status).toBe(413);
    expect(await errorCode(response)).toBe('too_large');
  });

  it('maps an upstream 429 to rate_limited and preserves Retry-After', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock.mockResolvedValue(
      new Response('{}', {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '7' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleExtract(jsonRequest({ text: 'জ্বর' }));
    expect(response.status).toBe(429);
    expect(await errorCode(response)).toBe('rate_limited');
    expect(response.headers.get('retry-after')).toBe('7');
  });

  it('returns upstream_error for a non-JSON model reply', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock.mockResolvedValue(
      mockJson({ choices: [{ message: { content: '{"symptoms":' } }] }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await handleExtract(jsonRequest({ text: 'জ্বর' }));
    expect(response.status).toBe(502);
    expect(await errorCode(response)).toBe('upstream_error');
  });

  it('rejects a cross-origin browser request', async () => {
    const response = await handleExtract(
      jsonRequest({ text: 'জ্বর' }, { origin: 'https://evil.test' }),
    );
    expect(response.status).toBe(403);
    expect(await errorCode(response)).toBe('forbidden_origin');
  });

  it('rejects malformed JSON with invalid_input', async () => {
    const request = new Request('https://example.test/api/extract-symptoms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"text":',
    });
    const response = await handleExtract(request);
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('invalid_input');
  });
});

describe('handleTranscribe', () => {
  it('transcribes webm audio with Bangla hints and returns trimmed text', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock.mockResolvedValue(mockJson({ text: '  জ্বর আর মাথাব্যথা  ' }));
    vi.stubGlobal('fetch', fetchMock);

    const form = new FormData();
    form.append('audio', new File([new Uint8Array(8)], 'voice.webm', { type: 'audio/webm' }));
    const request = new Request('https://example.test/api/transcribe', {
      method: 'POST',
      body: form,
    });
    const response = await handleTranscribe(request);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: 'জ্বর আর মাথাব্যথা' });

    const call = fetchMock.mock.calls[0];
    if (!call) throw new Error('Expected one Groq call');
    const [url, init] = call;
    expect(String(url)).toBe('https://api.groq.com/openai/v1/audio/transcriptions');
    expect(init?.method).toBe('POST');
    const sent = init?.body;
    if (!(sent instanceof FormData)) throw new Error('Expected multipart form data');
    expect(sent.get('model')).toBe('whisper-large-v3');
    expect(sent.get('language')).toBe('bn');
    expect(sent.get('temperature')).toBe('0');
    expect(String(sent.get('prompt'))).toContain('পাতলা পায়খানা');
    expect(sent.get('file')).toBeInstanceOf(File);
  });

  it('maps an upstream transcription 429 to rate_limited', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock.mockResolvedValue(
      new Response('{}', {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '9' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const form = new FormData();
    form.append('audio', new File([new Uint8Array(8)], 'voice.webm', { type: 'audio/webm' }));
    const request = new Request('https://example.test/api/transcribe', {
      method: 'POST',
      body: form,
    });
    const response = await handleTranscribe(request);
    expect(response.status).toBe(429);
    expect(await errorCode(response)).toBe('rate_limited');
    expect(response.headers.get('retry-after')).toBe('9');
  });

  it('rejects an oversized audio file with too_large', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const form = new FormData();
    form.append(
      'audio',
      new File([new Uint8Array(MAX_AUDIO_BYTES + 1)], 'voice.webm', {
        type: 'audio/webm',
      }),
    );
    const request = new Request('https://example.test/api/transcribe', {
      method: 'POST',
      body: form,
    });
    const response = await handleTranscribe(request);
    expect(response.status).toBe(413);
    expect(await errorCode(response)).toBe('too_large');
  });

  it('rejects an unsupported MIME type with invalid_input', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const form = new FormData();
    form.append('audio', new File([new Uint8Array(8)], 'voice.aac', { type: 'audio/aac' }));
    const request = new Request('https://example.test/api/transcribe', {
      method: 'POST',
      body: form,
    });
    const response = await handleTranscribe(request);
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('invalid_input');
  });

  it('rejects a request with no audio field', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key');
    const form = new FormData();
    form.append('other', 'value');
    const request = new Request('https://example.test/api/transcribe', {
      method: 'POST',
      body: form,
    });
    const response = await handleTranscribe(request);
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('invalid_input');
  });
});

describe('consumeRateLimit', () => {
  it('allows up to the limit and reports a retry delay', () => {
    const options = { limit: 2, windowMs: 60_000 };
    expect(consumeRateLimit('unit-test', options).allowed).toBe(true);
    expect(consumeRateLimit('unit-test', options).allowed).toBe(true);
    const blocked = consumeRateLimit('unit-test', options);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});
