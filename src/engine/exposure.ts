import { EXPOSURE_RULES, RAIN_BONUS } from './rules.config';
import type { ConditionId, FloodContext } from './types';

export type ExposureBandId =
  | 'dengue_days_7_21'
  | 'dengue_days_22_42'
  | 'flood_days_0_7'
  | 'flood_days_8_21'
  | 'active_flood'
  | 'baseline';

export interface ExposureResult {
  readonly multiplier: number;
  readonly band: ExposureBandId;
  readonly rainBonusApplied: boolean;
}

const roundTwo = (value: number): number => Math.round(value * 100) / 100;

function inWindow(days: number | null, minDays: number, maxDays: number): boolean {
  return days !== null && days >= minDays && days <= maxDays;
}

function bandIdFor(condition: ConditionId, days: number | null): ExposureBandId {
  if (condition === 'dengue') {
    if (inWindow(days, 7, 21)) return 'dengue_days_7_21';
    if (inWindow(days, 22, 42)) return 'dengue_days_22_42';
    return 'baseline';
  }
  if (inWindow(days, 0, 7)) return 'flood_days_0_7';
  if (inWindow(days, 8, 21)) return 'flood_days_8_21';
  return 'baseline';
}

function baseMultiplierFor(condition: ConditionId, context: FloodContext): {
  value: number;
  band: ExposureBandId;
} {
  const rules = EXPOSURE_RULES[condition];
  const days = context.daysSinceFloodPeak;

  if (rules.floodActiveMultiplier !== null && context.floodActive) {
    return { value: rules.floodActiveMultiplier.value, band: 'active_flood' };
  }

  const activeBand = rules.bands.find((candidate) => inWindow(days, candidate.minDays, candidate.maxDays));
  if (activeBand) {
    return { value: activeBand.multiplier.value, band: bandIdFor(condition, days) };
  }

  return { value: rules.baselineMultiplier.value, band: 'baseline' };
}

/** Pure, deterministic exposure adjustment. It never reads the network or the clock. */
export function exposureFor(condition: ConditionId, context: FloodContext): ExposureResult {
  const base = baseMultiplierFor(condition, context);
  const rainBonusApplied = context.rain7dMm > RAIN_BONUS.thresholdMm.value;
  const multiplier = roundTwo(base.value + (rainBonusApplied ? RAIN_BONUS.bonus.value : 0));

  return {
    multiplier,
    band: base.band,
    rainBonusApplied,
  };
}

export function exposureMultiplier(condition: ConditionId, context: FloodContext): number {
  return exposureFor(condition, context).multiplier;
}
