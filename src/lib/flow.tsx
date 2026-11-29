import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SCENARIO_IDS, isScenarioId, scenarios, upazilas, type ScenarioId } from '../data';
import type { FloodContext, SymptomId } from '../engine/types';
import { SYMPTOM_IDS } from '../engine/types';
import { DISTRICT_IDS, type DistrictId } from './geo';
import { readJson, removeStored, writeJson } from './storage';

const FLOW_STORAGE_KEY = 'shasthya-prohori.flow.v1';

export interface FlowState {
  readonly symptoms: readonly SymptomId[];
  readonly districtId: DistrictId | null;
  readonly upazilaId: string | null;
  readonly scenarioId: ScenarioId;
}

const DEFAULT_STATE: FlowState = {
  symptoms: [],
  districtId: null,
  upazilaId: null,
  scenarioId: 'sylhet_2022_week2',
};

const isSymptomId = (value: unknown): value is SymptomId =>
  typeof value === 'string' && (SYMPTOM_IDS as readonly string[]).includes(value);

const isDistrictId = (value: unknown): value is DistrictId =>
  typeof value === 'string' && (DISTRICT_IDS as readonly string[]).includes(value);

function sanitizeFlow(value: Partial<FlowState>): FlowState {
  const symptoms = Array.isArray(value.symptoms) ? value.symptoms.filter(isSymptomId) : [];
  const districtId = isDistrictId(value.districtId) ? value.districtId : null;
  const upazilaId =
    typeof value.upazilaId === 'string' && upazilas.some((item) => item.id === value.upazilaId)
      ? value.upazilaId
      : null;
  const scenarioId = isScenarioId(value.scenarioId) ? value.scenarioId : DEFAULT_STATE.scenarioId;
  return { symptoms, districtId, upazilaId, scenarioId };
}

function loadFlow(): FlowState {
  const stored = readJson<Partial<FlowState>>(FLOW_STORAGE_KEY, {});
  return sanitizeFlow(stored);
}

interface SentinelContextValue {
  readonly state: FlowState;
  readonly floodContext: FloodContext;
  readonly selectedUpazila: (typeof upazilas)[number] | null;
  readonly toggleSymptom: (symptom: SymptomId) => void;
  readonly mergeSymptoms: (symptoms: readonly SymptomId[]) => void;
  readonly setDistrict: (districtId: DistrictId) => void;
  readonly setUpazila: (upazilaId: string) => void;
  readonly setScenario: (scenarioId: ScenarioId) => void;
  readonly resetFlow: () => void;
}

const SentinelContext = createContext<SentinelContextValue | null>(null);

export function SentinelProvider({ children }: { readonly children: ReactNode }) {
  const [state, setState] = useState<FlowState>(loadFlow);

  useEffect(() => {
    writeJson(FLOW_STORAGE_KEY, state);
  }, [state]);

  const value = useMemo<SentinelContextValue>(() => {
    const selectedUpazila = upazilas.find((item) => item.id === state.upazilaId) ?? null;
    return {
      state,
      floodContext: scenarios[state.scenarioId],
      selectedUpazila,
      toggleSymptom: (symptom) => {
        setState((previous) => ({
          ...previous,
          symptoms: previous.symptoms.includes(symptom)
            ? previous.symptoms.filter((item) => item !== symptom)
            : [...previous.symptoms, symptom],
        }));
      },
      mergeSymptoms: (symptoms) => {
        setState((previous) => {
          const additions = symptoms.filter(
            (symptom, index) =>
              !previous.symptoms.includes(symptom) && symptoms.indexOf(symptom) === index,
          );
          if (additions.length === 0) return previous;
          return { ...previous, symptoms: [...previous.symptoms, ...additions] };
        });
      },
      setDistrict: (districtId) => {
        setState((previous) => ({
          ...previous,
          districtId,
          upazilaId: previous.districtId === districtId ? previous.upazilaId : null,
        }));
      },
      setUpazila: (upazilaId) => {
        setState((previous) => {
          const match = upazilas.find((item) => item.id === upazilaId);
          return {
            ...previous,
            upazilaId,
            districtId: match ? match.district : previous.districtId,
          };
        });
      },
      setScenario: (scenarioId) => {
        if (!SCENARIO_IDS.includes(scenarioId)) return;
        setState((previous) => ({ ...previous, scenarioId }));
      },
      resetFlow: () => {
        removeStored(FLOW_STORAGE_KEY);
        setState(DEFAULT_STATE);
      },
    };
  }, [state]);

  return <SentinelContext.Provider value={value}>{children}</SentinelContext.Provider>;
}

export function useSentinel(): SentinelContextValue {
  const value = useContext(SentinelContext);
  if (!value) throw new Error('useSentinel must be used inside SentinelProvider');
  return value;
}
