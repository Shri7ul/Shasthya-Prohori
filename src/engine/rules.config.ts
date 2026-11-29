import type { ConditionId, SymptomId } from './types';

export const RULES_SOURCE = 'TODO: validate against WHO/DGHS guidance' as const;

export interface WeightRule {
  readonly weight: number;
  readonly assumption: true;
  readonly source: typeof RULES_SOURCE;
}

export interface AssumptionNumber {
  readonly value: number;
  readonly assumption: true;
  readonly source: typeof RULES_SOURCE;
}

const mark = (weight: number): WeightRule => ({
  weight,
  assumption: true,
  source: RULES_SOURCE,
});

const numberRule = (value: number): AssumptionNumber => ({
  value,
  assumption: true,
  source: RULES_SOURCE,
});

/** All weights are demo assumptions and must be clinically reviewed before use. */
export const SYMPTOM_WEIGHTS = {
  dengue: {
    fever: mark(3),
    headache: mark(1),
    eye_pain: mark(1),
    muscle_joint_pain: mark(1),
    rash: mark(1),
    nausea: mark(1),
    persistent_vomiting: mark(4),
    severe_abdominal_pain: mark(4),
    bleeding: mark(5),
    lethargy: mark(4),
  },
  dehydration: {
    diarrhoea: mark(3),
    nausea: mark(1),
    persistent_vomiting: mark(2),
    thirst_dry_mouth: mark(2),
    sunken_eyes: mark(3),
    low_urine: mark(3),
    lethargy: mark(4),
    dizziness: mark(1),
  },
  skin_infection: {
    skin_wound: mark(2),
    skin_redness_spreading: mark(3),
    skin_pus: mark(3),
    skin_itching: mark(1),
    skin_swelling: mark(2),
    fever: mark(1),
    long_water_exposure: mark(2),
  },
} as const satisfies Record<ConditionId, Partial<Record<SymptomId, WeightRule>>>;

export const RISK_THRESHOLDS = {
  mediumMin: numberRule(4),
  highMin: numberRule(9),
} as const satisfies Record<string, AssumptionNumber>;

export interface ExposureBandRule {
  readonly minDays: number;
  readonly maxDays: number;
  readonly multiplier: AssumptionNumber;
}

const band = (minDays: number, maxDays: number, multiplier: number): ExposureBandRule => ({
  minDays,
  maxDays,
  multiplier: numberRule(multiplier),
});

export interface ExposureRuleSet {
  readonly floodActiveMultiplier: AssumptionNumber | null;
  readonly bands: readonly ExposureBandRule[];
  readonly baselineMultiplier: AssumptionNumber;
}

export const EXPOSURE_RULES: Record<ConditionId, ExposureRuleSet> = {
  dengue: {
    floodActiveMultiplier: null,
    bands: [band(7, 21, 1.3), band(22, 42, 1.2)],
    baselineMultiplier: numberRule(1.0),
  },
  dehydration: {
    floodActiveMultiplier: numberRule(1.3),
    bands: [band(0, 7, 1.3), band(8, 21, 1.15)],
    baselineMultiplier: numberRule(1.0),
  },
  skin_infection: {
    floodActiveMultiplier: numberRule(1.3),
    bands: [band(0, 7, 1.3), band(8, 21, 1.15)],
    baselineMultiplier: numberRule(1.0),
  },
};

export const RAIN_BONUS = {
  thresholdMm: numberRule(100),
  bonus: numberRule(0.1),
} as const satisfies Record<string, AssumptionNumber>;

export interface DangerRule {
  readonly id: string;
  readonly requires: readonly SymptomId[];
  readonly assumption: true;
  readonly source: typeof RULES_SOURCE;
}

const danger = <Id extends string>(id: Id, requires: readonly SymptomId[]): DangerRule & { readonly id: Id } => ({
  id,
  requires,
  assumption: true,
  source: RULES_SOURCE,
});

export const DANGER_RULES = [
  danger('persistent_vomiting', ['persistent_vomiting']),
  danger('severe_abdominal_pain', ['severe_abdominal_pain']),
  danger('bleeding', ['bleeding']),
  danger('lethargy', ['lethargy']),
  danger('diarrhoea_with_sunken_eyes', ['diarrhoea', 'sunken_eyes']),
  danger('diarrhoea_with_low_urine', ['diarrhoea', 'low_urine']),
] as const satisfies readonly DangerRule[];

export type DangerSignId = (typeof DANGER_RULES)[number]['id'];

export const CONDITION_ORDER: readonly ConditionId[] = ['dengue', 'dehydration', 'skin_infection'];
