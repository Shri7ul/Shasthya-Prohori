/**
 * Flood-context heuristics for the weather card. These are product assumptions,
 * not validated hydrological thresholds. Every number is marked so a future
 * calibration pass can replace it with a cited local rule.
 */
export const FLOOD_HEURISTICS = {
  baselineWindowDays: { value: 30, assumption: true },
  peakMultiplier: { value: 2, assumption: true },
  activeFraction: { value: 0.8, assumption: true },
  risingFraction: { value: 1.2, assumption: true },
  rainWindowDays: { value: 7, assumption: true },
} as const;
