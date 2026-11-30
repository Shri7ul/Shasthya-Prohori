import { VOICE_POLICY } from './voicePolicy';

export type VoiceBreakerState = 'closed' | 'open' | 'half_open';

export interface VoiceBreakerSnapshot {
  readonly model: string;
  readonly state: VoiceBreakerState;
  readonly retryAfterMs: number;
}

interface BreakerEntry {
  openUntil: number;
  probeInFlight: boolean;
}

function defaultLog(message: string): void {
  if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_VOICE === '1') {
    console.info(message);
  }
}

/**
 * In-memory, per-process breaker for Gemini model failures. A 500/503 or a
 * timeout opens the circuit for 120 s. After the window, exactly one request
 * is admitted as a probe; a successful probe closes the circuit, while a
 * failed probe starts a fresh cooldown.
 */
export class GeminiCircuitBreaker {
  private readonly entries = new Map<string, BreakerEntry>();
  private readonly cooldownMs: number;
  private readonly now: () => number;
  private readonly log: (message: string) => void;

  constructor(
    cooldownMs = VOICE_POLICY.circuitBreaker.cooldownMs,
    now: () => number = () => Date.now(),
    log: (message: string) => void = defaultLog,
  ) {
    this.cooldownMs = cooldownMs;
    this.now = now;
    this.log = log;
  }

  /** Returns false while cooling down; admits one half-open probe at a time. */
  tryAcquire(model: string): boolean {
    const entry = this.entries.get(model);
    if (!entry) return true;
    const now = this.now();
    if (now < entry.openUntil) return false;
    if (entry.probeInFlight) return false;
    entry.probeInFlight = true;
    return true;
  }

  recordSuccess(model: string): void {
    this.entries.delete(model);
  }

  /** Frees a half-open slot when no provider call was actually made. */
  releaseProbe(model: string): void {
    const entry = this.entries.get(model);
    if (entry) entry.probeInFlight = false;
  }

  /** Opens or extends a cooldown. Returns true only when it newly opened. */
  recordFailure(model: string, reason: string): boolean {
    const now = this.now();
    const existing = this.entries.get(model);
    const wasOpen = existing !== undefined && now < existing.openUntil;
    const entry = existing ?? { openUntil: 0, probeInFlight: false };
    entry.openUntil = now + this.cooldownMs;
    entry.probeInFlight = false;
    this.entries.set(model, entry);
    if (wasOpen) return false;
    this.log(
      `[voice-intake] breaker open model=${model} reason=${reason} cooldownMs=${this.cooldownMs}`,
    );
    return true;
  }

  snapshot(model: string): VoiceBreakerSnapshot {
    const entry = this.entries.get(model);
    if (!entry) return { model, state: 'closed', retryAfterMs: 0 };
    const remaining = Math.max(0, entry.openUntil - this.now());
    if (remaining > 0) {
      return { model, state: 'open', retryAfterMs: remaining };
    }
    return { model, state: 'half_open', retryAfterMs: 0 };
  }

  reset(): void {
    this.entries.clear();
  }
}

export const geminiCircuitBreaker = new GeminiCircuitBreaker();

export function resetGeminiCircuitBreaker(): void {
  geminiCircuitBreaker.reset();
}