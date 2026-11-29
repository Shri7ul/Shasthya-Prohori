import { describe, expect, it } from 'vitest';
import { exposureMultiplier, exposureFor } from './exposure';
import {
  CONDITION_ORDER,
  DANGER_RULES,
  EXPOSURE_RULES,
  RAIN_BONUS,
  RISK_THRESHOLDS,
  SYMPTOM_WEIGHTS,
} from './rules.config';
import { assessment, riskLevelForScore } from './score';
import { CONDITION_IDS, SYMPTOM_IDS, type FloodContext, type SymptomId } from './types';

const calm: FloodContext = { floodActive: false, daysSinceFloodPeak: null, rain7dMm: 0 };

const atDay = (days: number | null, floodActive = false, rain7dMm = 0): FloodContext => ({
  floodActive,
  daysSinceFloodPeak: days,
  rain7dMm,
});

const assess = (symptoms: readonly SymptomId[], floodContext: FloodContext = calm) =>
  assessment({ symptoms, floodContext });

describe('assessment — baseline and thresholds', () => {
  it('no symptoms returns low with zero scores and no danger signs', () => {
    const result = assess([]);
    expect(result.overall).toBe('low');
    expect(result.dangerSigns).toEqual([]);
    expect(result.conditions.map((item) => item.score)).toEqual([0, 0, 0]);
    expect(result.conditions.every((item) => item.level === 'low')).toBe(true);
    expect(result.actionsBn.length).toBeGreaterThan(0);
    expect(result.explanationBn.length).toBeGreaterThan(0);
  });

  it('uses the configured Low/Medium/High score thresholds', () => {
    expect(riskLevelForScore(3.99)).toBe('low');
    expect(riskLevelForScore(4)).toBe('medium');
    expect(riskLevelForScore(8.99)).toBe('medium');
    expect(riskLevelForScore(9)).toBe('high');
  });

  it('fever + headache (raw 4) becomes medium without a danger sign', () => {
    const result = assess(['fever', 'headache']);
    expect(result.conditions[0]?.level).toBe('medium');
    expect(result.overall).toBe('medium');
    expect(result.dangerSigns).toEqual([]);
  });

  it('scores a non-danger high case from skin symptoms', () => {
    const result = assess(['skin_wound', 'skin_redness_spreading', 'skin_pus', 'fever']);
    const skin = result.conditions.find((item) => item.id === 'skin_infection');
    expect(skin?.score).toBe(9);
    expect(skin?.level).toBe('high');
    expect(result.overall).toBe('high');
    expect(result.dangerSigns).toEqual([]);
  });

  it('builds condition-specific Bangla reasons', () => {
    const result = assess(['fever', 'rash']);
    const dengue = result.conditions.find((item) => item.id === 'dengue');
    expect(dengue?.reasonsBn.some((reason) => reason.includes('জ্বর'))).toBe(true);
    expect(dengue?.reasonsBn.some((reason) => reason.includes('লাল দাগ'))).toBe(true);
  });

  it('keeps the warning language non-diagnostic', () => {
    const result = assess(['fever', 'bleeding']);
    const text = [result.actionsBn, result.explanationBn, result.conditions.flatMap((item) => item.reasonsBn)]
      .flat()
      .join(' ');
    expect(text).not.toContain('আপনার ডেঙ্গু হয়েছে');
    expect(text).toContain('ঝুঁকি');
  });
});

describe('danger signs force overall High', () => {
  it.each([
    ['persistent_vomiting', 'persistent_vomiting'],
    ['severe_abdominal_pain', 'severe_abdominal_pain'],
    ['bleeding', 'bleeding'],
    ['lethargy', 'lethargy'],
  ])('single sign %s forces High', (dangerId, symptom) => {
    const result = assess([symptom as SymptomId]);
    expect(result.overall).toBe('high');
    expect(result.dangerSigns).toContain(dangerId);
  });

  it('diarrhoea + sunken eyes forces High even when the score is Medium', () => {
    const result = assess(['diarrhoea', 'sunken_eyes']);
    const dehydration = result.conditions.find((item) => item.id === 'dehydration');
    expect(dehydration?.level).toBe('medium');
    expect(result.overall).toBe('high');
    expect(result.dangerSigns).toContain('diarrhoea_with_sunken_eyes');
  });

  it('diarrhoea + low urine forces High', () => {
    const result = assess(['diarrhoea', 'low_urine']);
    expect(result.overall).toBe('high');
    expect(result.dangerSigns).toContain('diarrhoea_with_low_urine');
  });

  it('diarrhoea alone or sunken eyes alone is not a danger combination', () => {
    expect(assess(['diarrhoea']).dangerSigns).toEqual([]);
    expect(assess(['sunken_eyes']).dangerSigns).toEqual([]);
  });

  it('danger labels are shown in the explanation', () => {
    const result = assess(['bleeding']);
    expect(result.explanationBn.join(' ')).toContain('রক্তপাত');
    expect(result.actionsBn.length).toBeGreaterThanOrEqual(2);
  });
});

describe('exposure multipliers — exact boundaries', () => {
  it('dengue: day 6 is baseline, day 7 enters 1.3x window', () => {
    expect(exposureMultiplier('dengue', atDay(6))).toBe(1);
    expect(exposureMultiplier('dengue', atDay(7))).toBe(1.3);
  });

  it('dengue: day 21 is 1.3x, day 22 enters 1.2x window', () => {
    expect(exposureMultiplier('dengue', atDay(21))).toBe(1.3);
    expect(exposureMultiplier('dengue', atDay(22))).toBe(1.2);
  });

  it('dengue: day 42 is 1.2x, day 43 returns to baseline', () => {
    expect(exposureMultiplier('dengue', atDay(42))).toBe(1.2);
    expect(exposureMultiplier('dengue', atDay(43))).toBe(1);
  });

  it('dehydration: days 0 and 7 are 1.3x, day 8 drops to 1.15x', () => {
    expect(exposureMultiplier('dehydration', atDay(0))).toBe(1.3);
    expect(exposureMultiplier('dehydration', atDay(7))).toBe(1.3);
    expect(exposureMultiplier('dehydration', atDay(8))).toBe(1.15);
  });

  it('dehydration: day 21 is 1.15x, day 22 is baseline', () => {
    expect(exposureMultiplier('dehydration', atDay(21))).toBe(1.15);
    expect(exposureMultiplier('dehydration', atDay(22))).toBe(1);
  });

  it('active flood raises dehydration and skin, but not dengue by itself', () => {
    expect(exposureMultiplier('dehydration', atDay(30, true))).toBe(1.3);
    expect(exposureMultiplier('skin_infection', atDay(30, true))).toBe(1.3);
    expect(exposureMultiplier('dengue', atDay(30, true))).toBe(1.2);
    expect(exposureMultiplier('dengue', atDay(null, true))).toBe(1);
  });

  it('adds 0.1 at rain above 100mm and not at exactly 100mm', () => {
    expect(exposureMultiplier('dengue', atDay(null, false, 100))).toBe(1);
    expect(exposureMultiplier('dengue', atDay(null, false, 101))).toBe(1.1);
    expect(exposureMultiplier('dehydration', atDay(10, false, 140))).toBe(1.25);
    expect(exposureMultiplier('dengue', atDay(10, false, 140))).toBe(1.4);
  });

  it('marks the exposure band and rain bonus for explainability', () => {
    const exposure = exposureFor('dengue', atDay(10, false, 140));
    expect(exposure.band).toBe('dengue_days_7_21');
    expect(exposure.rainBonusApplied).toBe(true);
    expect(exposure.multiplier).toBe(1.4);
  });

  it('applies the post-flood window to the final condition score', () => {
    const calmResult = assess(['fever', 'headache']);
    const floodResult = assess(['fever', 'headache'], atDay(10));
    expect(calmResult.conditions[0]?.score).toBe(4);
    expect(floodResult.conditions[0]?.score).toBe(5.2);
    expect(floodResult.conditions[0]?.reasonsBn.some((reason) => reason.includes('৭–২১'))).toBe(true);
    expect(floodResult.explanationBn.some((reason) => reason.includes('৭–২১'))).toBe(true);
  });
});

describe('mixed symptoms and demo assumptions', () => {
  it('handles a mixed symptom picture across all three conditions', () => {
    const result = assess(['fever', 'headache', 'rash', 'diarrhoea', 'thirst_dry_mouth', 'skin_wound']);
    expect(result.conditions.map((item) => item.id)).toEqual([...CONDITION_IDS]);
    expect(result.conditions[0]?.score).toBe(5);
    expect(result.conditions[1]?.score).toBe(5);
    expect(result.conditions[2]?.score).toBe(3);
    expect(result.overall).toBe('medium');
    expect(result.explanationBn.some((line) => line.includes('সবচেয়ে বেশি ঝুঁকি'))).toBe(true);
  });

  it('mixed symptoms plus a danger sign escalate to High', () => {
    const result = assess(['fever', 'headache', 'rash', 'diarrhoea', 'thirst_dry_mouth', 'bleeding']);
    expect(result.overall).toBe('high');
    expect(result.dangerSigns).toContain('bleeding');
  });

  it('has weights for every condition in the required condition order', () => {
    expect(CONDITION_ORDER).toEqual([...CONDITION_IDS]);
    for (const condition of CONDITION_IDS) {
      expect(Object.keys(SYMPTOM_WEIGHTS[condition]).length).toBeGreaterThan(0);
    }
  });

  it('tags every weight and exposure multiplier as an assumption with a TODO source', () => {
    for (const condition of CONDITION_IDS) {
      const weights: Partial<Record<SymptomId, { readonly assumption: boolean; readonly source: string }>> =
        SYMPTOM_WEIGHTS[condition];
      for (const symptom of SYMPTOM_IDS) {
        const rule = weights[symptom];
        if (rule) {
          expect(rule.assumption).toBe(true);
          expect(rule.source).toContain('TODO: validate');
        }
      }
    }
    for (const condition of CONDITION_IDS) {
      const rules = EXPOSURE_RULES[condition];
      expect(rules.baselineMultiplier.assumption).toBe(true);
      expect(rules.baselineMultiplier.source).toContain('TODO: validate');
      for (const rule of rules.bands) {
        expect(rule.multiplier.assumption).toBe(true);
        expect(rule.multiplier.source).toContain('TODO: validate');
      }
      if (rules.floodActiveMultiplier) {
        expect(rules.floodActiveMultiplier.assumption).toBe(true);
      }
    }
    expect(RISK_THRESHOLDS.mediumMin.assumption).toBe(true);
    expect(RISK_THRESHOLDS.highMin.assumption).toBe(true);
    expect(RAIN_BONUS.thresholdMm.assumption).toBe(true);
    expect(RAIN_BONUS.bonus.assumption).toBe(true);
    for (const rule of DANGER_RULES) {
      expect(rule.assumption).toBe(true);
      expect(rule.source).toContain('TODO: validate');
    }
  });

  it('handles a 140mm rain scenario without producing NaN values', () => {
    const result = assess(['fever', 'diarrhoea'], atDay(10, false, 140));
    expect(result.conditions.every((item) => Number.isFinite(item.score))).toBe(true);
    expect(result.overall).toBeDefined();
  });
});
