export const VOICE_TOTAL_BUDGET_MS = 35_000;
export const MIN_PROVIDER_ATTEMPT_MS = 500;

/**
 * Wall-clock budget for one request. Provider attempts never receive more than
 * the remaining time, and no new provider starts once the budget is spent.
 */
export class AttemptBudget {
  private readonly deadline: number;

  constructor(totalMs = VOICE_TOTAL_BUDGET_MS, now = Date.now()) {
    this.deadline = now + Math.max(0, totalMs);
  }

  remainingMs(now = Date.now()): number {
    return Math.max(0, this.deadline - now);
  }

  canStart(now = Date.now()): boolean {
    return this.remainingMs(now) >= MIN_PROVIDER_ATTEMPT_MS;
  }

  nextTimeout(attemptMs: number, now = Date.now()): number {
    return Math.max(0, Math.min(attemptMs, this.remainingMs(now)));
  }
}
