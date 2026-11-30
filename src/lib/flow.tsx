import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SCENARIO_IDS, isScenarioId, scenarios, upazilas, type ScenarioId } from '../data';
import type { FloodContext, SymptomId } from '../engine/types';
import { SYMPTOM_IDS } from '../engine/types';
import { DISTRICT_IDS, type DistrictId } from './geo';
import { readJson, removeStored, writeJson } from './storage';
import {
  isHistoricalDate,
  loadWeatherSnapshot,
  readCachedWeather,
  writeCachedWeather,
  type WeatherSnapshot,
  type WeatherSource,
} from './weather';

const FLOW_STORAGE_KEY = 'shasthya-prohori.flow.v1';

export interface FlowState {
  readonly symptoms: readonly SymptomId[];
  readonly districtId: DistrictId | null;
  readonly upazilaId: string | null;
  readonly scenarioId: ScenarioId;
  readonly asOfDate: string | null;
  readonly demoMode: boolean;
}

export type ContextSource = WeatherSource | 'cached' | 'demo' | 'demo-fallback' | 'loading';

export interface WeatherState {
  readonly status: 'idle' | 'loading' | 'ready' | 'stale' | 'unavailable';
  readonly snapshot: WeatherSnapshot | null;
  readonly fromCache: boolean;
  readonly key: string | null;
}

const DEFAULT_STATE: FlowState = {
  symptoms: [],
  districtId: null,
  upazilaId: null,
  scenarioId: 'sylhet_2022_week2',
  asOfDate: null,
  demoMode: false,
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
  const asOfDate =
    typeof value.asOfDate === 'string' && isHistoricalDate(value.asOfDate)
      ? value.asOfDate
      : null;
  const demoMode = value.demoMode === true;
  return { symptoms, districtId, upazilaId, scenarioId, asOfDate, demoMode };
}

function loadFlow(): FlowState {
  const stored = readJson<Partial<FlowState>>(FLOW_STORAGE_KEY, {});
  return sanitizeFlow(stored);
}

interface SentinelContextValue {
  readonly state: FlowState;
  readonly floodContext: FloodContext;
  readonly weather: WeatherState;
  readonly contextSource: ContextSource;
  readonly selectedUpazila: (typeof upazilas)[number] | null;
  readonly toggleSymptom: (symptom: SymptomId) => void;
  readonly mergeSymptoms: (symptoms: readonly SymptomId[]) => void;
  readonly setDistrict: (districtId: DistrictId) => void;
  readonly setUpazila: (upazilaId: string) => void;
  readonly setScenario: (scenarioId: ScenarioId) => void;
  readonly setAsOfDate: (date: string | null) => void;
  readonly setDemoMode: (enabled: boolean) => void;
  readonly resetFlow: () => void;
}

const SentinelContext = createContext<SentinelContextValue | null>(null);

export function SentinelProvider({ children }: { readonly children: ReactNode }) {
  const [state, setState] = useState<FlowState>(loadFlow);

  useEffect(() => {
    writeJson(FLOW_STORAGE_KEY, state);
  }, [state]);

  const selectedUpazila = useMemo(
    () => upazilas.find((item) => item.id === state.upazilaId) ?? null,
    [state.upazilaId],
  );
  const weatherKey = state.upazilaId
    ? state.upazilaId + ':' + (state.asOfDate ?? 'live')
    : null;
  const [weather, setWeather] = useState<WeatherState>({
    status: 'idle',
    snapshot: null,
    fromCache: false,
    key: null,
  });

  useEffect(() => {
    if (!selectedUpazila || state.demoMode) {
      setWeather({ status: 'idle', snapshot: null, fromCache: false, key: weatherKey });
      return;
    }

    let active = true;
    const controller = new AbortController();
    const cached = readCachedWeather(selectedUpazila.id, state.asOfDate);
    setWeather({
      status: 'loading',
      snapshot: cached,
      fromCache: Boolean(cached),
      key: weatherKey,
    });

    void loadWeatherSnapshot({
      location: {
        id: selectedUpazila.id,
        lat: selectedUpazila.lat,
        lng: selectedUpazila.lng,
      },
      asOfDate: state.asOfDate,
      signal: controller.signal,
    })
      .then((snapshot) => {
        if (!active) return;
        const usable = snapshot.context.basis !== 'unavailable';
        if (usable) {
          writeCachedWeather(selectedUpazila.id, state.asOfDate, snapshot);
        }
        if (usable || !cached) {
          setWeather({
            status: usable ? 'ready' : 'unavailable',
            snapshot: usable ? snapshot : null,
            fromCache: false,
            key: weatherKey,
          });
          return;
        }
        setWeather({ status: 'stale', snapshot: cached, fromCache: true, key: weatherKey });
      })
      .catch(() => {
        if (!active) return;
        setWeather(
          cached
            ? { status: 'stale', snapshot: cached, fromCache: true, key: weatherKey }
            : { status: 'unavailable', snapshot: null, fromCache: false, key: weatherKey },
        );
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedUpazila, state.asOfDate, state.demoMode, weatherKey]);

  const activeWeather: WeatherState = state.demoMode
    ? { status: 'idle', snapshot: null, fromCache: false, key: weatherKey }
    : weather.key === weatherKey
      ? weather
      : {
          status: selectedUpazila ? 'loading' : 'idle',
          snapshot: null,
          fromCache: false,
          key: weatherKey,
        };
  const activeSnapshot = activeWeather.snapshot;
  const floodContext =
    state.demoMode || !activeSnapshot
      ? scenarios[state.scenarioId]
      : activeSnapshot.context;
  const contextSource: ContextSource = state.demoMode
    ? 'demo'
    : activeSnapshot
      ? activeWeather.fromCache
        ? 'cached'
        : activeSnapshot.source
      : activeWeather.status === 'loading'
        ? 'loading'
        : 'demo-fallback';

  const value = useMemo<SentinelContextValue>(
    () => ({
      state,
      floodContext,
      weather: activeWeather,
      contextSource,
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
        setState((previous) => ({ ...previous, scenarioId, demoMode: true }));
      },
      setAsOfDate: (date) => {
        setState((previous) => ({
          ...previous,
          asOfDate: date && isHistoricalDate(date) ? date : null,
          demoMode: false,
        }));
      },
      setDemoMode: (enabled) => {
        setState((previous) => ({ ...previous, demoMode: enabled }));
      },
      resetFlow: () => {
        removeStored(FLOW_STORAGE_KEY);
        setState(DEFAULT_STATE);
      },
    }),
    [state, floodContext, activeWeather, contextSource, selectedUpazila],
  );

  return <SentinelContext.Provider value={value}>{children}</SentinelContext.Provider>;
}

export function useSentinel(): SentinelContextValue {
  const value = useContext(SentinelContext);
  if (!value) throw new Error('useSentinel must be used inside SentinelProvider');
  return value;
}
