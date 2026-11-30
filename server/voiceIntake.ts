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
import {
  logVoiceAttempt,
  voiceDebugAllowed,
  type VoiceAttemptDiagnostic,
  type VoiceDebugInfo,
  type VoiceErrorKind,
} from './voiceDiagnostics';

const MAX_MULTIPART_BYTES = MAX_AUDIO_BYTES + 64 * 1024;
const VOICE_RATE_LIMIT = { limit: 6, windowMs: 60_000 } as const;

interface FailureState {
  rateLimited: boolean;
  retryAfter: string | null;
  partialTranscript: string | null;
  kind: VoiceErrorKind | null;
}

function failureFor(error: unknown): FailureState {
  if (error instanceof GeminiRequestError) {
    return {
      rateLimited: error.status === 429,
      retryAfter: error.retryAfter,
      partialTranscript: null,
      kind: error.kind,
    };
  }
  if (error instanceof ProviderError) {
    return {
      rateLimited: error.rateLimited,
      retryAfter: error.retryAfter,
      partialTranscript: error.partialTranscript,
      kind: error.kind,
    };
  }
  return {
    rateLimited: false,
    retryAfter: null,
    partialTranscript: null,
    kind: 'provider_error',
  };
}

function isAudioMime(mime: string): boolean {
  return Object.prototype.hasOwnProperty.call(MIME_EXTENSIONS, mime);
}

function parseClientDuration(form: FormData): number | null {
  const raw = form.get('durationMs');
  if (typeof raw !== 'string' || !/^\d{1,6}$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 && value <= 300_000 ? value : null;
}

function isDurationKind(kind: VoiceErrorKind): boolean {
  return kind === 'max_tokens' || kind === 'truncated_json' || kind === 'invalid_json' || kind === 'invalid_fields';
}

function isEmptyKind(kind: VoiceErrorKind): boolean {
  return kind === 'empty_transcript' || kind === 'empty_candidate';
}

export async function handleVoiceIntake(request: Request): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!isSameOrigin(request)) {
    return errorResponse(403, 'forbidden_origin', 'Cross-origin request rejected.');
  }

  const debugEnabled = voiceDebugAllowed(request);
  const attempts: VoiceAttemptDiagnostic[] = [];
  const observe = debugEnabled
    ? (attempt: VoiceAttemptDiagnostic): void => {
        attempts.push(attempt);
        logVoiceAttempt(attempt);
      }
    : undefined;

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
  const durationMsClient = parseClientDuration(form);
  const debugInfo = (): VoiceDebugInfo => ({
    attempts,
    audioBytes: bytes.byteLength,
    audioMime: mime,
    durationMsClient,
  });
  const withDebug = (body: Record<string, unknown>): Record<string, unknown> =>
    debugEnabled ? { ...body, debug: debugInfo() } : body;

  const models = getGeminiModels();
  const groqModel = envValue('GROQ_STT_MODEL') ?? DEFAULT_GROQ_STT_MODEL;
  const groqLlmModel = envValue('GROQ_LLM_MODEL') ?? DEFAULT_GROQ_LLM_MODEL;
  const budget = new AttemptBudget(VOICE_TOTAL_BUDGET_MS);

  let lastEmpty: VoiceDraft | null = null;
  let sawEmpty = false;
  let failedAfterEmpty = false;
  const emptyProviders = new Set<string>();
  let failure: FailureState = {
    rateLimited: false,
    retryAfter: null,
    partialTranscript: null,
    kind: null,
  };
  let attempted = false;

  const rememberFailure = (error: unknown): void => {
    const next = failureFor(error);
    failure = {
      rateLimited: failure.rateLimited || next.rateLimited,
      retryAfter: failure.retryAfter ?? next.retryAfter,
      partialTranscript: failure.partialTranscript ?? next.partialTranscript,
      kind: next.kind ?? failure.kind,
    };
    if (sawEmpty) failedAfterEmpty = true;
  };

  const respondDraft = (draft: VoiceDraft, provider: string): Response =>
    jsonResponse(withDebug({ ...draft, provider }));

  const respondFailure = (kind: VoiceErrorKind, rateLimited: boolean): Response => {
    if (rateLimited || kind === 'rate_limited') {
      const headers: HeadersInit | undefined = failure.retryAfter
        ? { 'Retry-After': failure.retryAfter }
        : undefined;
      return jsonResponse(
        withDebug({
          ok: false,
          error: { code: 'rate_limited', message: 'Voice provider is rate limited.' },
        }),
        429,
        headers,
      );
    }
    if (isEmptyKind(kind)) {
      return jsonResponse(
        withDebug({
          ok: false,
          error: { code: 'empty_transcript', message: 'No speech was transcribed.' },
        }),
        422,
      );
    }
    if (kind === 'blocked') {
      return jsonResponse(
        withDebug({
          ok: false,
          error: { code: 'blocked', message: 'Voice provider blocked the response.' },
        }),
        422,
      );
    }
    if (isDurationKind(kind)) {
      return jsonResponse(
        withDebug({
          ok: false,
          error: {
            code: 'output_invalid',
            message: 'Voice provider returned truncated or invalid output.',
          },
        }),
        502,
      );
    }
    return jsonResponse(
      withDebug({
        ok: false,
        error: { code: 'provider_error', message: 'Voice provider or network failed.' },
      }),
      502,
    );
  };

  providerLoop: for (const provider of order) {
    if (emptyProviders.has(provider)) continue;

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
          const draft = await geminiVoiceIntake(
            bytes,
            mime,
            geminiKey,
            model,
            timeoutMs,
            observe,
          );
          const providerId = `gemini:${model}`;
          if (draft.transcript) return respondDraft(draft, providerId);
          lastEmpty = draft;
          sawEmpty = true;
          emptyProviders.add('gemini');
          // Empty speech is retried once with the next configured provider.
          break;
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
          observe,
        );
        const providerId = `groq:${groqModel}`;
        if (draft.transcript) return respondDraft(draft, providerId);
        lastEmpty = draft;
        sawEmpty = true;
        emptyProviders.add('groq');
      } catch (error) {
        rememberFailure(error);
      }
    }
  }

  if (failure.partialTranscript) {
    return jsonResponse(
      withDebug({
        ok: false,
        error: {
          code: 'upstream_error',
          message: 'Voice provider returned a transcript but extraction failed.',
        },
        transcript: failure.partialTranscript,
      }),
      502,
    );
  }

  if (lastEmpty && !failedAfterEmpty) {
    return respondFailure('empty_transcript', false);
  }

  if (failure.kind || failure.rateLimited) {
    return respondFailure(failure.kind ?? 'provider_error', failure.rateLimited);
  }

  if (lastEmpty) return respondFailure('empty_transcript', false);

  if (!attempted) {
    return errorResponse(503, 'not_configured', 'Voice intake is not configured.');
  }
  return respondFailure('provider_error', false);
}
