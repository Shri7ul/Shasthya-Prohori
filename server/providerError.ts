import type { VoiceErrorKind } from './voiceDiagnostics';

export class ProviderError extends Error {
  readonly rateLimited: boolean;
  readonly retryAfter: string | null;
  readonly partialTranscript: string | null;
  readonly kind: VoiceErrorKind;
  readonly httpStatus: number | null;

  constructor(
    message: string,
    rateLimited = false,
    retryAfter: string | null = null,
    partialTranscript: string | null = null,
    kind: VoiceErrorKind = 'provider_error',
    httpStatus: number | null = null,
  ) {
    super(message);
    this.name = 'ProviderError';
    this.rateLimited = rateLimited;
    this.retryAfter = retryAfter;
    this.partialTranscript = partialTranscript;
    this.kind = kind;
    this.httpStatus = httpStatus;
  }
}
