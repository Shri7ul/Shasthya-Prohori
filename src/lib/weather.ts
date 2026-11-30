import type { FloodContext } from '../engine/types';
import { readJson, removeStored, writeJson } from './storage';
import { FLOOD_HEURISTICS } from './weatherRules';

export type FloodBasis = 'river+rain' | 'rain-only' | 'unavailable';
export type WeatherSource = 'live' | 'historical';
export type RiverStatus = 'normal' | 'rising' | 'flooding' | 'receding' | 'unknown';

export interface DailyReading {
  readonly date: string;
  readonly value: number | null;
}

export interface FloodSeries {
  readonly discharge: readonly DailyReading[];
  readonly rain: readonly DailyReading[];
}

export interface DerivedFloodContext extends FloodContext {
  readonly basis: FloodBasis;
}

export interface RiverAssessment {
  readonly status: RiverStatus;
  readonly currentDischarge: number | null;
  readonly baselineDischarge: number | null;
  readonly peakDischarge: number | null;
  readonly peakDate: string | null;
  readonly peakQualified: boolean;
}

export interface WeatherSnapshot {
  readonly context: DerivedFloodContext;
  readonly river: RiverAssessment;
  readonly source: WeatherSource;
  readonly asOfDate: string | null;
  readonly fetchedAt: string;
  readonly rainAvailable: boolean;
}

export interface WeatherLocation {
  readonly id: string;
  readonly lat: number;
  readonly lng: number;
}

export interface WeatherRequest {
  readonly location: WeatherLocation;
  readonly asOfDate: string | null;
  readonly signal?: AbortSignal;
}

const DAY_MS = 86_400_000;
const TIME_ZONE = 'Asia/Dhaka';
const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const ARCHIVE_ENDPOINT = 'https://archive-api.open-meteo.com/v1/archive';
const FLOOD_ENDPOINT = 'https://flood-api.open-meteo.com/v1/flood';
const CACHE_PREFIX = 'shasthya-prohori.weather.v1:';
export const WEATHER_TIMEOUT_MS = 8_000;

function finiteNonNegative(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function dayNumber(date: string | null | undefined): number | null {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed)) return null;
  if (new Date(parsed).toISOString().slice(0, 10) !== date) return null;
  return Math.floor(parsed / DAY_MS);
}

function isoFromDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function todayInDhaka(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const pick = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
  return pick('year') + '-' + pick('month') + '-' + pick('day');
}

function addDays(date: string, delta: number): string {
  const day = dayNumber(date);
  return day === null ? date : isoFromDay(day + delta);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? null;
  const left = sorted[middle - 1];
  const right = sorted[middle];
  return left === undefined || right === undefined ? null : (left + right) / 2;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function rainLastSevenDays(rain: readonly DailyReading[]): number {
  const lastIndex = rain.length - 1;
  const lastDate = dayNumber(rain[lastIndex]?.date);
  let sum = 0;
  if (lastDate === null) {
    for (const reading of rain.slice(-FLOOD_HEURISTICS.rainWindowDays.value)) {
      const value = finiteNonNegative(reading.value);
      if (value !== null) sum += value;
    }
    return roundOne(sum);
  }

  const cutoff = lastDate - (FLOOD_HEURISTICS.rainWindowDays.value - 1);
  for (const reading of rain) {
    const day = dayNumber(reading.date);
    if (day === null || day < cutoff || day > lastDate) continue;
    const value = finiteNonNegative(reading.value);
    if (value !== null) sum += value;
  }
  return roundOne(sum);
}

export function deriveFloodContext(series: FloodSeries): DerivedFloodContext {
  const discharge = series.discharge;
  const lastIndex = discharge.length - 1;
  const lastReading = lastIndex >= 0 ? discharge[lastIndex] : undefined;
  const current = finiteNonNegative(lastReading?.value);

  const baselineWindow = discharge
    .slice(Math.max(0, lastIndex - FLOOD_HEURISTICS.baselineWindowDays.value), Math.max(0, lastIndex))
    .map((reading) => finiteNonNegative(reading.value))
    .filter((value): value is number => value !== null);
  const baseline = median(baselineWindow);

  const peakWindowStart = Math.max(0, lastIndex - FLOOD_HEURISTICS.baselineWindowDays.value + 1);
  let peak: { readonly index: number; readonly value: number; readonly date: string } | null = null;
  for (let index = peakWindowStart; index <= lastIndex; index += 1) {
    const reading = discharge[index];
    const value = finiteNonNegative(reading?.value);
    if (value === null || !reading) continue;
    if (peak === null || value >= peak.value) {
      peak = { index, value, date: reading.date };
    }
  }

  const validDischarge = discharge.filter((reading) => finiteNonNegative(reading.value) !== null);
  const riverUsable =
    validDischarge.length >= 2 &&
    baseline !== null &&
    baseline > 0 &&
    current !== null &&
    peak !== null &&
    peak.value > 0;

  const peakQualified =
    riverUsable &&
    baseline !== null &&
    peak !== null &&
    peak.value >= baseline * FLOOD_HEURISTICS.peakMultiplier.value;

  const floodActive =
    peakQualified &&
    peak !== null &&
    current !== null &&
    current >= peak.value * FLOOD_HEURISTICS.activeFraction.value;

  let daysSinceFloodPeak: number | null = null;
  if (peakQualified && peak !== null) {
    const today = dayNumber(lastReading?.date);
    const peakDay = dayNumber(peak.date);
    if (today !== null && peakDay !== null) daysSinceFloodPeak = Math.max(0, today - peakDay);
  }

  const rain7dMm = rainLastSevenDays(series.rain);
  const rainAvailable = series.rain.some((reading) => finiteNonNegative(reading.value) !== null);
  const basis: FloodBasis = riverUsable
    ? 'river+rain'
    : rainAvailable
      ? 'rain-only'
      : 'unavailable';

  return {
    floodActive,
    daysSinceFloodPeak,
    rain7dMm,
    basis,
  };
}

export function assessRiver(series: FloodSeries, context: DerivedFloodContext): RiverAssessment {
  const discharge = series.discharge;
  const lastIndex = discharge.length - 1;
  const current = finiteNonNegative(discharge[lastIndex]?.value);
  const baselineWindow = discharge
    .slice(Math.max(0, lastIndex - FLOOD_HEURISTICS.baselineWindowDays.value), Math.max(0, lastIndex))
    .map((reading) => finiteNonNegative(reading.value))
    .filter((value): value is number => value !== null);
  const baseline = median(baselineWindow);
  const peakQualified =
    baseline !== null &&
    baseline > 0;

  let peak: { readonly value: number; readonly date: string } | null = null;
  const peakWindowStart = Math.max(0, lastIndex - FLOOD_HEURISTICS.baselineWindowDays.value + 1);
  for (let index = peakWindowStart; index <= lastIndex; index += 1) {
    const reading = discharge[index];
    const value = finiteNonNegative(reading?.value);
    if (value === null || !reading) continue;
    if (peak === null || value >= peak.value) peak = { value, date: reading.date };
  }

  const qualified =
    peakQualified &&
    baseline !== null &&
    peak !== null &&
    peak.value >= baseline * FLOOD_HEURISTICS.peakMultiplier.value;

  if (current === null || baseline === null || baseline <= 0 || context.basis === 'unavailable' || context.basis === 'rain-only') {
    return {
      status: 'unknown',
      currentDischarge: current,
      baselineDischarge: baseline,
      peakDischarge: peak?.value ?? null,
      peakDate: peak?.date ?? null,
      peakQualified: qualified,
    };
  }

  let status: RiverStatus = 'normal';
  if (context.floodActive) {
    status = 'flooding';
  } else if (context.daysSinceFloodPeak !== null && peak !== null) {
    status = 'receding';
  } else if (current > baseline * FLOOD_HEURISTICS.risingFraction.value && (peak === null || current >= peak.value)) {
    status = 'rising';
  }

  return {
    status,
    currentDischarge: current,
    baselineDischarge: baseline,
    peakDischarge: peak?.value ?? null,
    peakDate: peak?.date ?? null,
    peakQualified: qualified,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseDaily(payload: unknown, variable: string): DailyReading[] {
  if (!isRecord(payload) || !isRecord(payload.daily)) return [];
  const daily = payload.daily;
  const times = daily.time;
  const values = daily[variable];
  if (!Array.isArray(times) || !Array.isArray(values)) return [];
  const length = Math.min(times.length, values.length);
  const result: DailyReading[] = [];
  for (let index = 0; index < length; index += 1) {
    const date = times[index];
    if (typeof date !== 'string' || dayNumber(date) === null) continue;
    result.push({ date, value: finiteNonNegative(values[index]) });
  }
  return result;
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), WEATHER_TIMEOUT_MS);
  const abort = (): void => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abort, { once: true });

  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('Open-Meteo request failed.');
    return await response.json();
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

function dailyUrl(
  endpoint: string,
  location: WeatherLocation,
  variable: string,
  options: { readonly historicalDate: string | null; readonly pastDays: number },
): string {
  const url = new URL(endpoint);
  url.searchParams.set('latitude', String(location.lat));
  url.searchParams.set('longitude', String(location.lng));
  url.searchParams.set('daily', variable);
  url.searchParams.set('timezone', TIME_ZONE);
  if (options.historicalDate) {
    url.searchParams.set('start_date', addDays(options.historicalDate, -(options.pastDays - 1)));
    url.searchParams.set('end_date', options.historicalDate);
  } else {
    url.searchParams.set('past_days', String(options.pastDays));
    url.searchParams.set('forecast_days', '1');
  }
  return url.toString();
}

export async function loadWeatherSnapshot(request: WeatherRequest): Promise<WeatherSnapshot> {
  const requestedDate = request.asOfDate && dayNumber(request.asOfDate) !== null ? request.asOfDate : null;
  const source: WeatherSource = requestedDate ? 'historical' : 'live';

  const rainUrl = dailyUrl(
    requestedDate ? ARCHIVE_ENDPOINT : FORECAST_ENDPOINT,
    request.location,
    'precipitation_sum',
    { historicalDate: requestedDate, pastDays: 14 },
  );
  const floodUrl = dailyUrl(FLOOD_ENDPOINT, request.location, 'river_discharge', {
    historicalDate: requestedDate,
    pastDays: FLOOD_HEURISTICS.baselineWindowDays.value,
  });

  const [rainResult, floodResult] = await Promise.allSettled([
    fetchJson(rainUrl, request.signal),
    fetchJson(floodUrl, request.signal),
  ]);
  const rain = rainResult.status === 'fulfilled' ? parseDaily(rainResult.value, 'precipitation_sum') : [];
  const discharge = floodResult.status === 'fulfilled' ? parseDaily(floodResult.value, 'river_discharge') : [];
  const series: FloodSeries = { rain, discharge };
  const context = deriveFloodContext(series);

  return {
    context,
    river: assessRiver(series, context),
    source,
    asOfDate: requestedDate,
    fetchedAt: new Date().toISOString(),
    rainAvailable: rain.some((reading) => finiteNonNegative(reading.value) !== null),
  };
}

export function weatherCacheKey(upazilaId: string, asOfDate: string | null): string {
  return CACHE_PREFIX + upazilaId + ':' + (asOfDate ?? 'live');
}

function isWeatherSnapshot(value: unknown): value is WeatherSnapshot {
  if (!isRecord(value) || !isRecord(value.context) || !isRecord(value.river)) return false;
  const context = value.context;
  const river = value.river;
  return (
    typeof context.floodActive === 'boolean' &&
    (context.daysSinceFloodPeak === null || typeof context.daysSinceFloodPeak === 'number') &&
    typeof context.rain7dMm === 'number' &&
    (context.basis === 'river+rain' || context.basis === 'rain-only' || context.basis === 'unavailable') &&
    typeof river.status === 'string' &&
    (value.source === 'live' || value.source === 'historical') &&
    (value.asOfDate === null || typeof value.asOfDate === 'string') &&
    typeof value.fetchedAt === 'string' &&
    typeof value.rainAvailable === 'boolean'
  );
}

export function readCachedWeather(upazilaId: string, asOfDate: string | null): WeatherSnapshot | null {
  const key = weatherCacheKey(upazilaId, asOfDate);
  const cached = readJson<unknown>(key, null);
  if (cached === null) return null;
  if (!isWeatherSnapshot(cached)) {
    removeStored(key);
    return null;
  }
  return cached;
}

export function writeCachedWeather(upazilaId: string, asOfDate: string | null, snapshot: WeatherSnapshot): void {
  if (snapshot.context.basis === 'unavailable') return;
  writeJson(weatherCacheKey(upazilaId, asOfDate), snapshot);
}

export function cacheAgeHours(fetchedAt: string, now = Date.now()): number | null {
  const fetched = Date.parse(fetchedAt);
  if (!Number.isFinite(fetched)) return null;
  return Math.max(0, (now - fetched) / 3_600_000);
}

export function isHistoricalDate(value: string): boolean {
  return dayNumber(value) !== null;
}