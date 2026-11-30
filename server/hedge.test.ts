import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { raceWithPreference } from './hedge';

function after<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

const usable = (value: string): boolean => value === 'primary' || value === 'secondary';

describe('raceWithPreference', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the primary immediately when it arrives first', async () => {
    const primary = after(100, 'primary');
    const secondary = after(800, 'secondary');
    const pending = raceWithPreference(primary, secondary, usable, 500);

    await vi.advanceTimersByTimeAsync(100);
    await expect(pending).resolves.toEqual({ value: 'primary', winner: 'primary' });
    await vi.advanceTimersByTimeAsync(700);
  });

  it('waits up to 500 ms and prefers the primary when both arrive together', async () => {
    const primary = after(300, 'primary');
    const secondary = after(100, 'secondary');
    const pending = raceWithPreference(primary, secondary, usable, 500);

    await vi.advanceTimersByTimeAsync(100);
    await vi.advanceTimersByTimeAsync(200);
    await expect(pending).resolves.toEqual({ value: 'primary', winner: 'primary' });
  });

  it('uses the secondary when the primary misses the 500 ms preference window', async () => {
    const primary = after(800, 'primary');
    const secondary = after(100, 'secondary');
    const pending = raceWithPreference(primary, secondary, usable, 500);

    await vi.advanceTimersByTimeAsync(600);
    await expect(pending).resolves.toEqual({ value: 'secondary', winner: 'secondary' });
    await vi.advanceTimersByTimeAsync(200);
  });

  it('ignores an unusable secondary and waits for a usable primary', async () => {
    const primary = after(300, 'primary');
    const secondary = after(100, 'empty');
    const pending = raceWithPreference(primary, secondary, usable, 500);

    await vi.advanceTimersByTimeAsync(300);
    await expect(pending).resolves.toEqual({ value: 'primary', winner: 'primary' });
  });

  it('falls back to the secondary after the primary also fails', async () => {
    const primary = after(300, 'empty');
    const secondary = after(100, 'secondary');
    const pending = raceWithPreference(primary, secondary, usable, 500);

    await vi.advanceTimersByTimeAsync(100);
    await vi.advanceTimersByTimeAsync(200);
    await expect(pending).resolves.toEqual({ value: 'secondary', winner: 'secondary' });
  });
});