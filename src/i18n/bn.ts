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
    offlineNote: 'ঝুঁকির সব হিসাব আপনার ফোনেই হয়। ভয়েস ব্যবহার করলে কণ্ঠ শুধু লেখায় বদলাতে পাঠানো হয়, অডিও রাখা হয় না।',
  },
  symptomsPage: {
    title: 'আপনার লক্ষণ বেছে নিন',
    subtitle: 'যা যা এখন আছে, সব ছবিতে চাপ দিন। একাধিক বেছে নেওয়া যাবে।',
    zeroHint: 'কোনো লক্ষণ না থাকলে পরের ধাপে যেতে পারেন।',
    selected: (count: number): string => `${formatBnNumber(count, 0)}টি লক্ষণ বেছে নেওয়া হয়েছে`,
    photoEmoji: '📷',
    photoSoon: 'ছবি তুলুন',
    comingSoon: 'শীঘ্রই আসছে',
    next: 'এলাকা নির্বাচনে যান',
    groupA11y: 'লক্ষণ গোষ্ঠী',
    itemA11y: (label: string, selected: boolean): string => `${label}, ${selected ? 'বেছে নেওয়া হয়েছে' : 'বেছে নেওয়া হয়নি'}`,
  },
  voice: {
    emoji: '🎙️',
    title: 'কণ্ঠে বলুন',
    subtitle: 'বাংলায় বলুন, আমরা শুধু লক্ষণ বুঝে নেব।',
    online: 'অনলাইন',
    offline: 'অফলাইন',
    record: 'রেকর্ড শুরু করুন',
    requesting: 'মাইকের অনুমতি চাওয়া হচ্ছে…',
    listening: 'শুনছি…',
    recording: 'রেকর্ডিং চলছে…',
    findingSymptoms: 'লক্ষণ খুঁজছি…',
    stop: 'থামান',
    cancel: 'বাতিল',
    cancelProcessing: 'প্রক্রিয়া বাতিল করুন',
    preparing: 'অডিও পাঠানোর জন্য প্রস্তুত করা হচ্ছে…',
    uploading: 'কণ্ঠ লেখায় বদলে লক্ষণ খোঁজা হচ্ছে…',
    maxHint: 'সর্বোচ্চ ৩০ সেকেন্ড। আমরা অডিও সংরক্ষণ করি না।',
    minHint: 'কমপক্ষে ৩ সেকেন্ড বলুন; সর্বোচ্চ ৩০ সেকেন্ড। আমরা অডিও সংরক্ষণ করি না।',
    tooShort: 'খুব ছোট রেকর্ডিং, ৩ সেকেন্ডের বেশি বলুন।',
    offlineHint: 'ইন্টারনেট নেই, তাই ভয়েস কাজ করবে না। নিচে লিখে বলুন বা তালিকা থেকে বেছে নিন।',
    unsupported: 'এই ব্রাউজারে ভয়েস রেকর্ডিং নেই। নিচে লিখে বলুন।',
    permissionDenied: 'মাইকের অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংসে অনুমতি দিন, অথবা নিচে লিখে বলুন।',
    noMic: 'মাইক পাওয়া যায়নি। নিচে লিখে বলুন।',
    micBusy: 'মাইক এখন অন্য অ্যাপে ব্যবহৃত হচ্ছে। পরে চেষ্টা করুন বা লিখে বলুন।',
    insecure: 'ভয়েস ব্যবহার করতে HTTPS বা localhost দরকার। নিচে লিখে বলুন।',
    recError: 'রেকর্ডিংয়ে সমস্যা হয়েছে। আবার চেষ্টা করুন বা লিখে বলুন।',
    empty: 'কোনো শব্দ রেকর্ড হয়নি। আবার চেষ্টা করুন বা লিখে বলুন।',
    noSignal: 'মাইক থেকে কোনো শব্দ পাওয়া যায়নি। মাইক, অনুমতি ও ইনপুট ডিভাইস দেখে আবার বলুন, অথবা নিচে লিখে বলুন।',
    level: 'মাইক লেভেল',
    levelA11y: 'মাইক থেকে আসা শব্দের মাত্রা',
    cancelled: 'রেকর্ডিং বাতিল হয়েছে।',
    processingCancelled: 'অনুরোধ বাতিল হয়েছে। লেখা ও লক্ষণ অপরিবর্তিত আছে।',
    partialTranscript: 'কণ্ঠের অংশ লেখা পাওয়া গেছে। লেখাটি দেখে আবার “লক্ষণ খুঁজুন” চাপুন।',
    clientTimeout: 'সেবা ৪০ সেকেন্ডের মধ্যে উত্তর দেয়নি। আবার চেষ্টা করুন বা লিখে বলুন।',
    limitReached: '৩০ সেকেন্ড পূর্ণ হয়েছে। লেখা তৈরি হচ্ছে…',
    tooLarge: 'অডিও অনেক বড় হয়ে গেছে। ছোট করে আবার বলুন।',
    rateLimited: 'এখন অনেক বেশি অনুরোধ হয়েছে। একটু পরে চেষ্টা করুন বা লিখে বলুন।',
    upstream: 'ভয়েস বোঝা যায়নি। নিচে লিখে বলুন।',
    providerError: 'ভয়েস সেবার সঙ্গে সংযোগ করা যায়নি। আবার চেষ্টা করুন বা লিখে বলুন।',
    emptyTranscript: 'কিছু শোনা যায়নি, মাইকের কাছে একটু বেশি সময় ধরে বলুন।',
    outputInvalid: 'ভয়েস সেবার উত্তর অসম্পূর্ণ বা ভুল এসেছে। আবার চেষ্টা করুন বা লিখে বলুন।',
    blocked: 'নিরাপত্তার কারণে ভয়েস সেবা এই রেকর্ডিংটি প্রক্রিয়া করেনি। আবার বলুন বা লিখে বলুন।',
    notConfigured: 'ভয়েস সেবা এখনো চালু হয়নি। নিচে লিখে বলুন।',
    intakeDone: 'কথা লেখা হয়েছে। নিচের লক্ষণ দেখে যোগ করুন।',
    consentTitle: 'ভয়েস ব্যবহারের আগে',
    consentBody: 'রেকর্ড করা কণ্ঠ লেখায় বদলাতে Google Gemini অথবা Groq-এ পাঠানো হবে। আমরা অডিও বা প্রতিলিপি সংরক্ষণ করি না। ফ্রি-টিয়ার সেবা ইনপুট পণ্য উন্নয়নে ব্যবহার করতে পারে; তাই ব্যক্তিগত তথ্য বলবেন না।',
    consentAccept: 'সম্মতি দিয়ে চালিয়ে যান',
    consentCancel: 'এখন নয়',
    typeLabel: 'অথবা লিখে বলুন',
    typePlaceholder: 'যেমন: তিন দিন ধরে জ্বর আর মাথাব্যথা, বমি বমি ভাব।',
    typeHint: 'ইন্টারনেট ছাড়াও লেখা থেকে লক্ষণ খোঁজা যায়। সর্বোচ্চ ১০০০ অক্ষর।',
    extract: 'লক্ষণ খুঁজুন',
    extracting: 'লক্ষণ খোঁজা হচ্ছে…',
    localFallback: 'এবার ফোনেই লেখা থেকে লক্ষণ খোঁজা হয়েছে।',
    offlineLocal: 'ইন্টারনেট নেই, ফোনেই লক্ষণ খোঁজা হচ্ছে।',
    found: (count: string): string => `${count}টি লক্ষণ পাওয়া গেছে। দেখে নিয়ে যোগ করুন।`,
    none: 'কোনো স্পষ্ট লক্ষণ পাওয়া যায়নি। অন্যভাবে লিখুন বা নিচের তালিকা থেকে বেছে নিন।',
    allAlready: 'এই লক্ষণগুলো আগে থেকেই বেছে নেওয়া আছে।',
    alreadySelected: (labels: string): string => `আগে থেকেই বেছে নেওয়া: ${labels}`,
    unmapped: (text: string): string => `বুঝতে পারিনি: ${text}`,
    confidenceLabel: 'স্পষ্টতা',
    confidence: { low: 'কম', medium: 'মাঝারি', high: 'বেশি' },
    remove: (label: string): string => `${label} সরান`,
    suggestionsTitle: 'আপনি কি এগুলোও বোঝাতে চেয়েছেন?',
    suggestionsHint: 'এগুলো এখনো নির্বাচিত নয়। যোগ করতে ট্যাপ করুন।',
    suggestionAdd: (label: string): string => `${label} যোগ করুন`,
    addFromList: 'তালিকা থেকে যোগ করুন',
    add: 'যোগ করুন',
    confirm: 'নির্বাচিত লক্ষণে যোগ করুন',
    merged: (count: string): string => `${count}টি লক্ষণ যোগ হয়েছে। এখন তালিকা থেকে আরও যোগ বা বাদ করতে পারেন।`,
    invalidText: 'আগে কিছু লিখুন বা বলুন।',
    textTooLong: 'লেখা ১০০০ অক্ষরের বেশি। ছোট করুন।',
    errorGeneric: 'লক্ষণ বোঝা যায়নি। আবার চেষ্টা করুন বা নিচের তালিকা থেকে বেছে নিন।',
    timer: (elapsed: string, total: string): string => `${elapsed} / ${total} সেকেন্ড`,
    statusLabel: 'ভয়েস অবস্থা',
    textA11y: 'লক্ষণের কথা লিখুন',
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
    contextLine: (source: string): string => `তথ্যসূত্র: ${source}`,
    weatherExplanation: (days: string, status: string): string => `Open-Meteo-র নদীর তথ্য অনুযায়ী বন্যার সর্বোচ্চ প্রবাহ ${days} দিন আগে ছিল; এখন অবস্থা: ${status}।`,
    weatherRising: (status: string): string => `Open-Meteo-র নদীর তথ্য অনুযায়ী এখন অবস্থা: ${status}।`,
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
  weather: {
    title: 'আবহাওয়া ও বন্যার তথ্য',
    source: {
      live: 'লাইভ আবহাওয়া',
      historical: (date: string): string => `ঐতিহাসিক: ${date}`,
      historicalShort: 'ঐতিহাসিক তথ্য',
      cached: (age: string): string => `পুরনো তথ্য: ${age} আগের`,
      demo: (scenario: string): string => `ডেমো মোড: ${scenario}`,
      fallback: 'ডেমো (লাইভ তথ্য নেই)',
      loading: 'লাইভ তথ্য আনা হচ্ছে…',
    },
    rain7d: 'গত ৭ দিনের বৃষ্টি',
    river: 'নদীর অবস্থা',
    riverStatus: {
      normal: 'স্বাভাবিক',
      rising: 'বাড়ছে',
      flooding: 'বন্যা চলছে',
      receding: (days: string): string => `বন্যা কমেছে — ${days} দিন আগে`,
      unknown: 'তথ্য নেই',
    },
    basis: {
      'river+rain': 'নদী ও বৃষ্টির তথ্য',
      'rain-only': 'শুধু বৃষ্টির তথ্য',
      unavailable: 'তথ্য পাওয়া যায়নি',
    },
    fetchedAt: (date: string): string => `হালনাগাদ: ${date}`,
    retrievedAt: (date: string): string => `সংগ্রহ: ${date}`,
    loading: 'আবহাওয়ার তথ্য আসছে…',
    unavailable: 'এই এলাকার লাইভ তথ্য পাওয়া যায়নি। ডেমো পরিস্থিতি দেখানো হচ্ছে।',
    rainOnlyNote: 'নদীর পানি তথ্য পাওয়া যায়নি; শুধু বৃষ্টির তথ্য ব্যবহার হয়েছে।',
    noRainNote: 'বৃষ্টির তথ্য পাওয়া যায়নি; শুধু নদীর তথ্য ব্যবহার হয়েছে।',
    noData: 'এই সময়ের জন্য আবহাওয়ার তথ্য পাওয়া যায়নি।',
    noClearPeak: (peak: string, date: string, baseline: string): string => `৩০ দিনের মধ্যমা ${baseline}, সর্বোচ্চ ${peak} ঘনমিটার/সেকেন্ড (${date}); ২ গুণ শিখরের শর্ত পূরণ হয়নি। কাছের অন্য উপজেলা বা অন্য তারিখ চেষ্টা করুন।`,
    demoNote: 'এটি ডেমো মান; বাস্তব আবহাওয়া নয়।',
    assumptionNote: 'বন্যার থ্রেশহোল্ডগুলো এখনো যাচাই করা হয়নি; এটি শুধু সতর্কতার ইঙ্গিত।',
    attribution: 'Weather data by Open-Meteo.com',
  },
  scenario: {
    button: 'ডেমো মোড',
    emoji: '⚙️',
    title: 'পরিস্থিতি ও তারিখ',
    hint: 'ডিফল্ট লাইভ Open-Meteo তথ্য। বন্যা/বৃষ্টির অনুমান বদলাতে চাইলে ডেমো মোড বেছে নিন।',
    liveTitle: 'লাইভ ও ঐতিহাসিক তথ্য',
    live: 'লাইভ আবহাওয়া (স্বয়ংক্রিয়)',
    liveDetail: 'নির্বাচিত উপজেলার সাম্প্রতিক ৩০ দিনের নদী ও ১৪ দিনের বৃষ্টি।',
    historical: 'ঐতিহাসিক তারিখ',
    historicalDetail: 'নির্বাচিত দিনের আগের ৩০ দিনের নদী ও ১৪ দিনের বৃষ্টি।',
    dateLabel: 'তারিখ বেছে নিন',
    presetTitle: 'সংরক্ষিত ঐতিহাসিক দৃশ্য',
    presets: {
      sylhet2022: {
        label: 'সিলেট, জুন ২০২২ বন্যার ১০ দিন পর',
        detail: 'সিলেট সদর · ৩০ জুন ২০২২ · সর্বোচ্চ ২৪.৯৪ ঘনমিটার/সেকেন্ড (২০ জুন)',
      },
      sunamganj2022: {
        label: 'সুনামগঞ্জ, জুন ২০২২ বন্যার ১০ দিন পর',
        detail: 'সুনামগঞ্জ সদর · ২৯ জুন ২০২২ · সর্বোচ্চ ১,৭৩৬.৮ ঘনমিটার/সেকেন্ড (১৯ জুন)',
      },
    },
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

export function formatBnDate(isoDate: string): string {
  const date = new Date(isoDate + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('bn-BD', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatBnCacheAge(hours: number): string {
  if (!Number.isFinite(hours) || hours < 1) return 'কয়েক মিনিট';
  if (hours < 24) return formatBnNumber(Math.max(1, Math.round(hours)), 0) + ' ঘণ্টা';
  return formatBnNumber(Math.floor(hours / 24), 0) + ' দিন';
}
