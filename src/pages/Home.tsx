import { Link } from 'react-router-dom';
import type { ConditionId } from '../engine/types';
import { bn, conditionCopy, formatBnNumber } from '../i18n/bn';

const CONDITION_IDS: readonly ConditionId[] = ['dengue', 'dehydration', 'skin_infection'];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-2 pt-5">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-800 via-teal-700 to-cyan-800 p-5 text-white shadow-lift">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-4 left-0 h-36 w-full text-white/10"
          viewBox="0 0 400 140"
          fill="none"
        >
          <path d="M0 82C55 42 120 122 190 80C260 38 314 106 400 58V140H0V82Z" fill="currentColor" />
          <path d="M0 106C70 70 126 126 205 92C276 62 330 118 400 88V140H0V106Z" fill="currentColor" opacity="0.7" />
        </svg>
        <div aria-hidden="true" className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold tracking-wide text-teal-50 backdrop-blur">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            {bn.home.kicker}
          </span>
          <h1 className="mt-3 max-w-[19rem] text-[32px] font-black leading-[1.18] tracking-tight">
            {bn.home.title}
          </h1>
          <p className="mt-2.5 max-w-sm text-[13px] font-medium leading-relaxed text-teal-50/90">
            {bn.home.subtitle}
          </p>
          <Link
            to="/symptoms"
            className="mt-5 flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-[15px] font-black text-teal-900 shadow-lg transition hover:bg-teal-50 active:scale-[0.99]"
          >
            <span className="flex items-center gap-2.5">
              <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-xl bg-teal-100 text-lg">
                {bn.appEmoji}
              </span>
              {bn.home.cta}
            </span>
            <span aria-hidden="true" className="text-xl text-teal-700">→</span>
          </Link>
          <p className="mt-3 flex items-start gap-1.5 text-[10px] font-semibold leading-relaxed text-teal-100/90">
            <span aria-hidden="true" className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300" />
            {bn.home.offlineNote}
          </p>
        </div>
      </section>

      <section aria-labelledby="how-it-works" className="mt-7">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="how-it-works" className="text-lg font-black text-ink">
            {bn.home.stepsTitle}
          </h2>
          <span className="text-[10px] font-bold text-teal-700">{bn.home.stepsBadge}</span>
        </div>
        <ol className="mt-3 space-y-2.5">
          {bn.home.steps.map((step, index) => (
            <li key={step.title} className="surface-card flex items-center gap-3 p-3.5">
              <span
                aria-hidden="true"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-teal-50 text-xl"
              >
                {step.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-teal-600">
                    {formatBnNumber(index + 1, 0)}
                  </span>
                  <h3 className="text-sm font-black text-ink">{step.title}</h3>
                </div>
                <p className="mt-0.5 text-[12px] font-medium leading-relaxed text-slate-500">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="risks-covered" className="mt-7">
        <h2 id="risks-covered" className="text-lg font-black text-ink">{bn.home.risksTitle}</h2>
        <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-500">{bn.home.risksBody}</p>
        <div className="mt-3 grid gap-2.5">
          {CONDITION_IDS.map((conditionId) => {
            const condition = conditionCopy[conditionId];
            return (
              <div key={conditionId} className="surface-card flex items-center gap-3 p-3.5">
                <span aria-hidden="true" className="text-2xl leading-none">
                  {condition.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-ink">{condition.name}</h3>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500">{condition.short}</p>
                </div>
                <span aria-hidden="true" className="text-teal-400">›</span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-6 rounded-2xl border border-teal-700/15 bg-teal-50/70 p-4">
        <p className="text-[11px] font-bold leading-relaxed text-teal-950">{bn.home.conditionsTitle}</p>
        <p className="mt-1 text-[11px] font-medium leading-relaxed text-teal-900/70">{bn.home.risksBody}</p>
      </div>
    </div>
  );
}
