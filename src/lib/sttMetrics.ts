export function normalizeForCer(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\p{P}/gu, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function codePoints(text: string): string[] {
  return Array.from(text);
}

export function levenshteinDistance(reference: string, hypothesis: string): number {
  const left = codePoints(reference);
  const right = codePoints(hypothesis);
  if (left.length === 0) return right.length;
  if (right.length === 0) return left.length;

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      const substitution = (previous[column - 1] ?? 0) + (left[row - 1] === right[column - 1] ? 0 : 1);
      const insertion = (current[column - 1] ?? 0) + 1;
      const deletion = (previous[column] ?? 0) + 1;
      current[column] = Math.min(substitution, insertion, deletion);
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}

export function characterErrorRate(reference: string, hypothesis: string): number {
  const normalizedReference = normalizeForCer(reference);
  const normalizedHypothesis = normalizeForCer(hypothesis);
  const referenceLength = codePoints(normalizedReference).length;
  if (referenceLength === 0) return normalizedHypothesis.length === 0 ? 0 : 1;
  return levenshteinDistance(normalizedReference, normalizedHypothesis) / referenceLength;
}
