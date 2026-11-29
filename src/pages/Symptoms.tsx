import { Link, useNavigate } from 'react-router-dom';
import IconPicker from '../components/IconPicker';
import StepIndicator from '../components/StepIndicator';
import { bn } from '../i18n/bn';
import { useSentinel } from '../lib/flow';

export default function Symptoms() {
  const { state, toggleSymptom } = useSentinel();
  const navigate = useNavigate();
  const count = state.symptoms.length;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-2 pt-5">
      <StepIndicator current={0} />

      <Link
        to="/"
        className="mb-3 inline-flex min-h-[36px] items-center gap-1 text-xs font-bold text-teal-800"
      >
        <span aria-hidden="true">←</span>
        {bn.nav.back}
      </Link>

      <header>
        <p className="eyebrow">{bn.progress.symptoms}</p>
        <h1 className="mt-1 text-[28px] font-black leading-tight text-ink">{bn.symptomsPage.title}</h1>
        <p className="mt-2 text-[13px] font-semibold leading-relaxed text-slate-600">{bn.symptomsPage.subtitle}</p>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled
          className="flex min-h-[58px] items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-3 py-2 text-left"
        >
          <span aria-hidden="true" className="text-xl opacity-60">{bn.symptomsPage.voiceEmoji}</span>
          <span className="min-w-0">
            <span className="block text-[11px] font-bold text-slate-500">{bn.symptomsPage.voiceSoon}</span>
            <span className="mt-0.5 inline-block rounded-full bg-slate-200 px-1.5 py-0.5 text-[8px] font-black text-slate-500">
              {bn.symptomsPage.comingSoon}
            </span>
          </span>
        </button>
        <button
          type="button"
          disabled
          className="flex min-h-[58px] items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-3 py-2 text-left"
        >
          <span aria-hidden="true" className="text-xl opacity-60">{bn.symptomsPage.photoEmoji}</span>
          <span className="min-w-0">
            <span className="block text-[11px] font-bold text-slate-500">{bn.symptomsPage.photoSoon}</span>
            <span className="mt-0.5 inline-block rounded-full bg-slate-200 px-1.5 py-0.5 text-[8px] font-black text-slate-500">
              {bn.symptomsPage.comingSoon}
            </span>
          </span>
        </button>
      </div>

      <div className="mt-5">
        <IconPicker selected={state.symptoms} onToggle={toggleSymptom} />
      </div>

      <p className="mt-5 rounded-xl border border-teal-700/10 bg-teal-50/70 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-teal-900">
        {bn.symptomsPage.zeroHint}
      </p>

      <div className="sticky bottom-0 z-20 -mx-4 mt-5 border-t border-teal-900/10 bg-canvas/95 px-4 pt-3 backdrop-blur safe-bottom">
        <p aria-live="polite" className="mb-2 text-[11px] font-bold text-teal-800">
          {bn.symptomsPage.selected(count)}
        </p>
        <button type="button" onClick={() => navigate('/location')} className="btn-primary">
          {bn.symptomsPage.next}
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}
