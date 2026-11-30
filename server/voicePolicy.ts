/**
 * Voice-specific reliability rules. Kept in one object so timeout, retry,
 * breaker, and hedge behavior can be reviewed without reading the handler.
 *
 * These are deliberately shorter than the text-extraction timeout: audio
 * intake is latency-sensitive, and a failed model should not hold the user
 * for the full request budget.
 */
export const VOICE_POLICY = {
  timeouts: {
    geminiPrimaryMs: 8_000,
    geminiMidMs: 6_000,
    geminiLiteMs: 8_000,
    groqMs: 8_000,
  },
  retry: {
    /** A 500/503 fast failure gets one retry, never two. */
    maxRetries: 1,
    delayMs: 800,
    /** A 503 that already burned most of the attempt window is not retried. */
    fastWithinMs: 2_000,
    statuses: [500, 503] as const,
  },
  circuitBreaker: {
    cooldownMs: 120_000,
    failureStatuses: [500, 503] as const,
    countTimeout: true,
  },
  hedge: {
    enabled: true,
    /** Start the next Gemini model if the primary is still silent. */
    afterMs: 4_000,
    /** Prefer the primary if it also succeeds within this window. */
    preferPrimaryWithinMs: 500,
  },
} as const;

export function isRetryableVoiceStatus(status: number): boolean {
  return VOICE_POLICY.retry.statuses.some((value) => value === status);
}

export function isBreakerStatus(status: number): boolean {
  return VOICE_POLICY.circuitBreaker.failureStatuses.some((value) => value === status);
}