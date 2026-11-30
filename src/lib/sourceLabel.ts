import { bn, formatBnCacheAge } from '../i18n/bn';
import type { ContextSource, WeatherState } from './flow';
import { cacheAgeHours } from './weather';

export function contextSourceLabel(
  source: ContextSource,
  weather: WeatherState,
  scenarioName: string,
): string {
  if (source === 'demo') return bn.weather.source.demo(scenarioName);
  if (source === 'demo-fallback') return bn.weather.source.fallback;
  if (source === 'loading') return bn.weather.source.loading;

  const snapshot = weather.snapshot;
  if (source === 'cached' && snapshot) {
    const age = cacheAgeHours(snapshot.fetchedAt);
    return bn.weather.source.cached(age === null ? 'কয়েক মিনিট' : formatBnCacheAge(age));
  }
  if (source === 'historical' && snapshot?.asOfDate) {
    return bn.weather.source.historicalShort;
  }
  return bn.weather.source.live;
}