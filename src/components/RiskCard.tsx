import type { DangerSignId } from '../engine/rules.config';
import type { ConditionAssessment, RiskLevel } from '../engine/types';
import { bn, conditionCopy, dangerSignCopy, formatBnNumber, riskLevels } from '../i18n/bn';

interface RiskCardProps {
  readonly overall: RiskLevel;
  readonly conditions: readonly ConditionAssessment[];
  readonly dangerSigns: readonly string[];
  readonly scenarioLabel: string;
}

const overallPalette: Record<
  RiskLevel,
  { readonly panel: string; readonly badge: string; readonly text: string; readonly subtext: string }
> = {
  low: {
    panel: 'border-emerald-300 bg-emerald-50',
    badge: 'bg-emerald-700 text-white',
    text: 'text-emerald-950',
    subtext: 'text-emerald-900/80',
  },
  medium: {
    panel: 'border-amber-300 bg-amber-50',
    badge: 'bg-amber-600 text-white',
    text: 'text-amber-950',
    subtext: 'text-amber-900/80',
  },
  high: {
    panel: 'border-red-300 bg-red-50',
    badge: 'bg-red-700 text-white',
    text: 'text-red-950',
    subtext: 'text-red-900/80',
  },
};

const conditionBorder: Record<RiskLevel, string> = {
  low: 'border-emerald-200',
  medium: 'border-amber-300',
  high: 'border-red-300',
};

const levelBadge: Record<RiskLevel, string> = {
  low: 'bg-emerald-100 text-emerald-900',
  medium: 'bg-amber-200 text-amber-950',
  high: 'bg-red-100 text-red-950',
};

function dangerLabel(sign: string): string {
  return Object.prototype.hasOwnProperty.call(dangerSignCopy, sign)
    ? dangerSignCopy[sign as DangerSignId]
    : sign;
}

export default function RiskCard({ overall, conditions, dangerSigns, scenarioLabel }: RiskCardProps) {
  const palette = overallPalette[overall];
  const risk = riskLevels[overall];

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="overall-risk-title"
        className={`relative overflow-hidden rounded-3xl border-2 p-4 shadow-soft ${palette.panel}`}
      >
        <div
          aria-hidden="true"
          className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/40 blur-2xl"
        />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="text-[38px] leading-none">
                {risk.emoji}
              </span>
              <div>
                <p className={`text-[11px] font-bold tracking-[0.12em] ${palette.subtext}`}>
                  {bn.result.overall}
                </p>
                <h2 id="overall-risk-title" className={`mt-0.5 text-[26px] font-black leading-tight ${palette.text}`}>
                  {risk.headline}
                </h2>
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-black ${palette.badge}`}>
              {risk.label}
            </span>
          </div>
          <p className={`mt-3 text-sm font-semibold leading-relaxed ${palette.subtext}`}>{risk.summary}</p>
          <p className="mt-3 rounded-xl bg-white/60 px-3 py-2 text-[11px] font-semibold text-slate-600">
            {bn.result.contextLine(scenarioLabel)}
          </p>
        </div>
      </section>

      {dangerSigns.length > 0 ? (
        <section role="alert" className="rounded-2xl border-2 border-red-400 bg-red-50 p-4">
          <div className="flex items-start gap-2.5">
            <span aria-hidden="true" className="text-xl leading-none">
              {bn.result.dangerEmoji}
            </span>
            <div>
              <h2 className="text-base font-black text-red-950">{bn.result.dangerTitle}</h2>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-red-900/85">{bn.result.dangerBody}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {dangerSigns.map((sign) => (
                  <li
                    key={sign}
                    className="rounded-full border border-red-300 bg-white px-2.5 py-1 text-[11px] font-bold text-red-900"
                  >
                    {dangerLabel(sign)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="condition-risk-title">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 id="condition-risk-title" className="text-lg font-black text-ink">
              {bn.result.conditionTitle}
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-slate-500">{bn.result.conditionHint}</p>
          </div>
        </div>
        <div className="space-y-3">
          {conditions.map((condition) => {
            const copy = conditionCopy[condition.id];
            const level = riskLevels[condition.level];
            return (
              <article
                key={condition.id}
                className={`rounded-2xl border-2 bg-white p-3.5 shadow-sm ${conditionBorder[condition.level]}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <span aria-hidden="true" className="text-2xl leading-none">
                      {copy.emoji}
                    </span>
                    <div>
                      <h3 className="text-[15px] font-black leading-tight text-ink">{copy.name}</h3>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-500">{copy.short}</p>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ${levelBadge[condition.level]}`}>
                    {level.emoji} {level.label}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {bn.result.scoreLabel}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-black text-slate-700">
                    {formatBnNumber(condition.score)}
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {condition.reasonsBn.map((reason) => (
                    <li key={reason} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-slate-600">
                      <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
