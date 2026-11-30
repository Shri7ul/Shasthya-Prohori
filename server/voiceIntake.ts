import {
  clientIp,
  consumeRateLimit,
  contentLength,
  envValue,
  errorResponse,
  isSameOrigin,
  jsonResponse,
  methodNotAllowed,
} from './http';
import { AttemptBudget, VOICE_TOTAL_BUDGET_MS } from './budget';
import {
  GeminiRequestError,
  GEMINI_FALLBACK_TIMEOUT_MS,
  GEMINI_PRIMARY_TIMEOUT_MS,
} from './gemini';
import { ProviderError } from './providerError';
import { MIME_EXTENSIONS, MAX_AUDIO_BYTES } from './transcribe';
import { DEFAULT_GROQ_LLM_MODEL } from './textExtraction';
import {
  DEFAULT_GROQ_STT_MODEL,
  geminiVoiceIntake,
  getGeminiModels,
  getProviderOrder,
  groqVoiceIntake,
  type VoiceDraft,
} from './voiceProviders';

const MAX_MULTIPART_BYTES = MAX_AUDIO_BYTES + 64 * 1024;
const VOICE_RATE_LIMIT = { limit: 6, windowMs: 60_000 } as const;

interface FailureState {
  rateLimited: boolean;
  retryAfter: string | null;
  partialTranscript: string | null;
}

function failureFor(error: unknown): FailureState {
  if (error instanceof GeminiRequestError) {
    return {
      rateLimited: error.status === 429,
      retryAfter: error.retryAfter,
      partialTranscript: null,
    };
  }
  if (error instanceof ProviderError) {
    return {
      rateLimited: error.rateLimited,
      retryAfter: error.retryAfter,
      partialTranscript: error.partialTranscript,
    };
  }
  return { rateLimited: false, retryAfter: null, partialTranscript: null };
}

function isAudioMime(mime: string): boolean {
  return Object.prototype.hasOwnProperty.call(MIME_EXTENSIONS, mime);
}

export async function handleVoiceIntake(request: Request): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!isSameOrigin(request)) {
    return errorResponse(403, 'forbidden_origin', 'Cross-origin request rejected.');
  }

  const declaredLength = contentLength(request);
  if (declaredLength !== null && declaredLength > MAX_MULTIPART_BYTES) {
    return errorResponse(413, 'too_large', 'Audio upload is too large.');
  }

  const decision = consumeRateLimit(
    `voice-intake:${clientIp(request)}`,
    VOICE_RATE_LIMIT,
  );
  if (!decision.allowed) {
    return errorResponse(429, 'rate_limited', 'Too many voice intake requests.', {
      'Retry-After': String(decision.retryAfterSec),
    });
  }

  const geminiKey = envValue('GEMINI_API_KEY');
  const groqKey = envValue('GROQ_API_KEY');
  const order = getProviderOrder().filter((provider) =>
    provider === 'gemini' ? Boolean(geminiKey) : Boolean(groqKey),
  );
  if (order.length === 0) {
    return errorResponse(503, 'not_configured', 'Voice intake is not configured.');
  }

  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return errorResponse(400, 'invalid_input', 'Expected multipart/form-data.');
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse(400, 'invalid_input', 'Could not read the audio upload.');
  }

  const file = form.get('audio');
  if (!(file instanceof Blob)) {
    return errorResponse(400, 'invalid_input', 'Missing audio file.');
  }
  if (file.size === 0) {
    return errorResponse(400, 'invalid_input', 'The audio file is empty.');
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return errorResponse(413, 'too_large', 'Audio upload is too large.');
  }

  const mime = file.type.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!isAudioMime(mime)) {
    return errorResponse(400, 'invalid_input', 'Unsupported audio type.');
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return errorResponse(400, 'invalid_input', 'Could not read the audio upload.');
  }
  const models = getGeminiModels();
  const groqModel = envValue('GROQ_STT_MODEL') ?? DEFAULT_GROQ_STT_MODEL;
  const groqLlmModel = envValue('GROQ_LLM_MODEL') ?? DEFAULT_GROQ_LLM_MODEL;
  const budget = new AttemptBudget(VOICE_TOTAL_BUDGET_MS);

  let lastEmpty: { readonly provider: string; readonly draft: VoiceDraft } | null = null;
  let failure: FailureState = {
    rateLimited: false,
    retryAfter: null,
    partialTranscript: null,
  };
  let attempted = false;

  const rememberFailure = (error: unknown): void => {
    const next = failureFor(error);
    failure = {
      rateLimited: failure.rateLimited || next.rateLimited,
      retryAfter: failure.retryAfter ?? next.retryAfter,
      partialTranscript: failure.partialTranscript ?? next.partialTranscript,
    };
  };

  providerLoop: for (const provider of order) {
    if (provider === 'gemini' && geminiKey) {
      const geminiModels = [models.primary, models.fallback].filter(
        (model, index, all) => model.length > 0 && all.indexOf(model) === index,
      );
      for (const [index, model] of geminiModels.entries()) {
        if (!budget.canStart()) break providerLoop;
        attempted = true;
        const attemptMs = index === 0 ? GEMINI_PRIMARY_TIMEOUT_MS : GEMINI_FALLBACK_TIMEOUT_MS;
        const timeoutMs = budget.nextTimeout(attemptMs);
        try {
          const draft = await geminiVoiceIntake(bytes, mime, geminiKey, model, timeoutMs);
          const providerId = `gemini:${model}`;
          if (draft.transcript) {
            return jsonResponse({ ...draft, provider: providerId });
          }
          lastEmpty = { provider: providerId, draft };
        } catch (error) {
          rememberFailure(error);
        }
      }
      continue;
    }

    if (provider === 'groq' && groqKey) {
      if (!budget.canStart()) break;
      attempted = true;
      const timeoutMs = budget.nextTimeout(12_000);
      try {
        const draft = await groqVoiceIntake(
          bytes,
          mime,
          groqKey,
          groqModel,
          groqLlmModel,
          timeoutMs,
        );
        const providerId = `groq:${groqModel}`;
        if (draft.transcript) {
          return jsonResponse({ ...draft, provider: providerId });
        }
        lastEmpty = { provider: providerId, draft };
      } catch (error) {
        rememberFailure(error);
      }
    }
  }

  if (failure.partialTranscript) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: 'upstream_error',
          message: 'Voice provider returned a transcript but extraction failed.',
        },
        transcript: failure.partialTranscript,
      },
      502,
    );
  }

  if (lastEmpty) {
    return jsonResponse({ ...lastEmpty.draft, provider: lastEmpty.provider });
  }

  if (failure.rateLimited) {
    const headers: HeadersInit | undefined = failure.retryAfter
      ? { 'Retry-After': failure.retryAfter }
      : undefined;
    return errorResponse(
      429,
      'rate_limited',
      'Voice provider is rate limited.',
      headers,
    );
  }

  if (!attempted) {
    return errorResponse(503, 'not_configured', 'Voice intake is not configured.');
  }
  return errorResponse(502, 'upstream_error', 'Voice intake service unavailable.');
}
