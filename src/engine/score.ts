import { bn, conditionCopy, dangerSignCopy, formatBnNumber, riskLevels, symptomCopy } from '../i18n/bn';
import { exposureFor, type ExposureResult } from './exposure';
import {
  CONDITION_ORDER,
  DANGER_RULES,
  RISK_THRESHOLDS,
  SYMPTOM_WEIGHTS,
  type DangerSignId,
} from './rules.config';
import { SYMPTOM_IDS, type Assessment, type AssessmentInput, type ConditionAssessment, type ConditionId, type RiskLevel, type SymptomId } from './types';

interface WeightedSymptom {
  readonly symptom: SymptomId;
  readonly weight: number;
}

interface ScoredCondition {
  readonly assessment: ConditionAssessment;
  readonly exposure: ExposureResult;
  readonly weightedSymptoms: readonly WeightedSymptom[];
}

const LEVEL_RANK: Record<RiskLevel, number> = { low: 0, medium: 1, high: 2 };

export function riskLevelForScore(score: number): RiskLevel {
  if (score >= RISK_THRESHOLDS.highMin.value) return 'high';
  if (score >= RISK_THRESHOLDS.mediumMin.value) return 'medium';
  return 'low';
}

function roundScore(score: number): number {
  return Math.round(score * 10) / 10;
}

function scoreCondition(
  condition: ConditionId,
  symptoms: ReadonlySet<SymptomId>,
  context: AssessmentInput['floodContext'],
): ScoredCondition {
  const weights: Partial<Record<SymptomId, { weight: number }>> = SYMPTOM_WEIGHTS[condition];
  const weightedSymptoms: WeightedSymptom[] = [];

  for (const symptom of SYMPTOM_IDS) {
    const rule = weights[symptom];
    if (rule && symptoms.has(symptom)) {
      weightedSymptoms.push({ symptom, weight: rule.weight });
    }
  }

  const raw = weightedSymptoms.reduce((sum, item) => sum + item.weight, 0);
  const exposure = exposureFor(condition, context);
  const score = roundScore(raw * exposure.multiplier);
  const level = riskLevelForScore(score);
  const reasonsBn: string[] = [];

  if (weightedSymptoms.length === 0) {
    reasonsBn.push(bn.engine.noMatchingSymptom(conditionCopy[condition].name));
  } else {
    for (const item of weightedSymptoms) {
      reasonsBn.push(
        bn.engine.symptomReason(symptomCopy[item.symptom].label, formatBnNumber(item.weight, 0)),
      );
    }
    if (exposure.band !== 'baseline') {
      reasonsBn.push(
        bn.engine.exposureRaised(
          conditionCopy[condition].name,
          bn.engine.exposureWindow[exposure.band],
          formatBnNumber(exposure.multiplier, 2),
        ),
      );
    }
    if (exposure.rainBonusApplied) {
      reasonsBn.push(bn.engine.rainAdded(conditionCopy[condition].name));
    }
  }

  return {
    assessment: { id: condition, level, score, reasonsBn },
    exposure,
    weightedSymptoms,
  };
}

function findDangerSigns(symptoms: ReadonlySet<SymptomId>): DangerSignId[] {
  return DANGER_RULES.filter((rule) => rule.requires.every((required) => symptoms.has(required))).map(
    (rule) => rule.id,
  );
}

function highestLevel(conditions: readonly ConditionAssessment[]): RiskLevel {
  return conditions.reduce<RiskLevel>(
    (highest, condition) => (LEVEL_RANK[condition.level] > LEVEL_RANK[highest] ? condition.level : highest),
    'low',
  );
}

function buildActions(
  overall: RiskLevel,
  conditions: readonly ConditionAssessment[],
  dangerSigns: readonly DangerSignId[],
): string[] {
  const actions: string[] = [];
  const add = (action: string): void => {
    if (!actions.includes(action)) actions.push(action);
  };

  if (overall === 'high') {
    add(bn.engine.actions.emergency);
    add(bn.engine.actions.danger);
  } else if (overall === 'medium') {
    add(bn.engine.actions.within24);
  } else {
    add(bn.engine.actions.monitor);
  }

  if (dangerSigns.length > 0) add(bn.engine.actions.today);

  const active = new Set(conditions.filter((condition) => condition.score > 0).map((condition) => condition.id));
  if (active.has('dehydration')) add(bn.engine.actions.hydrate);
  if (active.has('dengue')) {
    add(bn.engine.actions.dengueCare);
    add(bn.engine.actions.mosquito);
  }
  if (active.has('skin_infection')) add(bn.engine.actions.skinCare);

  add(bn.engine.actions.safeWater);
  return actions;
}

function buildExplanation(
  symptoms: readonly SymptomId[],
  overall: RiskLevel,
  scored: readonly ScoredCondition[],
  dangerSigns: readonly DangerSignId[],
): string[] {
  const explanation: string[] = [];

  if (symptoms.length === 0) {
    explanation.push(bn.engine.noSymptoms);
  } else if (dangerSigns.length > 0) {
    const labels = dangerSigns.map((sign) => dangerSignCopy[sign]).join(', ');
    explanation.push(bn.engine.dangerOverall(labels));
  } else if (overall === 'high') {
    explanation.push(bn.engine.overallHigh);
  } else if (overall === 'medium') {
    explanation.push(bn.engine.overallMedium);
  } else {
    explanation.push(bn.engine.overallLow);
  }

  const ranked = [...scored].sort((a, b) => b.assessment.score - a.assessment.score);
  const top = ranked[0];
  if (top && top.assessment.score > 0) {
    const conditionName = conditionCopy[top.assessment.id].name;
    explanation.push(bn.engine.topCondition(conditionName, riskLevels[top.assessment.level].label));
    const topSymptoms = [...top.weightedSymptoms]
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 3)
      .map((item) => symptomCopy[item.symptom].label)
      .join(', ');
    explanation.push(bn.engine.topSymptoms(conditionName, topSymptoms));
  }

  if (dangerSigns.length === 0) explanation.push(bn.engine.noDanger);

  for (const item of scored) {
    if (item.assessment.score <= 0) continue;
    if (item.exposure.band !== 'baseline' || item.exposure.rainBonusApplied) {
      const conditionName = conditionCopy[item.assessment.id].name;
      if (item.exposure.band !== 'baseline') {
        explanation.push(
          bn.engine.exposureRaised(
            conditionName,
            bn.engine.exposureWindow[item.exposure.band],
            formatBnNumber(item.exposure.multiplier, 2),
          ),
        );
      }
      if (item.exposure.rainBonusApplied) explanation.push(bn.engine.rainAdded(conditionName));
      break;
    }
  }

  return explanation;
}

/**
 * Pure client-side triage. This is an early-warning heuristic, not a diagnosis.
 * No network, clock, random value, or AI call is involved.
 */
export function assessment(input: AssessmentInput): Assessment {
  const selected = new Set<SymptomId>(input.symptoms);
  const scored = CONDITION_ORDER.map((condition) => scoreCondition(condition, selected, input.floodContext));
  const conditions = scored.map((item) => item.assessment);
  const dangerSigns = findDangerSigns(selected);
  const overall = dangerSigns.length > 0 ? 'high' : highestLevel(conditions);

  return {
    overall,
    conditions,
    dangerSigns,
    actionsBn: buildActions(overall, conditions, dangerSigns),
    explanationBn: buildExplanation(input.symptoms, overall, scored, dangerSigns),
  };
}
