import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DailyReading } from './weather';
import {
  cacheAgeHours,
  deriveFloodContext,
  isHistoricalDate,
  loadWeatherSnapshot,
  readCachedWeather,
  weatherCacheKey,
  writeCachedWeather,
  type WeatherSnapshot,
} from './weather';

const DAY = 86_400_000;

function readings(values: readonly (number | null)[], endDate = '2026-01-31'): DailyReading[] {
  const end = Date.parse(endDate + 'T00:00:00Z');
  return values.map((value, index) => ({
    date: new Date(end - (values.length - 1 - index) * DAY).toISOString().slice(0, 10),
    value,
  }));
}

function series(values: readonly (number | null)[], rain = [10, 10, 10, 10, 10, 10, 10]) {
  return { discharge: readings(values), rain: readings(rain) };
}

const peakTenDaysAgo = [
  10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 20,
  10, 10, 10, 10, 10, 10, 10, 10, 10, 10,
];

describe('deriveFloodContext — documented heuristics', () => {
  it('finds a clear peak ten days before the latest reading', () => {
    const result = deriveFloodContext(series(peakTenDaysAgo));
    expect(result.basis).toBe('river+rain');
    expect(result.daysSinceFloodPeak).toBe(10);
    expect(result.floodActive).toBe(false);
    expect(result.rain7dMm).toBe(70);
  });

  it('marks an active flood when today is at least 0.8 of the peak', () => {
    const result = deriveFloodContext(series([10, 10, 10, 25]));
    expect(result.daysSinceFloodPeak).toBe(0);
    expect(result.floodActive).toBe(true);
  });

  it('does not invent a flood from a flat river', () => {
    const result = deriveFloodContext(series([20, 20, 20, 20, 20, 20]));
    expect(result.basis).toBe('river+rain');
    expect(result.daysSinceFloodPeak).toBeNull();
    expect(result.floodActive).toBe(false);
  });

  it('does not invent a flood from a noisy flat river', () => {
    const result = deriveFloodContext(series([9, 11, 10, 9, 10, 11, 10, 10, 9, 10]));
    expect(result.daysSinceFloodPeak).toBeNull();
    expect(result.floodActive).toBe(false);
  });

  it('falls back to rain-only when every discharge value is null', () => {
    const result = deriveFloodContext(series([null, null, null, null], [12, 13, 14]));
    expect(result.basis).toBe('rain-only');
    expect(result.floodActive).toBe(false);
    expect(result.daysSinceFloodPeak).toBeNull();
    expect(result.rain7dMm).toBe(39);
  });

  it('returns unavailable for empty or NaN-only input', () => {
    const result = deriveFloodContext({
      discharge: readings([Number.NaN, Number.NaN]),
      rain: readings([Number.NaN, null]),
    });
    expect(result.basis).toBe('unavailable');
    expect(result.floodActive).toBe(false);
    expect(result.daysSinceFloodPeak).toBeNull();
    expect(result.rain7dMm).toBe(0);
  });

  it('treats exactly 2x baseline as a peak', () => {
    const result = deriveFloodContext(series([10, 10, 10, 10, 20]));
    expect(result.daysSinceFloodPeak).toBe(0);
    expect(result.floodActive).toBe(true);
  });

  it('treats exactly 0.8 of peak as still active', () => {
    const values = [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 20, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 16];
    const result = deriveFloodContext(series(values));
    expect(result.daysSinceFloodPeak).toBe(11);
    expect(result.floodActive).toBe(true);
  });

  it('keeps river info when rain is unavailable', () => {
    const result = deriveFloodContext(series([10, 10, 20], []));
    expect(result.basis).toBe('river+rain');
    expect(result.rain7dMm).toBe(0);
  });
});

function jsonResponse(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function mockOpenMeteo() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('flood-api')) {
      return jsonResponse({
        daily: {
          time: readings(peakTenDaysAgo).map((reading) => reading.date),
          river_discharge: peakTenDaysAgo,
        },
      });
    }
    return jsonResponse({
      daily: {
        time: readings([1, 2, 3, 4, 5, 6, 7]).map((reading) => reading.date),
        precipitation_sum: [1, 2, 3, 4, 5, 6, 7],
      },
    });
  });
}

describe('loadWeatherSnapshot — real endpoint shape with mocked network', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('combines forecast rain and GloFAS discharge for the live source', async () => {
    const fetchMock = mockOpenMeteo();
    vi.stubGlobal('fetch', fetchMock);
    const snapshot = await loadWeatherSnapshot({
      location: { id: 'sylhet-sadar', lat: 24.8949, lng: 91.8687 },
      asOfDate: null,
    });
    expect(snapshot.source).toBe('live');
    expect(snapshot.context.basis).toBe('river+rain');
    expect(snapshot.context.rain7dMm).toBe(28);
    expect(snapshot.rainAvailable).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls.some((url) => url.includes('flood-api.open-meteo.com') && url.includes('past_days=30'))).toBe(true);
    expect(urls.some((url) => url.includes('api.open-meteo.com') && url.includes('past_days=14'))).toBe(true);
  });

  it('requests archive and flood date ranges for a historical date', async () => {
    const fetchMock = mockOpenMeteo();
    vi.stubGlobal('fetch', fetchMock);
    const snapshot = await loadWeatherSnapshot({
      location: { id: 'sylhet-sadar', lat: 24.8949, lng: 91.8687 },
      asOfDate: '2022-06-30',
    });
    expect(snapshot.source).toBe('historical');
    expect(snapshot.asOfDate).toBe('2022-06-30');
    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls.some((url) => url.includes('archive-api.open-meteo.com') && url.includes('start_date=2022-06-17'))).toBe(true);
    expect(urls.some((url) => url.includes('start_date=2022-06-01') && url.includes('end_date=2022-06-30'))).toBe(true);
  });

  it('times out after 8 seconds without throwing', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }),
    );
    const pending = loadWeatherSnapshot({
      location: { id: 'sylhet-sadar', lat: 24.8949, lng: 91.8687 },
      asOfDate: null,
    });
    await vi.advanceTimersByTimeAsync(8_000);
    const snapshot = await pending;
    expect(snapshot.context.basis).toBe('unavailable');
    expect(snapshot.context.floodActive).toBe(false);
    expect(snapshot.river.status).toBe('unknown');
  });

  it('handles malformed JSON and still uses the other endpoint', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes('flood-api')) return new Response('not json', { status: 200 });
        return jsonResponse({
          daily: {
            time: readings([1, 2, 3]).map((reading) => reading.date),
            precipitation_sum: [1, 2, 3],
          },
        });
      }),
    );
    const snapshot = await loadWeatherSnapshot({
      location: { id: 'sylhet-sadar', lat: 24.8949, lng: 91.8687 },
      asOfDate: null,
    });
    expect(snapshot.context.basis).toBe('rain-only');
    expect(snapshot.context.rain7dMm).toBe(6);
  });

  it('returns unavailable rather than throwing when offline', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));
    const snapshot = await loadWeatherSnapshot({
      location: { id: 'sylhet-sadar', lat: 24.8949, lng: 91.8687 },
      asOfDate: null,
    });
    expect(snapshot.context.basis).toBe('unavailable');
    expect(snapshot.rainAvailable).toBe(false);
  });

  it('rejects impossible calendar dates', () => {
    expect(isHistoricalDate('2022-06-30')).toBe(true);
    expect(isHistoricalDate('2022-02-30')).toBe(false);
    expect(isHistoricalDate('not-a-date')).toBe(false);
  });
});

describe('weather cache', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stores the last good snapshot per upazila and date with fetchedAt', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
      },
    });
    const snapshot: WeatherSnapshot = {
      context: { floodActive: false, daysSinceFloodPeak: 10, rain7dMm: 149.9, basis: 'river+rain' },
      river: { status: 'receding', currentDischarge: 19.46, baselineDischarge: 9.1, peakDischarge: 24.94, peakDate: '2022-06-20', peakQualified: true },
      source: 'historical',
      asOfDate: '2022-06-30',
      fetchedAt: new Date(Date.now() - 6 * 3_600_000).toISOString(),
      rainAvailable: true,
    };
    writeCachedWeather('sylhet-sadar', '2022-06-30', snapshot);
    expect(store.has(weatherCacheKey('sylhet-sadar', '2022-06-30'))).toBe(true);
    const cached = readCachedWeather('sylhet-sadar', '2022-06-30');
    expect(cached?.context.rain7dMm).toBe(149.9);
    expect(cacheAgeHours(cached?.fetchedAt ?? '')).toBeGreaterThanOrEqual(5.9);
  });

  it('ignores malformed cache entries', () => {
    const store = new Map<string, string>();
    store.set(weatherCacheKey('sylhet-sadar', null), '{"bad":true}');
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
      },
    });
    expect(readCachedWeather('sylhet-sadar', null)).toBeNull();
    expect(store.has(weatherCacheKey('sylhet-sadar', null))).toBe(false);
  });
});