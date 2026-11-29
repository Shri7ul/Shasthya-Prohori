import {
  SYMPTOM_IDS,
  type ExtractionConfidence,
  type SymptomExtraction,
  type SymptomId,
} from './types';

export const MAX_UNMAPPED = 3;

const KEYWORDS: Readonly<Record<SymptomId, readonly string[]>> = {
  fever: ['জ্বর', 'জর', 'গা গরম', 'শরীর গরম', 'গা জ্বালা', 'শরীর জ্বালা', 'জ্বরভাব'],
  headache: ['মাথাব্যথা', 'মাথা ব্যথা', 'মাথা ধরছে', 'মাথা টনটন', 'মাথা যন্ত্রণা', 'মাথা ভার'],
  eye_pain: ['চোখের পেছনে ব্যথা', 'চোখ ব্যথা', 'চোখে ব্যথা', 'চোখ জ্বালা', 'চোখে জ্বালা', 'চোখের ব্যথা'],
  muscle_joint_pain: ['গায়ে ব্যথা', 'গায়ে ব্যথা', 'শরীরে ব্যথা', 'শরীর ব্যথা', 'পেশি ব্যথা', 'গিঁটে ব্যথা', 'হাড়ে ব্যথা', 'জয়েন্টে ব্যথা', 'গা ব্যথা'],
  rash: ['র্যাশ', 'র‍্যাশ', 'লাল দাগ', 'শরীরে দাগ', 'চামড়ায় লাল', 'ফুসকুড়ি', 'ফুসকুড়ি'],
  nausea: ['বমি ভাব', 'বমিভাব', 'বমি বমি', 'গা গোলানো', 'বমি পাচ্ছে', 'বমি লাগছে', 'বমি মনে হচ্ছে'],
  persistent_vomiting: ['বারবার বমি', 'বমি হচ্ছে', 'বমি করছি', 'বমি হয়েছে', 'বমি হয়েছে', 'বমি করেছি', 'বমি বন্ধ হচ্ছে না', 'বমি থামছে না'],
  severe_abdominal_pain: ['তীব্র পেটব্যথা', 'তীব্র পেট ব্যথা', 'পেট ফাটার মতো', 'অসহ্য পেট ব্যথা', 'পেটে তীব্র ব্যথা', 'পেট মোচড়', 'পেট মোচড়'],
  bleeding: ['রক্তপাত', 'রক্ত পড়ছে', 'রক্ত পড়ছে', 'নাক দিয়ে রক্ত', 'নাক দিয়ে রক্ত', 'দাঁতের গোড়া দিয়ে রক্ত', 'রক্ত দেখছি', 'রক্ত যাচ্ছে'],
  lethargy: ['অতিরিক্ত দুর্বল', 'খুব দুর্বল', 'দুর্বল লাগছে', 'শরীর দুর্বল', 'অচেতন', 'জ্ঞান হার', 'নেতিয়ে', 'দুর্বল'],
  diarrhoea: ['পাতলা পায়খানা', 'পাতলা পায়খানা', 'ডায়রিয়া', 'ডায়রিয়া', 'পেট খারাপ', 'লিকুইড পায়খানা', 'ঝোলা পায়খানা', 'বারবার পায়খানা', 'পায়খানা পাতলা'],
  thirst_dry_mouth: ['তীব্র তেষ্টা', 'খুব তেষ্টা', 'তেষ্টা পাচ্ছে', 'শুকনো মুখ', 'মুখ শুকিয়ে', 'মুখ শুকিয়ে', 'পানি পিপাসা', 'পিপাসা'],
  sunken_eyes: ['চোখ বসে', 'চোখ ঢুকে', 'চোখ ভেতরে', 'চোখের গর্ত'],
  low_urine: ['প্রস্রাব কম', 'প্রস্রাব কমে', 'প্রস্রাব হচ্ছে না', 'প্রস্রাব নেই', 'ইউরিন কম', 'প্রস্রাব আটকে'],
  dizziness: ['মাথা ঘোরা', 'মাথা ঘুরছে', 'মাথা ঘুরে', 'চক্কর', 'ঘোর লাগছে'],
  skin_wound: ['কাটা', 'কেটে গেছে', 'ক্ষত', 'ঘা', 'ঘায়ে', 'আঘাত', 'ছেঁড়া'],
  skin_redness_spreading: ['লালচে দাগ ছড়াচ্ছে', 'লালচে দাগ ছড়াচ্ছে', 'দাগ ছড়াচ্ছে', 'দাগ ছড়াচ্ছে', 'লাল হয়ে ছড়াচ্ছে', 'সংক্রমণ ছড়াচ্ছে'],
  skin_pus: ['পুঁজ', 'পূঁজ', 'পুঁজ পড়ছে', 'পুঁজ হচ্ছে', 'ঘা থেকে পুঁজ'],
  skin_itching: ['চুলকানি', 'চুলকাচ্ছে', 'চুলকায়', 'চুলকায়', 'ইচিং'],
  skin_swelling: ['ফুলে যাওয়া', 'ফুলে যাওয়া', 'ফোলা', 'ফুলছে', 'শরীর ফুলে', 'পা ফুলে'],
  long_water_exposure: ['দীর্ঘ সময় পানিতে', 'দীর্ঘ সময় পানিতে', 'পানিতে ছিলাম', 'পানিতে ছিল', 'বন্যার পানিতে', 'পানিতে নেমেছি', 'পানিতে কাজ'],
};

const EXACT_KEYWORDS: ReadonlySet<string> = new Set(['জর', 'ঘা', 'কাটা']);

const NEGATION_STRONG = /(?:নেই|নাই|হয়নি|হয়\s*নি|নয়|ছাড়া|বন্ধ)/;
const NEGATION_IMMEDIATE = /^(?:না|নেই|নাই|নয়|হয়নি|হয়\s*নি|ছাড়া)/;
const NEGATION_IN_KEYWORD = /(?:নেই|নাই|নয়|না|হয়নি|হয়\s*নি|ছাড়া|বন্ধ)/;

const SYMPTOM_CUES = [
  'জ্বর',
  'ব্যথা',
  'বমি',
  'পায়খানা',
  'দুর্বল',
  'চুলকানি',
  'ফোলা',
  'ঘা',
  'রক্ত',
  'তেষ্টা',
  'প্রস্রাব',
  'চোখ',
  'মাথা',
  'পেট',
  'গা',
  'শরীর',
  'পুঁজ',
  'পানিশূন্যতা',
  'র্যাশ',
] as const;

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isSymptomId(value: string): value is SymptomId {
  return (SYMPTOM_IDS as readonly string[]).includes(value);
}

/** Normalize common Bangla input noise without changing word meaning. */
export function normalizeBangla(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)))
    // Use decomposed nukta forms as the canonical form so keyboards that emit
    // precomposed ড়/ঢ়/য় still match the same keyword.
    .replace(/\u09DC/g, '\u09A1\u09BC')
    .replace(/\u09DD/g, '\u09A2\u09BC')
    .replace(/\u09DF/g, '\u09AF\u09BC')
    .replace(/[।,;!?…/\\|()\[\]{}"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitClauses(text: string): string[] {
  return text
    .split(/[।,;!?\n]+|\s+(?:কিন্তু|তবে|এবং|আর)\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function isExactWordAt(text: string, index: number, keyword: string): boolean {
  const before = index === 0 ? undefined : text[index - 1];
  const afterIndex = index + keyword.length;
  const after = afterIndex >= text.length ? undefined : text[afterIndex];
  const isBoundary = (char: string | undefined): boolean => char === undefined || /\s/.test(char);
  return isBoundary(before) && isBoundary(after);
}

function keywordPositions(text: string, keyword: string): number[] {
  const positions: number[] = [];
  let from = 0;
  while (from <= text.length - keyword.length) {
    const index = text.indexOf(keyword, from);
    if (index === -1) break;
    if (!EXACT_KEYWORDS.has(keyword) || isExactWordAt(text, index, keyword)) {
      positions.push(index);
    }
    from = index + 1;
  }
  return positions;
}

function isNegated(text: string, end: number, keyword: string): boolean {
  if (NEGATION_IN_KEYWORD.test(keyword)) return false;
  const after = text.slice(end, end + 18);
  if (NEGATION_IMMEDIATE.test(after.trimStart())) return true;
  return NEGATION_STRONG.test(after);
}

function matchesSymptom(text: string, id: SymptomId): boolean {
  return KEYWORDS[id].some((rawKeyword) => {
    const keyword = normalizeBangla(rawKeyword);
    return keywordPositions(text, keyword).some(
      (index) => !isNegated(text, index + keyword.length, keyword),
    );
  });
}

function hasSymptomCue(text: string): boolean {
  return SYMPTOM_CUES.some((cue) => text.includes(cue));
}

/**
 * Offline, deterministic fallback. It is intentionally conservative: only the
 * listed Bangla cues are recognized, and a negated cue is never selected.
 */
export function extractSymptomsLocal(text: string): SymptomExtraction {
  const found = new Set<SymptomId>();
  const unmapped: string[] = [];

  for (const clause of splitClauses(text)) {
    const normalized = normalizeBangla(clause);
    if (!normalized) continue;

    const matched = SYMPTOM_IDS.filter((id) => matchesSymptom(normalized, id));
    for (const id of matched) found.add(id);

    if (
      matched.length === 0 &&
      hasSymptomCue(normalized) &&
      !NEGATION_STRONG.test(normalized) &&
      unmapped.length < MAX_UNMAPPED
    ) {
      const snippet = normalized.slice(0, 80);
      if (snippet) unmapped.push(snippet);
    }
  }

  const confidence: ExtractionConfidence =
    found.size >= 2 ? 'high' : found.size === 1 ? 'medium' : 'low';

  return {
    symptoms: SYMPTOM_IDS.filter((id) => found.has(id)),
    unmapped: [...new Set(unmapped)],
    confidence,
  };
}

/** Runtime validation for the small JSON response returned by the API. */
export function coerceExtraction(value: unknown): SymptomExtraction | null {
  if (!isRecord(value)) return null;
  if (!Array.isArray(value.symptoms) || !Array.isArray(value.unmapped)) return null;

  const seen = new Set<SymptomId>();
  const rawSymptoms: unknown[] = value.symptoms;
  const symptoms = rawSymptoms.filter((id): id is SymptomId => {
    if (typeof id !== 'string' || !isSymptomId(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  });

  const unmappedSeen = new Set<string>();
  const unmapped: string[] = [];
  const rawUnmapped: unknown[] = value.unmapped;
  for (const phrase of rawUnmapped) {
    if (typeof phrase !== 'string') continue;
    const cleaned = phrase.trim();
    if (!cleaned || unmappedSeen.has(cleaned) || unmapped.length >= 8) continue;
    unmappedSeen.add(cleaned);
    unmapped.push(cleaned.slice(0, 80));
  }

  const confidence: ExtractionConfidence =
    value.confidence === 'high' || value.confidence === 'medium' || value.confidence === 'low'
      ? value.confidence
      : 'low';

  return { symptoms, unmapped, confidence };
}
