import type { FloodContext } from '../engine/types';
import { bn, formatBnDate, formatBnDateTime, formatBnNumber } from '../i18n/bn';
import type { ContextSource, WeatherState } from '../lib/flow';
import { contextSourceLabel } from '../lib/sourceLabel';

interface WeatherCardProps {
  readonly weather: WeatherState;
  readonly source: ContextSource;
  readonly context: FloodContext;
  readonly scenarioLabel: string;
}

function rainText(value: number): string {
  return formatBnNumber(value) + ' মিমি';
}

export default function WeatherCard({ weather, source, context, scenarioLabel }: WeatherCardProps) {
  const snapshot = weather.snapshot;
  const sourceLabel = contextSourceLabel(source, weather, scenarioLabel);
  const isDemo = source === 'demo';
  const isFallback = source === 'demo-fallback';
  const isLoading = weather.status === 'loading';
  const basis = snapshot?.context.basis ?? 'unavailable';
  const rain7d = snapshot?.context.rain7dMm ?? context.rain7dMm;
  const days = snapshot?.context.daysSinceFloodPeak ?? context.daysSinceFloodPeak;
  const active = snapshot?.context.floodActive ?? context.floodActive;

  let riverText: string = bn.weather.riverStatus.unknown;
  if (isDemo) {
    riverText = active
      ? bn.weather.riverStatus.flooding
      : days !== null
        ? bn.weather.riverStatus.receding(formatBnNumber(days, 0))
        : bn.weather.riverStatus.normal;
  } else if (snapshot) {
    if (snapshot.river.status === 'flooding') riverText = bn.weather.riverStatus.flooding;
    else if (snapshot.river.status === 'rising') riverText = bn.weather.riverStatus.rising;
    else if (snapshot.river.status === 'receding' && snapshot.context.daysSinceFloodPeak !== null) {
      riverText = bn.weather.riverStatus.receding(formatBnNumber(snapshot.context.daysSinceFloodPeak, 0));
    } else if (snapshot.river.status === 'normal') riverText = bn.weather.riverStatus.normal;
  }

  const showNumbers = Boolean(snapshot) || isDemo;
  const notes: string[] = [];
  if (isLoading) notes.push(bn.weather.loading);
  if (isFallback && !isLoading) notes.push(bn.weather.unavailable);
  if (isDemo) notes.push(bn.weather.demoNote);
  if (snapshot && basis === 'rain-only') notes.push(bn.weather.rainOnlyNote);
  if (snapshot && basis === 'river+rain' && !snapshot.rainAvailable) notes.push(bn.weather.noRainNote);
  if (
    snapshot &&
    snapshot.source === 'historical' &&
    !snapshot.river.peakQualified &&
    snapshot.river.peakDischarge !== null &&
    snapshot.river.baselineDischarge !== null &&
    snapshot.river.peakDate
  ) {
    notes.push(
      bn.weather.noClearPeak(
        formatBnNumber(snapshot.river.peakDischarge, 2),
        formatBnDate(snapshot.river.peakDate),
        formatBnNumber(snapshot.river.baselineDischarge, 2),
      ),
    );
  }
  if (!isLoading && !snapshot && !isDemo) notes.push(bn.weather.noData);

  return (
    <section aria-labelledby="weather-title" className="surface-card mt-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{bn.weather.title}</p>
          <h2 id="weather-title" className="mt-1 text-lg font-black text-ink">
            {bn.weather.title}
          </h2>
        </div>
        <span className="shrink-0 rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-bold text-teal-900">
          {sourceLabel}
        </span>
      </div>

      {showNumbers ? (
        <dl className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-slate-50 p-3">
            <dt className="text-[10px] font-bold text-slate-500">{bn.weather.rain7d}</dt>
            <dd className="mt-1 text-lg font-black text-ink">
              {snapshot && !snapshot.rainAvailable && !isDemo ? bn.weather.riverStatus.unknown : rainText(rain7d)}
            </dd>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3">
            <dt className="text-[10px] font-bold text-slate-500">{bn.weather.river}</dt>
            <dd className="mt-1 text-sm font-black leading-snug text-ink">{riverText}</dd>
          </div>
        </dl>
      ) : null}

      {snapshot ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-slate-500">
          <span>{bn.weather.basis[basis]}</span>
          <span aria-hidden="true">·</span>
          <span>
            {snapshot.source === 'historical' || source === 'cached'
              ? bn.weather.retrievedAt(formatBnDateTime(snapshot.fetchedAt))
              : bn.weather.fetchedAt(formatBnDateTime(snapshot.fetchedAt))}
          </span>
          {snapshot.source === 'historical' && snapshot.asOfDate ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{bn.weather.source.historical(formatBnDate(snapshot.asOfDate))}</span>
            </>
          ) : null}
        </div>
      ) : null}

      {notes.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {notes.map((note) => (
            <li key={note} className="text-[11px] font-medium leading-relaxed text-slate-600">
              {note}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
        <p className="text-[9px] font-semibold leading-relaxed text-slate-400">{bn.weather.assumptionNote}</p>
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noreferrer"
          className="text-[9px] font-bold text-teal-700 underline-offset-2 hover:underline"
        >
          {bn.weather.attribution}
        </a>
      </div>
    </section>
  );
}