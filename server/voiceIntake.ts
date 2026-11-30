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
import { AttemptBudget, MIN_PROVIDER_ATTEMPT_MS, VOICE_TOTAL_BUDGET_MS } from './budget';
import {
  GeminiRequestError,
  GEMINI_FALLBACK_TIMEOUT_MS,
  GEMINI_PRIMARY_TIMEOUT_MS,
} from './gemini';
import { isGroqAuthRejected } from './groqAuth';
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

type ResponseOutcome =
  | 'empty_transcript'
  | 'rate_limited'
  | 'blocked'
  | 'output_invalid'
  | 'provider_error';

/**
 * One outcome wins regardless of which provider answered last. Gemini's empty
 * transcript is more actionable than a later Groq auth failure.
 */
const OUTCOME_PRIORITY: Readonly<Record<ResponseOutcome, number>> = {
  provider_error: 0,
  output_invalid: 1,
  blocked: 2,
  rate_limited: 3,
  empty_transcript: 4,
};

const GEMINI_RETRY_DELAYS_MS = [800, 1600] as const;

interface AttemptFailure {
  retryAfter: string | null;
  partialTranscript: string | null;
  kind: VoiceErrorKind;
}

function failureFor(error: unknown): AttemptFailure {
  if (error instanceof GeminiRequestError) {
    return {
      retryAfter: error.retryAfter,
      partialTranscript: null,
      kind: error.kind,
    };
  }
  if (error instanceof ProviderError) {
    return {
      retryAfter: error.retryAfter,
      partialTranscript: error.partialTranscript,
      kind: error.kind,
    };
  }
  return {
    retryAfter: null,
    partialTranscript: null,
    kind: 'provider_error',
  };
}

function isRetryableGemini(error: unknown): boolean {
  // Retry only explicit transient HTTP failures on the primary model. A
  // timeout has already spent its full attempt budget; retrying it would
  // starve the mid/Lite fallbacks. Timeouts therefore move down the chain.
  return error instanceof GeminiRequestError &&
    error.kind === 'http_error' &&
    (error.status === 500 || error.status === 503);
}

function outcomeFor(kind: VoiceErrorKind): ResponseOutcome {
  if (isEmptyKind(kind)) return 'empty_transcript';
  if (kind === 'rate_limited') return 'rate_limited';
  if (kind === 'blocked') return 'blocked';
  if (isDurationKind(kind)) return 'output_invalid';
  return 'provider_error';
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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
  const groqUsable = Boolean(groqKey) && !isGroqAuthRejected();
  const order = getProviderOrder().filter((provider) =>
    provider === 'gemini' ? Boolean(geminiKey) : groqUsable,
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
  const attempts: VoiceAttemptDiagnostic[] = [];
  const observe = debugEnabled
    ? (attempt: VoiceAttemptDiagnostic): void => {
        const enriched = {
          ...attempt,
          audioBytes: bytes.byteLength,
          audioMime: mime,
          durationMsClient,
        };
        attempts.push(enriched);
        logVoiceAttempt(enriched);
      }
    : undefined;
  let answeredBy: string | null = null;
  const debugInfo = (): VoiceDebugInfo => ({
    attempts,
    audioBytes: bytes.byteLength,
    audioMime: mime,
    durationMsClient,
    answeredBy,
  });
  const withDebug = (body: Record<string, unknown>): Record<string, unknown> =>
    debugEnabled ? { ...body, debug: debugInfo() } : body;

  const models = getGeminiModels();
  const groqModel = envValue('GROQ_STT_MODEL') ?? DEFAULT_GROQ_STT_MODEL;
  const groqLlmModel = envValue('GROQ_LLM_MODEL') ?? DEFAULT_GROQ_LLM_MODEL;
  const budget = new AttemptBudget(VOICE_TOTAL_BUDGET_MS);

  const emptyProviders = new Set<string>();
  let outcome: ResponseOutcome | null = null;
  let outcomeRetryAfter: string | null = null;
  let partialTranscript: string | null = null;
  let attempted = false;

  const noteOutcome = (next: ResponseOutcome, retryAfter: string | null = null): void => {
    const currentPriority = outcome === null ? -1 : OUTCOME_PRIORITY[outcome];
    const nextPriority = OUTCOME_PRIORITY[next];
    if (nextPriority > currentPriority) {
      outcome = next;
      outcomeRetryAfter = next === 'rate_limited' ? retryAfter : null;
    } else if (nextPriority === currentPriority && next === 'rate_limited' && !outcomeRetryAfter) {
      outcomeRetryAfter = retryAfter;
    }
  };

  const rememberFailure = (error: unknown): void => {
    const next = failureFor(error);
    partialTranscript ??= next.partialTranscript;
    noteOutcome(outcomeFor(next.kind), next.retryAfter);
  };

  const respondDraft = (draft: VoiceDraft, provider: string): Response => {
    answeredBy = provider;
    return jsonResponse(withDebug({ ...draft, provider }));
  };

  const respondFailure = (kind: ResponseOutcome): Response => {
    if (kind === 'rate_limited') {
      const headers: HeadersInit | undefined = outcomeRetryAfter
        ? { 'Retry-After': outcomeRetryAfter }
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
    if (kind === 'empty_transcript') {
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
    if (kind === 'output_invalid') {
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
      const geminiModels = [models.primary, models.mid, models.fallback].filter(
        (model, index, all) => model.length > 0 && all.indexOf(model) === index,
      );
      for (const [index, model] of geminiModels.entries()) {
        let retries = 0;
        while (true) {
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
            noteOutcome('empty_transcript');
            emptyProviders.add('gemini');
            // Empty speech is retried once with the next configured provider.
            break;
          } catch (error) {
            rememberFailure(error);
            const retryDelay = GEMINI_RETRY_DELAYS_MS[retries];
            if (
              index === 0 &&
              retryDelay !== undefined &&
              isRetryableGemini(error) &&
              budget.remainingMs() >= retryDelay + MIN_PROVIDER_ATTEMPT_MS
            ) {
              retries += 1;
              await wait(retryDelay);
              continue;
            }
            break;
          }
        }
        if (emptyProviders.has('gemini')) break;
      }
      continue;
    }

    if (provider === 'groq' && groqKey && !isGroqAuthRejected()) {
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
        noteOutcome('empty_transcript');
        emptyProviders.add('groq');
      } catch (error) {
        rememberFailure(error);
      }
    }
  }

  if (partialTranscript) {
    return jsonResponse(
      withDebug({
        ok: false,
        error: {
          code: 'upstream_error',
          message: 'Voice provider returned a transcript but extraction failed.',
        },
        transcript: partialTranscript,
      }),
      502,
    );
  }

  if (outcome) return respondFailure(outcome);

  if (!attempted) {
    return errorResponse(503, 'not_configured', 'Voice intake is not configured.');
  }
  return respondFailure('provider_error');
}
