import {
  SYMPTOM_IDS,
  type ExtractionConfidence,
  type SymptomExtraction,
  type SymptomId,
} from './types';

export const MAX_UNMAPPED = 3;

/**
 * Exact Bangla dictionary. The first block per symptom is the original
 * conservative vocabulary; the following entries are documented ASR
 * confusions (one plausible substitution/omission each). Do not add a word
 * merely because it is related to the symptom: every entry must be a phrase
 * that a speaker could reasonably use for that symptom.
 */
const KEYWORDS: Readonly<Record<SymptomId, readonly string[]>> = {
  fever: [
    'জ্বর', 'জর', 'জ্বোর', 'গা গরম', 'শরীর গরম', 'গা জ্বালা', 'শরীর জ্বালা', 'জ্বরভাব',
    'জরভাব', 'গা গরম লাগছে', 'শরীর গরম লাগছে',
  ],
  headache: [
    'মাথাব্যথা', 'মাথা ব্যথা', 'মাথা বেথা', 'মাথাবেথা', 'মাথা ব্যাথা', 'মাথাব্যাথা',
    'মাথা ধরছে', 'মাথা টনটন', 'মাথা যন্ত্রণা', 'মাথা ভার',
  ],
  eye_pain: [
    'চোখের পেছনে ব্যথা', 'চোখ ব্যথা', 'চোখে ব্যথা', 'চোখ বেথা', 'চোখে বেথা',
    'চোখ ব্যাথা', 'চোখে ব্যাথা', 'চোখ জ্বালা', 'চোখে জ্বালা', 'চোখের ব্যথা',
  ],
  muscle_joint_pain: [
    'গায়ে ব্যথা', 'গায়ে ব্যথা', 'গায়ে বেথা', 'গা ব্যথা', 'গা বেথা', 'শরীরে ব্যথা',
    'শরীর ব্যথা', 'শরীরে বেথা', 'পেশি ব্যথা', 'গিঁটে ব্যথা', 'গিঁটে বেথা',
    'হাড়ে ব্যথা', 'হাড়ে বেথা', 'জয়েন্টে ব্যথা', 'জয়েন্টে বেথা',
  ],
  rash: [
    'র্যাশ', 'র‍্যাশ', 'রাশ', 'র্যাস', 'লাল দাগ', 'শরীরে দাগ', 'চামড়ায় লাল',
    'ফুসকুড়ি', 'ফুসকুড়ি', 'ফুস্কুড়ি', 'ফুস্কুড়ি',
  ],
  nausea: [
    'বমি ভাব', 'বমিভাব', 'বমি বমি', 'গা গোলানো', 'বমি পাচ্ছে', 'বমি লাগছে',
    'বমি মনে হচ্ছে', 'বুমি ভাব', 'বুমিভাব', 'বোমি ভাব', 'বোমিভাব', 'ভমি ভাব',
    'ভমিভাব', 'বমী ভাব', 'বমীভাব', 'বুমি বুমি', 'বোমি বোমি', 'বমি', 'বুমি',
    'বোমি', 'ভমি', 'বমী',
  ],
  persistent_vomiting: [
    'বারবার বমি', 'বমি হচ্ছে', 'বমি করছি', 'বমি হয়েছে', 'বমি হয়েছে', 'বমি করেছি',
    'বমি বন্ধ হচ্ছে না', 'বমি থামছে না', 'বারবার বুমি', 'বুমি হচ্ছে', 'বোমি হচ্ছে',
    'ভমি হচ্ছে', 'বমী হচ্ছে', 'বমি হচ্ছ', 'বমি হচেছ', 'বমি বন্ধ হয়নি',
  ],
  severe_abdominal_pain: [
    'তীব্র পেটব্যথা', 'তীব্র পেট ব্যথা', 'পেট ফাটার মতো', 'অসহ্য পেট ব্যথা',
    'পেটে তীব্র ব্যথা', 'পেট মোচড়', 'পেট মোচড়', 'পেটে ব্যথা', 'পেট ব্যথা',
    'পেটে বেথা', 'পেট বেথা', 'পেটে ব্যাথা', 'পেট ব্যাথা',
  ],
  bleeding: [
    'রক্তপাত', 'রক্ত পড়ছে', 'রক্ত পড়ছে', 'নাক দিয়ে রক্ত', 'নাক দিয়ে রক্ত',
    'দাঁতের গোড়া দিয়ে রক্ত', 'রক্ত দেখছি', 'রক্ত যাচ্ছে', 'নাক দিয়ে রক্ত পড়ছে',
  ],
  lethargy: [
    'অতিরিক্ত দুর্বল', 'খুব দুর্বল', 'দুর্বল লাগছে', 'শরীর দুর্বল', 'অচেতন',
    'জ্ঞান হার', 'নেতিয়ে', 'দুর্বল', 'দুর্বলতা', 'ক্লান্ত', 'শরীর নেতিয়ে',
  ],
  diarrhoea: [
    'পাতলা পায়খানা', 'পাতলা পায়খানা', 'পাতলা পাইখানা', 'ডায়রিয়া', 'ডায়রিয়া',
    'ডাইরিয়া', 'পেট খারাপ', 'লিকুইড পায়খানা', 'ঝোলা পায়খানা', 'বারবার পায়খানা',
    'পায়খানা পাতলা', 'দস্ত',
  ],
  thirst_dry_mouth: [
    'তীব্র তেষ্টা', 'খুব তেষ্টা', 'তেষ্টা পাচ্ছে', 'শুকনো মুখ', 'মুখ শুকিয়ে',
    'মুখ শুকিয়ে', 'পানি পিপাসা', 'পিপাসা', 'তৃষ্ণা', 'তেষ্টা',
  ],
  sunken_eyes: [
    'চোখ বসে', 'চোখ ঢুকে', 'চোখ ভেতরে', 'চোখের গর্ত', 'চোখ বসে গেছে',
    'চোখ ডেবে গেছে', 'চোখ ভেতরে ঢুকে',
  ],
  low_urine: [
    'প্রস্রাব কম', 'প্রস্রাব কমে', 'প্রস্রাব হচ্ছে না', 'প্রস্রাব নেই', 'ইউরিন কম',
    'প্রস্রাব আটকে', 'প্রসাব কম', 'প্রস্রাব কমে গেছে', 'ইউরিন হচ্ছে না',
  ],
  dizziness: [
    'মাথা ঘোরা', 'মাথা ঘুরছে', 'মাথা ঘুরে', 'মাথা ঘুরতেছে', 'চক্কর', 'ঘোর লাগছে',
  ],
  skin_wound: [
    'কাটা', 'কেটে গেছে', 'ক্ষত', 'ঘা', 'ঘায়ে', 'আঘাত', 'ছেঁড়া', 'ছেঁড়া',
    'কাটা ঘা', 'ঘা হয়েছে',
  ],
  skin_redness_spreading: [
    'লালচে দাগ ছড়াচ্ছে', 'লালচে দাগ ছড়াচ্ছে', 'দাগ ছড়াচ্ছে', 'দাগ ছড়াচ্ছে',
    'লাল হয়ে ছড়াচ্ছে', 'সংক্রমণ ছড়াচ্ছে', 'লাল দাগ বাড়ছে', 'দাগ বাড়ছে',
  ],
  skin_pus: [
    'পুঁজ', 'পূঁজ', 'পুজ', 'পুঁজ পড়ছে', 'পুঁজ হচ্ছে', 'ঘা থেকে পুঁজ',
    'পুঁজ বের হচ্ছে',
  ],
  skin_itching: [
    'চুলকানি', 'চুলকাচ্ছে', 'চুলকাইছে', 'চুলকায়', 'চুলকায়', 'ইচিং', 'চুলকানো',
    'গা চুলকাচ্ছে',
  ],
  skin_swelling: [
    'ফুলে যাওয়া', 'ফুলে যাওয়া', 'ফোলা', 'ফুলা', 'ফুলছে', 'শরীর ফুলে', 'পা ফুলে',
    'ফুলে গেছে', 'ফোলাভাব',
  ],
  long_water_exposure: [
    'দীর্ঘ সময় পানিতে', 'দীর্ঘ সময় পানিতে', 'পানিতে ছিলাম', 'পানিতে ছিল',
    'বন্যার পানিতে', 'পানিতে নেমেছি', 'পানিতে কাজ', 'বন্যায় পা ডুবেছে',
  ],
};

/**
 * Romanized Bangla and English spellings. Values are normalized with
 * normalizeLatin before matching: lower-case, punctuation -> spaces, and
 * repeated Latin letters collapsed (for example jorrr -> jor).
 */
const BANGLISH_KEYWORDS: Readonly<Record<SymptomId, readonly string[]>> = {
  fever: ['jor', 'jwor', 'jvar', 'fever', 'ga gorom', 'shorir gorom', 'ga garam'],
  headache: ['matha betha', 'matha byatha', 'matha batha', 'headache', 'matha dhorche', 'matha tonton'],
  eye_pain: ['chokh betha', 'chokhe betha', 'chokher betha', 'chokh byatha', 'eye pain'],
  muscle_joint_pain: ['gaye betha', 'ga betha', 'shorire betha', 'joint pain', 'har betha'],
  rash: ['rash', 'laal dag', 'lal dag', 'fuskuri', 'chamra lal'],
  nausea: [
    'bomi bhab', 'bomi bomi', 'bomi bomi bhab', 'ga golano', 'bomi pachhe',
    'bomi lagche', 'nausea', 'bomi', 'bumi', 'bome',
  ],
  persistent_vomiting: [
    'bomi hochhe', 'bomi hocche', 'bomi korchi', 'bar bar bomi', 'bomi thamche na',
    'bomi bondho hocche na', 'persistent vomiting',
  ],
  severe_abdominal_pain: [
    'pete betha', 'pet betha', 'tibro pet betha', 'pet mochrod', 'pet phatar moto',
    'severe abdominal pain',
  ],
  bleeding: ['rokto porche', 'rokto porse', 'rokto pore', 'nak diye rokto', 'bleeding'],
  lethargy: ['durbol', 'dur bol', 'durbolota', 'klanto', 'lethargy'],
  diarrhoea: [
    'patla paikhana', 'patla pai khana', 'patla paykhana', 'diarrhoea', 'diarrhea',
    'pet kharap', 'dast',
  ],
  thirst_dry_mouth: ['tirsha', 'pipasha', 'testa', 'shukno mukh', 'dry mouth', 'thirst'],
  sunken_eyes: ['chokh bose', 'chokh dhuke', 'sunken eyes'],
  low_urine: ['prosrab kom', 'prosrab nei', 'urine kom', 'low urine'],
  dizziness: ['matha ghora', 'matha ghurche', 'chakkor', 'dizzy', 'ghora lagche'],
  skin_wound: ['gha', 'kata', 'kete geche', 'wound', 'cut'],
  skin_redness_spreading: ['lal dag chhorche', 'lal dag sorche', 'redness spreading', 'infection spreading'],
  skin_pus: ['puj', 'pujh', 'pus', 'gha theke puj'],
  skin_itching: ['chulkani', 'chulkachhe', 'itching', 'iching'],
  skin_swelling: ['fola', 'phola', 'fule geche', 'swelling', 'pa fule'],
  long_water_exposure: ['panite chilam', 'bonnar panite', 'flood water', 'water exposure'],
};

/** Bangla words that are too short/ambiguous to match as part of a longer word. */
const EXACT_KEYWORDS: ReadonlySet<string> = new Set([
  'জর',
  'ঘা',
  'কাটা',
  // High-collision words: পুজোয়/পুঁজি/রাশি must not become pus or rash.
  'পুজ',
  'পুঁজ',
  'পূঁজ',
  'রাশ',
]);

const BARE_NAUSEA_TERMS = [
  'বমি', 'বুমি', 'বোমি', 'ভমি', 'বমী', 'bomi', 'bumi', 'bome',
] as const;

const BARE_NAUSEA_KEYS = new Set(BARE_NAUSEA_TERMS.map((term) => normalizeForMatching(term)));

/**
 * Nausea "context" phrases distinguish "বমি ভাব" (nausea) from "বমি হচ্ছে"
 * (persistent vomiting). A bare "বমি" is a weak nausea cue only when the
 * clause does not describe actual vomiting.
 */
const NAUSEA_CONTEXT_PHRASES: readonly string[] = [
  ...KEYWORDS.nausea,
  ...BANGLISH_KEYWORDS.nausea,
].filter((term) => !BARE_NAUSEA_KEYS.has(normalizeForMatching(term)));

const NEGATION_STRONG =
  /(?:নেই|নাই|হয়নি|হয়\s*নি|নয়|ছাড়া|বন্ধ|(?:^|\s)না(?:\s|$)|\b(?:nei|nai|na|no|not|without|hoyni|hoini)\b)/i;
const NEGATION_IMMEDIATE =
  /^(?:না|নেই|নাই|নয়|হয়নি|হয়\s*নি|ছাড়া|\b(?:nei|nai|na|no|not|without|hoyni|hoini)\b)/i;
const NEGATION_IN_KEYWORD =
  /(?:নেই|নাই|নয়|না|হয়নি|হয়\s*নি|ছাড়া|বন্ধ|\b(?:no|not|without)\b)/i;

const SYMPTOM_CUES = [
  'জ্বর', 'ব্যথা', 'বেথা', 'বমি', 'বুমি', 'পায়খানা', 'পাইখানা', 'দুর্বল',
  'চুলকানি', 'ফোলা', 'তেষ্টা', 'পিপাসা', 'প্রস্রাব',
  'জ্বালাপোড়া', 'র্যাশ',
  'jwor', 'bomi', 'bumi', 'betha', 'byatha', 'paikhana', 'diarrhea',
  'durbol', 'chulkani', 'fola', 'testa', 'prosrab',
] as const;

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

/** Common function words and high-collision short words are never fuzzy-matched. */
const FUZZY_STOPWORDS = new Set([
  'আমার', 'আমি', 'আমরা', 'তুমি', 'সে', 'তারা', 'এই', 'ওই', 'একটা', 'একটি',
  'আর', 'এবং', 'কিন্তু', 'তবে', 'ও', 'বা', 'কি', 'কী', 'কেন', 'কখন', 'কোথায়',
  'খুব', 'অনেক', 'একটু', 'কম', 'বেশি', 'ভালো', 'ভাল', 'মনে', 'লাগছে', 'লাগে',
  'হচ্ছে', 'হয়', 'হয়েছে', 'হয়নি', 'আছে', 'নেই', 'নাই', 'না', 'নয়', 'ছাড়া',
  'বন্ধ', 'গেছে', 'করছি', 'করেছি', 'পাচ্ছে', 'ছিলাম', 'ছিল', 'দিন', 'রাত',
  'আজ', 'কাল', 'সকাল', 'বিকাল', 'সন্ধ্যা', 'থেকে', 'জন্য', 'সাথে', 'দিয়ে',
  'পরে', 'আগে', 'এখন', 'শুধু', 'মতো', 'একদম', 'খুবই', 'বড়', 'ছোট',
  'i', 'am', 'my', 'me', 'we', 'you', 'he', 'she', 'they', 'this', 'that',
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'is', 'are', 'was', 'were',
  'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'for', 'with',
  'to', 'of', 'in', 'on', 'at', 'from', 'by', 'as', 'very', 'little', 'much',
  'feel', 'feeling', 'since', 'days', 'day', 'night', 'today', 'now', 'also',
  'not', 'no', 'without', 'pain', 'ache', 'problem', 'symptom', 'symptoms',
  // High-collision short Bangla/Latin words seen in unrelated conversation.
  'জল', 'বল', 'বলো', 'বলা', 'খা', 'খাও', 'খেয়ে', 'কথা', 'কোথা', 'মাখা', 'ফলা',
  'ফেলা', 'ফুল', 'ফুলে', 'ফুলের', 'পাত', 'পাট', 'চক', 'বাস', 'গ্যাস', 'হাট', 'ঘর', 'ঘরে', 'পানি',
  'ভাত', 'মাছ', 'ডিম', 'দুধ', 'খাবার', 'খিদে', 'ঘুম', 'বৃষ্টি', 'নদী', 'গরু',
  'jol', 'bol', 'bolo', 'bhal', 'bhalo', 'kha', 'khao', 'khe', 'katha',
  'kotha', 'bola', 'makh', 'maka', 'phola', 'fola', 'pata', 'pat', 'chok',
  'bas', 'bash', 'gas', 'hat', 'ghor', 'ghar', 'pani', 'bhat', 'mach', 'dim',
  'dud', 'khabar', 'khide', 'ghum', 'brishti', 'nodir', 'goru', 'school',
  'phone', 'charge', 'bus', 'mor', 'jol', 'kat', 'kata',
  'chini', 'cha', 'chai', 'chal', 'dal', 'torkari', 'mangsho', 'murgi', 'kola',
  'aam', 'narikel', 'rosh', 'mishti', 'doi', 'ruti', 'porota',
]);

/** Single terms that would be too ambiguous to fuzzy-match. */
const FUZZY_EXCLUDED = new Set([
  'জ্বর', 'জ্বোর', 'জোর', 'অচেতন', 'কাটা', 'jor', 'jwor', 'jvar', 'kata',
  'বমি', 'বুমি', 'বোমি', 'ভমি', 'বমী', 'bomi', 'bumi', 'bome', 'iching',
]);

interface MatchToken {
  readonly raw: string;
  readonly key: string;
  readonly bangla: boolean;
  readonly start: number;
  readonly end: number;
}

interface CompiledPhrase {
  readonly raw: string;
  readonly symptom: SymptomId;
  readonly tokens: readonly MatchToken[];
}

interface FuzzyPattern {
  readonly raw: string;
  readonly symptom: SymptomId;
  readonly tokens: readonly MatchToken[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isSymptomId(value: string): value is SymptomId {
  return (SYMPTOM_IDS as readonly string[]).includes(value);
}

function hasBangla(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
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
    .replace(/[।,;!?….:/\\|()\[\]{}"'–—\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalize Latin/romanized Bangla: lower-case, strip accents and punctuation,
 * and collapse repeated letters (jorrr -> jor, ghaa -> gha).
 */
export function normalizeLatin(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pure phonetic skeleton used for tolerant matching. Both dictionary terms and
 * input tokens go through exactly this function:
 *   - ী -> ি and ূ -> ু
 *   - ণ -> ন; শ/ষ -> স
 *   - য় -> য; ড় -> র; ঢ় -> ঢ
 *   - ও and the ো vowel sign -> অ (lenient vowel variant)
 *   - remove hasanta, nukta, chandrabindu, zero-width characters
 *   - collapse doubled Bangla consonants
 */
export function phoneticSkeleton(text: string): string {
  return normalizeBangla(text)
    .replace(/\u09DC/g, 'র')
    .replace(/\u09DD/g, 'ঢ')
    .replace(/\u09DF/g, 'য')
    .replace(/\u09A1\u09BC/g, 'র')
    .replace(/\u09A2\u09BC/g, 'ঢ')
    .replace(/\u09AF\u09BC/g, 'য')
    .replace(/\u09C0/g, 'ি')
    .replace(/\u09C2/g, 'ু')
    .replace(/[\u09B6\u09B7]/g, 'স')
    .replace(/\u09A3/g, 'ন')
    .replace(/\u0993/g, 'অ')
    .replace(/\u09CB/g, 'অ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u09CD\u09BC\u0981\u0982\u0983]/g, '')
    .replace(/([\u0995-\u09B9])\1+/g, '$1');
}

/** Lower-case Latin tokens and keep Bangla tokens in their normalized form. */
export function normalizeForMatching(text: string): string {
  return normalizeBangla(text)
    .split(/\s+/)
    .map((token) => (hasBangla(token) ? token : normalizeLatin(token)))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitClauses(text: string): string[] {
  return text
    .split(/[।,;!?\n]+|\s+(?:কিন্তু|তবে|এবং|আর|ar|and|but)\s+/i)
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
  const requireBoundary = EXACT_KEYWORDS.has(keyword) || /[a-z]/i.test(keyword);
  let from = 0;
  while (from <= text.length - keyword.length) {
    const index = text.indexOf(keyword, from);
    if (index === -1) break;
    if (!requireBoundary || isExactWordAt(text, index, keyword)) {
      positions.push(index);
    }
    from = index + 1;
  }
  return positions;
}

function isNegated(text: string, end: number, keyword: string): boolean {
  if (NEGATION_IN_KEYWORD.test(keyword)) return false;
  const after = text.slice(end, end + 24);
  if (NEGATION_IMMEDIATE.test(after.trimStart())) return true;
  return NEGATION_STRONG.test(after);
}

function exactPhrases(id: SymptomId): readonly string[] {
  return [...KEYWORDS[id], ...BANGLISH_KEYWORDS[id]];
}

function matchesSymptom(text: string, id: SymptomId): boolean {
  return exactPhrases(id).some((rawKeyword) => {
    const keyword = normalizeForMatching(rawKeyword);
    return keywordPositions(text, keyword).some(
      (index) => !isNegated(text, index + keyword.length, keyword),
    );
  });
}

function matchesNauseaContext(text: string): boolean {
  return NAUSEA_CONTEXT_PHRASES.some((rawKeyword) => {
    const keyword = normalizeForMatching(rawKeyword);
    return keywordPositions(text, keyword).some(
      (index) => !isNegated(text, index + keyword.length, keyword),
    );
  });
}

function tokenize(text: string): MatchToken[] {
  const tokens: MatchToken[] = [];
  const matcher = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = matcher.exec(text)) !== null) {
    const raw = match[0];
    const bangla = hasBangla(raw);
    const key = bangla ? phoneticSkeleton(raw) : normalizeLatin(raw);
    if (!key) continue;
    tokens.push({
      raw,
      key,
      bangla,
      start: match.index,
      end: match.index + raw.length,
    });
  }
  return tokens;
}

function compilePhrase(raw: string, symptom: SymptomId): CompiledPhrase | null {
  const normalized = normalizeForMatching(raw);
  const rawTokens = normalized.split(' ').filter(Boolean);
  if (rawTokens.length === 0) return null;
  const bangla = hasBangla(rawTokens[0] ?? '');
  if (rawTokens.some((token) => hasBangla(token) !== bangla)) return null;
  return {
    raw: normalized,
    symptom,
    tokens: rawTokens.map((token) => ({
      raw: token,
      key: bangla ? phoneticSkeleton(token) : normalizeLatin(token),
      bangla,
      start: 0,
      end: 0,
    })),
  };
}

function compileFuzzyPatterns(): FuzzyPattern[] {
  const patterns: FuzzyPattern[] = [];
  const seen = new Set<string>();
  for (const id of SYMPTOM_IDS) {
    for (const raw of exactPhrases(id)) {
      const normalized = normalizeForMatching(raw);
      if (!normalized || FUZZY_EXCLUDED.has(normalized)) continue;
      const compiled = compilePhrase(raw, id);
      if (!compiled) continue;
      if (!compiled.tokens.some((token) => canFuzzyToken(token))) continue;
      const key = id + '\u0000' + compiled.tokens.map((token) => token.key).join(' ');
      if (seen.has(key)) continue;
      seen.add(key);
      patterns.push({ raw: compiled.raw, symptom: id, tokens: compiled.tokens });
    }
  }
  return patterns;
}

function isStopword(token: MatchToken): boolean {
  return FUZZY_STOPWORDS.has(token.raw) || FUZZY_STOPWORDS.has(token.key);
}

function canFuzzyToken(token: MatchToken): boolean {
  return token.key.length >= 3 && !isStopword(token);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const substitution = previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, substitution);
    }
    previous = current;
  }
  return previous[b.length]!;
}

function distanceLimit(length: number): number {
  if (length >= 6) return 2;
  if (length >= 3) return 1;
  return 0;
}

function matchFuzzyAt(tokens: readonly MatchToken[], start: number, pattern: FuzzyPattern): number | null {
  if (start + pattern.tokens.length > tokens.length) return null;
  let total = 0;
  let exact = 0;
  for (let offset = 0; offset < pattern.tokens.length; offset += 1) {
    const input = tokens[start + offset]!;
    const expected = pattern.tokens[offset]!;
    if (input.bangla !== expected.bangla) return null;
    if (input.key === expected.key) {
      exact += 1;
      continue;
    }
    if (!canFuzzyToken(input) || !canFuzzyToken(expected)) return null;
    // A single short word is too easy to confuse with ordinary conversation
    // (ঘাটে/ঘায়ে, চায়ে/ঘায়ে). Short symptom words therefore rely on the
    // exact/ASR dictionary; ambiguous unique-best fuzzy starts at five letters.
    if (pattern.tokens.length === 1 && expected.key.length < 5) return null;
    const limit = distanceLimit(expected.key.length);
    if (limit === 0) return null;
    const distance = levenshtein(input.key, expected.key);
    if (distance === 0 || distance > limit) return null;
    total += distance;
  }
  if (total === 0) return null;
  if (pattern.tokens.length > 1 && exact === 0) return null;
  const maxTotal = pattern.tokens.length === 1
    ? distanceLimit(pattern.tokens[0]!.key.length)
    : Math.min(3, pattern.tokens.reduce((sum, token) => sum + distanceLimit(token.key.length), 0));
  if (total > maxTotal) return null;
  return total;
}

const FUZZY_PATTERNS = compileFuzzyPatterns();

function fuzzySymptomMatches(text: string): Set<SymptomId> {
  const tokens = tokenize(text);
  const found = new Set<SymptomId>();
  for (let start = 0; start < tokens.length; start += 1) {
    let bestDistance = Number.POSITIVE_INFINITY;
    const bestSymptoms = new Set<SymptomId>();
    for (const pattern of FUZZY_PATTERNS) {
      const distance = matchFuzzyAt(tokens, start, pattern);
      if (distance === null) continue;
      const end = tokens[start + pattern.tokens.length - 1]!.end;
      if (isNegated(text, end, pattern.raw)) continue;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestSymptoms.clear();
        bestSymptoms.add(pattern.symptom);
      } else if (distance === bestDistance) {
        bestSymptoms.add(pattern.symptom);
      }
    }
    if (bestSymptoms.size === 1) {
      for (const symptom of bestSymptoms) found.add(symptom);
    }
  }
  return found;
}

function bareNauseaMatches(text: string): boolean {
  if (
    BARE_NAUSEA_TERMS.some((term) => {
      const normalized = normalizeForMatching(term);
      return keywordPositions(text, normalized).some(
        (index) => !isNegated(text, index + normalized.length, normalized),
      );
    })
  ) {
    return true;
  }

  // Accept a one-character ASR slip such as বামি -> বমি, but only for a whole
  // token and only when the token is not a stopword.
  const tokens = tokenize(text);
  for (const input of tokens) {
    if (!canFuzzyToken(input)) continue;
    for (const term of BARE_NAUSEA_TERMS) {
      const expected = normalizeForMatching(term);
      if (input.bangla !== hasBangla(expected)) continue;
      if (input.key.length < 3 || expected.length < 3) continue;
      if (levenshtein(input.key, expected) <= distanceLimit(expected.length)) {
        if (!isNegated(text, input.end, expected)) return true;
      }
    }
  }
  return false;
}

function hasSymptomCue(text: string): boolean {
  return SYMPTOM_CUES.some((cue) => text.includes(normalizeForMatching(cue)));
}

/**
 * Offline, deterministic fallback. It is intentionally conservative: exact
 * dictionary phrases plus a small, unique-best fuzzy pass. A negated cue is
 * never selected.
 */
export function extractSymptomsLocal(text: string): SymptomExtraction {
  const found = new Set<SymptomId>();
  const unmapped: string[] = [];

  for (const clause of splitClauses(text)) {
    const normalized = normalizeForMatching(clause);
    if (!normalized) continue;

    const matched = new Set<SymptomId>();
    for (const id of SYMPTOM_IDS) {
      if (matchesSymptom(normalized, id)) matched.add(id);
    }

    const fuzzy = fuzzySymptomMatches(normalized);
    for (const id of fuzzy) matched.add(id);

    const nauseaContext = matchesNauseaContext(normalized) || fuzzy.has('nausea');
    const bareNausea = bareNauseaMatches(normalized);
    if (matched.has('nausea') && !nauseaContext && !bareNausea) {
      matched.delete('nausea');
    }
    if (
      matched.has('nausea') &&
      matched.has('persistent_vomiting') &&
      !nauseaContext
    ) {
      // "বমি হচ্ছে" describes vomiting, not nausea. Keep nausea only when the
      // clause also contains a nausea-specific phrase such as "বমি ভাব".
      matched.delete('nausea');
    }

    for (const id of matched) found.add(id);

    if (
      matched.size === 0 &&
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
