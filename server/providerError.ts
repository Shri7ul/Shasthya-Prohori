export class ProviderError extends Error {
  readonly rateLimited: boolean;
  readonly retryAfter: string | null;
  readonly partialTranscript: string | null;

  constructor(
    message: string,
    rateLimited = false,
    retryAfter: string | null = null,
    partialTranscript: string | null = null,
  ) {
    super(message);
    this.name = 'ProviderError';
    this.rateLimited = rateLimited;
    this.retryAfter = retryAfter;
    this.partialTranscript = partialTranscript;
  }
}
