import type { ExposureBandId } from '../engine/exposure';
import type { DangerSignId } from '../engine/rules.config';
import type { ConditionId, RiskLevel, SymptomId } from '../engine/types';

export type SymptomGroupId = 'dengue' | 'dehydration' | 'skin';

export interface SymptomCopy {
  readonly label: string;
  readonly emoji: string;
  readonly group: SymptomGroupId;
}

export const symptomGroups = [
  { id: 'dengue', label: 'জ্বর ও ডেঙ্গু-সংশ্লিষ্ট', emoji: '🦟' },
  { id: 'dehydration', label: 'পানিশূন্যতা', emoji: '💧' },
  { id: 'skin', label: 'ত্বক ও ক্ষত', emoji: '🩹' },
] as const satisfies readonly { id: SymptomGroupId; label: string; emoji: string }[];

export const symptomCopy = {
  fever: { label: 'জ্বর', emoji: '🌡️', group: 'dengue' },
  headache: { label: 'মাথাব্যথা', emoji: '🤕', group: 'dengue' },
  eye_pain: { label: 'চোখের পেছনে ব্যথা', emoji: '👁️', group: 'dengue' },
  muscle_joint_pain: { label: 'পেশি বা গিঁটে ব্যথা', emoji: '💪', group: 'dengue' },
  rash: { label: 'শরীরে লাল দাগ', emoji: '🔴', group: 'dengue' },
  nausea: { label: 'বমি ভাব', emoji: '🤢', group: 'dengue' },
  persistent_vomiting: { label: 'বারবার বমি', emoji: '🤮', group: 'dengue' },
  severe_abdominal_pain: { label: 'তীব্র পেটব্যথা', emoji: '😖', group: 'dengue' },
  bleeding: { label: 'নাক/দাঁত বা অন্য রক্তপাত', emoji: '🩸', group: 'dengue' },
  lethargy: { label: 'অতিরিক্ত দুর্বলতা', emoji: '😴', group: 'dengue' },
  diarrhoea: { label: 'পাতলা পায়খানা', emoji: '🚽', group: 'dehydration' },
  thirst_dry_mouth: { label: 'তীব্র তেষ্টা / শুকনো মুখ', emoji: '🥤', group: 'dehydration' },
  sunken_eyes: { label: 'চোখ বসে যাওয়া', emoji: '👁️‍🗨️', group: 'dehydration' },
  low_urine: { label: 'প্রস্রাব কমে যাওয়া', emoji: '🚰', group: 'dehydration' },
  dizziness: { label: 'মাথা ঘোরা', emoji: '💫', group: 'dehydration' },
  skin_wound: { label: 'কাটা বা ক্ষত', emoji: '🩹', group: 'skin' },
  skin_redness_spreading: { label: 'লালচে দাগ ছড়াচ্ছে', emoji: '🔺', group: 'skin' },
  skin_pus: { label: 'ক্ষতে পুঁজ', emoji: '🧴', group: 'skin' },
  skin_itching: { label: 'চুলকানি', emoji: '✋', group: 'skin' },
  skin_swelling: { label: 'ফুলে যাওয়া', emoji: '🎈', group: 'skin' },
  long_water_exposure: { label: 'দীর্ঘ সময় পানিতে থাকা', emoji: '🌊', group: 'skin' },
} satisfies Record<SymptomId, SymptomCopy>;

export const riskLevels = {
  low: {
    label: 'কম ঝুঁকি',
    shortLabel: 'কম',
    emoji: '🟢',
    headline: 'এখন আতঙ্কের প্রয়োজন নেই',
    summary: 'লক্ষণ কম দেখা যাচ্ছে। নতুন বা বাড়তি লক্ষণ হলে আবার ঝুঁকি দেখুন।',
  },
  medium: {
    label: 'মাঝারি ঝুঁকি',
    shortLabel: 'মাঝারি',
    emoji: '🟡',
    headline: 'দ্রুত খেয়াল করুন',
    summary: 'কিছু লক্ষণ গুরুত্বপূর্ণ। ২৪ ঘণ্টার মধ্যে স্বাস্থ্যকর্মীর পরামর্শ নিন।',
  },
  high: {
    label: 'বেশি ঝুঁকি',
    shortLabel: 'বেশি',
    emoji: '🔴',
    headline: 'এখনই স্বাস্থ্যকেন্দ্রে যান',
    summary: 'বিপদচিহ্ন থাকতে পারে। দেরি না করে চিকিৎসা নিন।',
  },
} satisfies Record<RiskLevel, { label: string; shortLabel: string; emoji: string; headline: string; summary: string }>;

export const conditionCopy = {
  dengue: { name: 'ডেঙ্গু', emoji: '🦟', short: 'মশাবাহিত জ্বরের ঝুঁকি' },
  dehydration: { name: 'পানিশূন্যতা', emoji: '💧', short: 'শরীরে পানির ঘাটতির ঝুঁকি' },
  skin_infection: { name: 'ত্বকের সংক্রমণ', emoji: '🩹', short: 'ক্ষত ও ত্বকের সংক্রমণের ঝুঁকি' },
} satisfies Record<ConditionId, { name: string; emoji: string; short: string }>;

export const dangerSignCopy = {
  persistent_vomiting: 'বারবার বমি হচ্ছে',
  severe_abdominal_pain: 'তীব্র পেটব্যথা',
  bleeding: 'রক্তপাত',
  lethargy: 'অতিরিক্ত দুর্বলতা বা অচেতন ভাব',
  diarrhoea_with_sunken_eyes: 'পাতলা পায়খানার সঙ্গে চোখ বসে যাওয়া',
  diarrhoea_with_low_urine: 'পাতলা পায়খানার সঙ্গে প্রস্রাব কমে যাওয়া',
} satisfies Record<DangerSignId, string>;

export const districtCopy = {
  sylhet: { name: 'সিলেট', emoji: '🌊' },
  sunamganj: { name: 'সুনামগঞ্জ', emoji: '🛶' },
  dhaka: { name: 'ঢাকা', emoji: '🏙️' },
} as const;

export const bn = {
  appName: 'স্বাস্থ্য প্রহরী',
  appEmoji: '🛡️',
  disclaimerEmoji: '⚠️',
  appTagline: 'বন্যার পরে স্বাস্থ্যঝুঁকি বুঝুন',
  appDescription: 'ডেঙ্গু, পানিশূন্যতা ও ত্বকের সংক্রমণের আগাম ঝুঁকি জানার অফলাইন সহায়ক।',
  offlineBadge: 'অফলাইনেও চলে',
  demoBadge: 'ডেমো',
  demoDataTag: 'ডেমো ডেটা',
  skipToContent: 'মূল অংশে যান',
  disclaimerLabel: 'মনে রাখবেন',
  disclaimer: 'এটি রোগ নির্ণয় নয়, আগাম সতর্কতা মাত্র। জরুরি হলে এখনই হাসপাতালে যান।',
  nav: {
    back: 'পেছনে',
    next: 'পরের ধাপ',
    home: 'হোমে ফিরুন',
    restart: 'আবার শুরু করুন',
    editLocation: 'এলাকা বদলান',
  },
  progress: {
    label: 'ধাপ',
    symptoms: 'লক্ষণ',
    location: 'এলাকা',
    result: 'ফলাফল',
    stepOf: (current: number, total: number): string => `${formatBnNumber(current, 0)}/${formatBnNumber(total, 0)} ধাপ`,
  },
  home: {
    kicker: 'বন্যা-পরবর্তী স্বাস্থ্য সহায়ক',
    title: 'পানি নামলেও ঝুঁকি যায় না',
    subtitle: 'ডেঙ্গু, পানিশূন্যতা আর ত্বকের সংক্রমণের আগাম ঝুঁকি জানুন—ইন্টারনেট ছাড়াই।',
    cta: 'লক্ষণ দেখে ঝুঁকি জানুন',
    stepsTitle: 'যেভাবে কাজ করে',
    stepsBadge: '৩টি ধাপ',
    steps: [
      { emoji: '👆', title: 'লক্ষণ বাছুন', body: 'বড় ছবিতে চাপ দিয়ে যা যা হচ্ছে বেছে নিন।' },
      { emoji: '📍', title: 'এলাকা দিন', body: 'জেলা ও উপজেলা বেছে নিন, অথবা লোকেশন ব্যবহার করুন।' },
      { emoji: '🛡️', title: 'ঝুঁকি জানুন', body: 'সহজ ভাষায় ঝুঁকি, কারণ আর পরের কাজ দেখুন।' },
    ],
    risksTitle: 'যেসব ঝুঁকি দেখি',
    risksBody: 'লক্ষণ ও বন্যার সময় মিলিয়ে তিনটি ঝুঁকির আগাম ইঙ্গিত দেখানো হয়।',
    conditionsTitle: 'তিনটি গুরুত্বপূর্ণ ঝুঁকি',
    footerNote: 'ডেমো সংস্করণ — চিকিৎসকের পরামর্শের বিকল্প নয়।',
    offlineNote: 'সব হিসাব আপনার ফোনেই হয়। কোনো তথ্য ইন্টারনেটে যায় না।',
  },
  symptomsPage: {
    title: 'আপনার লক্ষণ বেছে নিন',
    subtitle: 'যা যা এখন আছে, সব ছবিতে চাপ দিন। একাধিক বেছে নেওয়া যাবে।',
    zeroHint: 'কোনো লক্ষণ না থাকলে পরের ধাপে যেতে পারেন।',
    selected: (count: number): string => `${formatBnNumber(count, 0)}টি লক্ষণ বেছে নেওয়া হয়েছে`,
    voiceEmoji: '🎙️',
    photoEmoji: '📷',
    voiceSoon: 'কণ্ঠে বলুন',
    photoSoon: 'ছবি তুলুন',
    comingSoon: 'শীঘ্রই আসছে',
    next: 'এলাকা নির্বাচনে যান',
    groupA11y: 'লক্ষণ গোষ্ঠী',
    itemA11y: (label: string, selected: boolean): string => `${label}, ${selected ? 'বেছে নেওয়া হয়েছে' : 'বেছে নেওয়া হয়নি'}`,
  },
  locationPage: {
    title: 'আপনার এলাকা বেছে নিন',
    subtitle: 'জেলা ও উপজেলা নির্বাচন করুন, যাতে কাছের স্বাস্থ্যকেন্দ্র দেখানো যায়।',
    districtLabel: 'জেলা',
    districtPlaceholder: 'জেলা বেছে নিন',
    upazilaLabel: 'উপজেলা',
    upazilaPlaceholder: 'উপজেলা বেছে নিন',
    districtHelp: 'এই ডেমোতে সিলেট, সুনামগঞ্জ ও ঢাকা জেলা আছে।',
    useLocation: 'আমার লোকেশন ব্যবহার করুন',
    locating: 'লোকেশন খোঁজা হচ্ছে…',
    locationSuccess: (upazila: string, km: string): string => `${upazila} আপনার সবচেয়ে কাছের ডেমো উপজেলা (প্রায় ${km} কিমি)।`,
    locationError: 'লোকেশন পাওয়া যায়নি। জেলা ও উপজেলা নিজে বেছে নিন।',
    locationDenied: 'লোকেশনের অনুমতি দেওয়া হয়নি। জেলা ও উপজেলা নিজে বেছে নিন।',
    locationUnsupported: 'এই ব্রাউজারে লোকেশন চালু নেই। জেলা ও উপজেলা নিজে বেছে নিন।',
    locationOutOfRange: 'আপনার অবস্থান ডেমো এলাকার বাইরে। জেলা ও উপজেলা নিজে বেছে নিন।',
    locationPrivacy: 'লোকেশন শুধু কাছের ডেমো কেন্দ্র খুঁজতে আপনার ফোনেই ব্যবহার হয়।',
    next: 'ফলাফল দেখুন',
    missingUpazila: 'ফলাফল দেখতে উপজেলা বেছে নিন।',
  },
  result: {
    title: 'আপনার ঝুঁকির ফলাফল',
    overall: 'সামগ্রিক ঝুঁকি',
    contextLine: (scenario: string): string => `এখনকার ডেমো পরিস্থিতি: ${scenario}`,
    dangerTitle: 'জরুরি বিপদচিহ্ন',
    dangerEmoji: '🚨',
    areaLine: (district: string, upazila: string): string => `${district} জেলা · ${upazila} উপজেলা`,
    yourLocation: 'আপনার অবস্থান',
    mapClinicLegend: 'ডেমো স্বাস্থ্যকেন্দ্র',
    mapUserLegend: 'আপনার অবস্থান',
    dangerBody: 'নিচের লক্ষণগুলোর একটি বা বেশি আছে। অপেক্ষা না করে স্বাস্থ্যকেন্দ্রে যান।',
    conditionTitle: 'কোন ঝুঁকি কতটা',
    conditionHint: 'এটি রোগ নির্ণয় নয়; সম্ভাব্য আগাম সতর্কতা।',
    scoreLabel: 'ঝুঁকি স্কোর',
    whyTitle: 'কেন এই ফলাফল',
    whyHint: 'আপনার বেছে নেওয়া লক্ষণ ও বন্যার সময়ের হিসাব নিচে দেওয়া হলো।',
    actionsTitle: 'এখন কী করবেন',
    clinicsTitle: 'কাছের ৩টি স্বাস্থ্যকেন্দ্র',
    clinicsHint: 'যাওয়ার আগে ফোন করে ওষুধের মজুদ নিশ্চিত করুন। সব তথ্য ডেমো।',
    noSymptoms: 'আপনি কোনো লক্ষণ বেছে নেননি।',
    noLocation: 'কাছের স্বাস্থ্যকেন্দ্র দেখতে জেলা ও উপজেলা বেছে নিন।',
    clinicsEmpty: 'এই এলাকার জন্য কোনো ডেমো কেন্দ্র পাওয়া যায়নি।',
    mapTitle: 'ডেমো মানচিত্র',
    mapHint: 'মানচিত্র অনলাইন টাইল ছাড়াই চলে; শুধু ডেমো কেন্দ্রের অবস্থান দেখায়।',
    mapA11y: 'কাছের ডেমো স্বাস্থ্যকেন্দ্রগুলোর মানচিত্র',
    distance: (km: string): string => `${km} কিমি দূরে`,
    updated: (date: string): string => `হালনাগাদ: ${date}`,
    stockTitle: 'ওষুধের মজুদ',
    stock: { in_stock: 'আছে', low: 'কম', out: 'শেষ' },
    medicines: { ors: 'ORS', iv_saline: 'IV স্যালাইন', paracetamol: 'প্যারাসিটামল', antibiotic: 'অ্যান্টিবায়োটিক' },
    clinicTypes: { hospital: 'হাসপাতাল', clinic: 'ক্লিনিক', pharmacy: 'ফার্মেসি' },
    clinicTypeEmoji: { hospital: '🏥', clinic: '🩺', pharmacy: '💊' },
    demoStockNote: 'ডেমো মজুদ — বাস্তব তথ্য নয়।',
  },
  scenario: {
    button: 'ডেমো',
    emoji: '⚙️',
    title: 'পরিস্থিতি বদলান',
    hint: 'বন্যা ও বৃষ্টির অনুমান বদলে ফলাফল দেখুন। এটি ডেমো নিয়ন্ত্রণ।',
    close: 'বন্ধ করুন',
    activeLabel: 'সক্রিয় পরিস্থিতি',
    options: {
      no_flood: { label: 'স্বাভাবিক সময়', detail: 'বন্যা নেই, বৃষ্টি কম' },
      sylhet_2022_week2: { label: 'বন্যার ২য় সপ্তাহ', detail: '১০ দিন আগে বন্যা, ১৪০ মিমি বৃষ্টি' },
      active_flood: { label: 'সক্রিয় বন্যা', detail: 'এখন বন্যা, ১৮০ মিমি বৃষ্টি' },
    },
  },
  notFound: {
    title: 'পাতাটি পাওয়া যায়নি',
    body: 'লিঙ্কটি হয়তো পুরোনো। হোমে ফিরে আবার শুরু করুন।',
    action: 'হোমে যান',
  },
  engine: {
    symptomReason: (symptom: string, points: string): string => `‘${symptom}’ লক্ষণে ${points} পয়েন্ট যোগ হয়েছে।`,
    noMatchingSymptom: (condition: string): string => `‘${condition}’ ঝুঁকির সঙ্গে মেলে এমন কোনো লক্ষণ বেছে নেওয়া হয়নি।`,
    exposureWindow: {
      dengue_days_7_21: 'বন্যার ৭–২১ দিনের সময়কাল',
      dengue_days_22_42: 'বন্যার ২২–৪২ দিনের সময়কাল',
      flood_days_0_7: 'বন্যার প্রথম ০–৭ দিন',
      flood_days_8_21: 'বন্যার ৮–২১ দিনের সময়কাল',
      active_flood: 'বন্যা এখনো সক্রিয়',
      baseline: 'স্বাভাবিক সময়',
    } satisfies Record<ExposureBandId, string>,
    exposureRaised: (condition: string, window: string, multiplier: string): string => `${window} থাকায় ‘${condition}’ ঝুঁকির হিসাব ${multiplier} গুণ ধরা হয়েছে।`,
    rainAdded: (condition: string): string => `গত ৭ দিনে ১০০ মিমি-এর বেশি বৃষ্টি হওয়ায় ‘${condition}’ ঝুঁকিতে অতিরিক্ত ০.১ গুণ যোগ হয়েছে।`,
    dangerOverall: (labels: string): string => `বিপদচিহ্ন (${labels}) থাকায় সামগ্রিক ঝুঁকি বেশি দেখানো হয়েছে।`,
    overallHigh: 'সামগ্রিক ঝুঁকি বেশি। এটি রোগ নির্ণয় নয়, দ্রুত চিকিৎসা নেওয়ার আগাম সতর্কতা।',
    overallMedium: 'সামগ্রিক ঝুঁকি মাঝারি। ২৪ ঘণ্টার মধ্যে স্বাস্থ্যকর্মীর পরামর্শ নিন।',
    overallLow: 'সামগ্রিক ঝুঁকি কম। নতুন বা বাড়তি লক্ষণ হলে আবার দেখুন।',
    topCondition: (condition: string, level: string): string => `সবচেয়ে বেশি ঝুঁকি ‘${condition}’ ক্ষেত্রে দেখা যাচ্ছে (${level})।`,
    topSymptoms: (condition: string, symptoms: string): string => `‘${condition}’ ঝুঁকিতে বেশি ভূমিকা রেখেছে: ${symptoms}।`,
    noSymptoms: 'কোনো লক্ষণ বেছে নেওয়া হয়নি, তাই তিনটি ঝুঁকির স্কোরই কম।',
    noDanger: 'কোনো জরুরি বিপদচিহ্ন পাওয়া যায়নি।',
    actions: {
      emergency: 'এখনই নিকটতম হাসপাতালে যান; গুরুতর হলে ৯৯৯-এ ফোন করুন।',
      today: 'আজই স্বাস্থ্যকেন্দ্রে যান, একা যাবেন না।',
      within24: '২৪ ঘণ্টার মধ্যে নিকটতম স্বাস্থ্যকেন্দ্রে যান।',
      monitor: 'লক্ষণ বাড়লে বা নতুন লক্ষণ দেখা দিলে আবার ঝুঁকি দেখুন।',
      hydrate: 'ORS, নিরাপদ পানি ও খাবার দিয়ে শরীরে পানি ও লবণ ঠিক রাখুন।',
      safeWater: 'সেদ্ধ বা ফিল্টার করা পানি পান করুন; খাবার ঢেকে রাখুন।',
      dengueCare: 'জ্বর থাকলে বিশ্রাম নিন, তরল খান; চিকিৎসকের পরামর্শ ছাড়া ব্যথানাশক এড়িয়ে চলুন।',
      skinCare: 'ক্ষত পরিষ্কার ও শুকনো রাখুন, চুলকাবেন না; লালচে দাগ ছড়ালে দ্রুত যান।',
      mosquito: 'শোবার সময় মশারি ব্যবহার করুন এবং জমা পানি ফেলুন।',
      danger: 'শ্বাসকষ্ট, অচেতন ভাব বা বেশি রক্তপাত হলে অপেক্ষা করবেন না।',
    },
  },
} as const;

export function formatBnNumber(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat('bn-BD', { maximumFractionDigits }).format(value);
}

export function formatBnDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;

  const datePart = new Intl.DateTimeFormat('bn-BD', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);

  const hour = date.getHours();
  const period = hour < 5 ? 'রাত' : hour < 12 ? 'সকাল' : hour < 16 ? 'দুপুর' : hour < 19 ? 'বিকাল' : 'রাত';
  const timePart = new Intl.DateTimeFormat('bn-BD', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .formatToParts(date)
    .filter((part) => part.type !== 'dayPeriod')
    .map((part) => part.value)
    .join('')
    .trim();

  return `${datePart}, ${period} ${timePart}`;
}
