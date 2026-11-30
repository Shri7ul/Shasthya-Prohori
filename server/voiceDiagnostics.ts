export type VoiceProviderName = 'gemini' | 'groq';

export type VoiceErrorKind =
  | 'ok'
  | 'empty_transcript'
  | 'empty_candidate'
  | 'blocked'
  | 'max_tokens'
  | 'truncated_json'
  | 'invalid_json'
  | 'invalid_fields'
  | 'http_error'
  | 'auth'
  | 'rate_limited'
  | 'timeout'
  | 'network'
  | 'provider_error';

export interface VoiceAttemptDiagnostic {
  readonly provider: VoiceProviderName;
  readonly model: string;
  readonly ok: boolean;
  readonly httpStatus: number | null;
  readonly finishReason: string | null;
  readonly promptBlockReason: string | null;
  readonly outputTokens: number | null;
  readonly thinkingTokens: number | null;
  readonly errorKind: VoiceErrorKind;
  readonly ms: number;
}

export interface VoiceBreakerDiagnostic {
  readonly model: string;
  readonly state: 'closed' | 'open' | 'half_open';
  readonly retryAfterMs: number;
}

export interface VoiceDebugInfo {
  readonly attempts: VoiceAttemptDiagnostic[];
  readonly audioBytes: number;
  readonly audioMime: string;
  readonly durationMsClient: number | null;
  readonly answeredBy: string | null;
  readonly breakers: VoiceBreakerDiagnostic[];
}

export type VoiceAttemptObserver = (attempt: VoiceAttemptDiagnostic) => void;

export const VOICE_DEBUG_HEADER = 'x-voice-debug';

/**
 * Diagnostics are opt-in from the dev client and gated again on the server.
 * `import.meta.env.DEV` is not available in the Node handler, so the client
 * only sends the header in development. Production also requires DEBUG_VOICE=1.
 */
export function voiceDebugAllowed(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const requested = request.headers.get(VOICE_DEBUG_HEADER) === '1';
  const forced = env.DEBUG_VOICE === '1';
  return forced || (requested && env.NODE_ENV !== 'production');
}

export function logVoiceAttempt(attempt: VoiceAttemptDiagnostic): void {
  // Metadata only: never audio bytes or transcript text.
  console.info(`[voice-intake] ${JSON.stringify(attempt)}`);
}

export function safeObserve(
  observer: VoiceAttemptObserver | undefined,
  attempt: VoiceAttemptDiagnostic,
): void {
  if (!observer) return;
  try {
    observer(attempt);
  } catch {
    // Diagnostics must never break a health request.
  }
}
