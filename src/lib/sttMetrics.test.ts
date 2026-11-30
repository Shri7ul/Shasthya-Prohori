import { describe, expect, it } from 'vitest';
import { characterErrorRate, levenshteinDistance, normalizeForCer } from './sttMetrics';

describe('normalizeForCer', () => {
  it('removes Bangla punctuation, quotes, zero-width characters, and extra spaces', () => {
    expect(normalizeForCer('  জ্বর  ।  "মাথা"—ব্যথা\u200B ')).toBe('জ্বর মাথা ব্যথা');
  });

  it('normalizes Unicode composition', () => {
    // Bengali e + aa sign normalizes to the single o sign code point.
    expect(normalizeForCer('\u09C7\u09BE')).toBe('\u09CB');
  });
});

describe('characterErrorRate', () => {
  it('is zero for identical text after punctuation normalization', () => {
    expect(characterErrorRate('জ্বর।', 'জ্বর')).toBe(0);
  });

  it('computes substitutions, insertions, and deletions over code points', () => {
    expect(levenshteinDistance('abcd', 'abxd')).toBe(1);
    expect(characterErrorRate('abcd', 'abxd')).toBe(0.25);
    expect(characterErrorRate('abcd', 'abcde')).toBe(0.25);
    expect(characterErrorRate('abcd', 'abc')).toBe(0.25);
  });

  it('handles empty inputs', () => {
    expect(characterErrorRate('', '')).toBe(0);
    expect(characterErrorRate('', 'কথা')).toBe(1);
    expect(characterErrorRate('কথা', '')).toBe(1);
  });
});
