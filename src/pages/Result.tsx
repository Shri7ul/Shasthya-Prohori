import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ClinicList from '../components/ClinicList';
import RiskCard from '../components/RiskCard';
import StepIndicator from '../components/StepIndicator';
import WeatherCard from '../components/WeatherCard';
import { clinics } from '../data';
import { assessment } from '../engine/score';
import { bn, districtCopy, formatBnNumber } from '../i18n/bn';
import { useSentinel } from '../lib/flow';
import { nearestClinics } from '../lib/geo';
import { contextSourceLabel } from '../lib/sourceLabel';

export default function Result() {
  const { state, selectedUpazila, floodContext, weather, contextSource, resetFlow } = useSentinel();
  const navigate = useNavigate();

  const result = useMemo(
    () => assessment({ symptoms: state.symptoms, floodContext }),
    [state.symptoms, floodContext],
  );

  const nearbyClinics = useMemo(
    () => (selectedUpazila ? nearestClinics(clinics, selectedUpazila, 3) : []),
    [selectedUpazila],
  );

  const selectedDistrictName = state.districtId ? districtCopy[state.districtId].name : null;
  const scenarioLabel = bn.scenario.options[state.scenarioId].label;
  const contextLabel = contextSourceLabel(contextSource, weather, scenarioLabel);
  const weatherExplanation = useMemo(() => {
    const snapshot = weather.snapshot;
    if (!snapshot || !['live', 'historical', 'cached'].includes(contextSource)) return null;
    if (snapshot.context.basis !== 'river+rain') return null;
    const days = snapshot.context.daysSinceFloodPeak;
    if (days !== null) {
      const status = snapshot.context.floodActive
        ? bn.weather.riverStatus.flooding
        : bn.weather.riverStatus.receding(formatBnNumber(days, 0));
      return bn.result.weatherExplanation(formatBnNumber(days, 0), status);
    }
    if (snapshot.river.status === 'rising') return bn.result.weatherRising(bn.weather.riverStatus.rising);
    return null;
  }, [weather.snapshot, contextSource]);

  const handleRestart = (): void => {
    resetFlow();
    navigate('/');
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-2 pt-5">
      <StepIndicator current={2} />

      <header className="mb-4">
        <p className="eyebrow">{bn.progress.result}</p>
        <h1 className="mt-1 text-[28px] font-black leading-tight text-ink">{bn.result.title}</h1>
        {selectedUpazila && selectedDistrictName ? (
          <p className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-teal-700/15 bg-white/80 px-2.5 py-1 text-[10px] font-bold text-teal-900">
            <span aria-hidden="true">📍</span>
            {bn.result.areaLine(selectedDistrictName, selectedUpazila.nameBn)}
          </p>
        ) : null}
      </header>

      <WeatherCard
        weather={weather}
        source={contextSource}
        context={floodContext}
        scenarioLabel={scenarioLabel}
      />

      <RiskCard
        overall={result.overall}
        conditions={result.conditions}
        dangerSigns={result.dangerSigns}
        contextLabel={contextLabel}
      />

      <section aria-labelledby="why-title" className="surface-card mt-6 p-4">
        <h2 id="why-title" className="text-lg font-black text-ink">{bn.result.whyTitle}</h2>
        <p className="mt-1 text-[11px] font-semibold leading-relaxed text-slate-500">{bn.result.whyHint}</p>
        <ul className="mt-3 space-y-2">
          {weatherExplanation ? (
            <li className="flex items-start gap-2 text-[12px] font-medium leading-relaxed text-slate-700">
              <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
              <span>{weatherExplanation}</span>
            </li>
          ) : null}
          {result.explanationBn.map((line) => (
            <li key={line} className="flex items-start gap-2 text-[12px] font-medium leading-relaxed text-slate-700">
              <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="actions-title" className="mt-4 rounded-3xl bg-teal-800 p-4 text-white shadow-lift">
        <h2 id="actions-title" className="text-lg font-black">{bn.result.actionsTitle}</h2>
        <ol className="mt-3 space-y-2.5">
          {result.actionsBn.map((action, index) => (
            <li key={action} className="flex items-start gap-2.5 text-[13px] font-semibold leading-relaxed text-teal-50">
              <span
                aria-hidden="true"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-[10px] font-black text-white"
              >
                {formatBnNumber(index + 1, 0)}
              </span>
              <span>{action}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-6">
        <ClinicList clinics={nearbyClinics} userPoint={selectedUpazila} />
      </div>

      <div className="mt-7 grid gap-2">
        <Link to="/location" className="btn-secondary w-full">
          {bn.nav.editLocation}
        </Link>
        <button type="button" onClick={handleRestart} className="btn-secondary w-full">
          {bn.nav.restart}
        </button>
      </div>
    </div>
  );
}
