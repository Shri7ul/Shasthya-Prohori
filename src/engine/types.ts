export const SYMPTOM_IDS = [
  'fever',
  'headache',
  'eye_pain',
  'muscle_joint_pain',
  'rash',
  'nausea',
  'persistent_vomiting',
  'severe_abdominal_pain',
  'bleeding',
  'lethargy',
  'diarrhoea',
  'thirst_dry_mouth',
  'sunken_eyes',
  'low_urine',
  'dizziness',
  'skin_wound',
  'skin_redness_spreading',
  'skin_pus',
  'skin_itching',
  'skin_swelling',
  'long_water_exposure',
] as const;

export type SymptomId = (typeof SYMPTOM_IDS)[number];

export const CONDITION_IDS = ['dengue', 'dehydration', 'skin_infection'] as const;

export type ConditionId = (typeof CONDITION_IDS)[number];
export type RiskLevel = 'low' | 'medium' | 'high';

export type ExtractionConfidence = 'low' | 'medium' | 'high';

export interface SymptomExtraction {
  readonly symptoms: SymptomId[];
  readonly unmapped: string[];
  readonly confidence: ExtractionConfidence;
}

export interface FloodContext {
  readonly floodActive: boolean;
  readonly daysSinceFloodPeak: number | null;
  readonly rain7dMm: number;
}

export interface AssessmentInput {
  readonly symptoms: readonly SymptomId[];
  readonly floodContext: FloodContext;
}

export interface ConditionAssessment {
  readonly id: ConditionId;
  readonly level: RiskLevel;
  readonly score: number;
  readonly reasonsBn: string[];
}

export interface Assessment {
  readonly overall: RiskLevel;
  readonly conditions: ConditionAssessment[];
  readonly dangerSigns: string[];
  readonly actionsBn: string[];
  readonly explanationBn: string[];
}
