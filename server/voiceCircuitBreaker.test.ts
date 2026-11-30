import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GeminiCircuitBreaker } from './voiceCircuitBreaker';

const MODEL = 'gemini-3.8-flash';

describe('GeminiCircuitBreaker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-01-01T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function makeBreaker(): { breaker: GeminiCircuitBreaker; log: ReturnType<typeof vi.fn> } {
    const log = vi.fn();
    return {
      breaker: new GeminiCircuitBreaker(120_000, () => Date.now(), log),
      log,
    };
  }

  it('opens on a transient failure and logs only once while it stays open', () => {
    const { breaker, log } = makeBreaker();

    expect(breaker.tryAcquire(MODEL)).toBe(true);
    expect(breaker.recordFailure(MODEL, 'http_503')).toBe(true);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toContain('model=gemini-3.8-flash');
    expect(log.mock.calls[0]?.[0]).toContain('reason=http_503');

    expect(breaker.recordFailure(MODEL, 'timeout')).toBe(false);
    expect(log).toHaveBeenCalledTimes(1);
    expect(breaker.tryAcquire(MODEL)).toBe(false);
  });

  it('skips during the 120 s cooldown and admits exactly one probe afterward', () => {
    const { breaker } = makeBreaker();
    breaker.recordFailure(MODEL, 'timeout');

    vi.advanceTimersByTime(119_999);
    expect(breaker.tryAcquire(MODEL)).toBe(false);
    expect(breaker.snapshot(MODEL)).toMatchObject({ state: 'open', retryAfterMs: 1 });

    vi.advanceTimersByTime(1);
    expect(breaker.snapshot(MODEL).state).toBe('half_open');
    expect(breaker.tryAcquire(MODEL)).toBe(true);
    expect(breaker.tryAcquire(MODEL)).toBe(false);
  });

  it('frees a half-open probe that never reached the provider', () => {
    const { breaker } = makeBreaker();
    breaker.recordFailure(MODEL, 'timeout');
    vi.advanceTimersByTime(120_000);

    expect(breaker.tryAcquire(MODEL)).toBe(true);
    expect(breaker.tryAcquire(MODEL)).toBe(false);
    breaker.releaseProbe(MODEL);
    expect(breaker.tryAcquire(MODEL)).toBe(true);
  });

  it('closes after a successful probe and reopens after a failed one', () => {
    const { breaker, log } = makeBreaker();
    breaker.recordFailure(MODEL, 'http_500');
    vi.advanceTimersByTime(120_000);

    expect(breaker.tryAcquire(MODEL)).toBe(true);
    breaker.recordSuccess(MODEL);
    expect(breaker.snapshot(MODEL).state).toBe('closed');
    expect(breaker.tryAcquire(MODEL)).toBe(true);

    breaker.recordFailure(MODEL, 'timeout');
    vi.advanceTimersByTime(120_000);
    expect(breaker.tryAcquire(MODEL)).toBe(true);
    expect(breaker.recordFailure(MODEL, 'http_503')).toBe(true);
    expect(log).toHaveBeenCalledTimes(3);
    expect(breaker.tryAcquire(MODEL)).toBe(false);
  });

  it('reports closed, open, and half-open snapshots accurately', () => {
    const { breaker } = makeBreaker();
    expect(breaker.snapshot(MODEL)).toEqual({ model: MODEL, state: 'closed', retryAfterMs: 0 });

    breaker.recordFailure(MODEL, 'timeout');
    expect(breaker.snapshot(MODEL)).toEqual({
      model: MODEL,
      state: 'open',
      retryAfterMs: 120_000,
    });

    vi.advanceTimersByTime(30_000);
    expect(breaker.snapshot(MODEL).retryAfterMs).toBe(90_000);
    vi.advanceTimersByTime(90_000);
    expect(breaker.snapshot(MODEL)).toEqual({ model: MODEL, state: 'half_open', retryAfterMs: 0 });
  });

  it('reset clears every model', () => {
    const { breaker } = makeBreaker();
    breaker.recordFailure(MODEL, 'timeout');
    breaker.reset();
    expect(breaker.snapshot(MODEL).state).toBe('closed');
    expect(breaker.tryAcquire(MODEL)).toBe(true);
  });
});