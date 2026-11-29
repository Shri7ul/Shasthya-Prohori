import type { FloodContext } from '../engine/types';
import type { Clinic, Upazila } from '../lib/geo';
import clinicsJson from './clinics.json';
import scenariosJson from './scenarios.json';
import upazilasJson from './upazilas.json';

export const SCENARIO_IDS = ['no_flood', 'sylhet_2022_week2', 'active_flood'] as const;

export type ScenarioId = (typeof SCENARIO_IDS)[number];

/** Demo seed data. Every clinic and stock row is fictional. */
export const upazilas: readonly Upazila[] = upazilasJson as readonly Upazila[];
export const clinics: readonly Clinic[] = clinicsJson as readonly Clinic[];
export const scenarios: Readonly<Record<ScenarioId, FloodContext>> =
  scenariosJson as Readonly<Record<ScenarioId, FloodContext>>;

export function isScenarioId(value: unknown): value is ScenarioId {
  return typeof value === 'string' && (SCENARIO_IDS as readonly string[]).includes(value);
}
