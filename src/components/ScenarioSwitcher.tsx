import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SCENARIO_IDS } from '../data';
import { bn } from '../i18n/bn';
import { useSentinel } from '../lib/flow';

export default function ScenarioSwitcher() {
  const { state, setScenario } = useSentinel();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const drawer = open
    ? createPortal(
        <div className="fixed inset-0 z-[100] flex items-end justify-center">
          <button
            type="button"
            aria-label={bn.scenario.close}
            className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative max-h-[86vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-teal-900/10 bg-white p-5 pb-8 shadow-2xl"
          >
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-200" aria-hidden="true" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">{bn.scenario.button}</p>
                <h2 id={titleId} className="mt-1 text-xl font-black text-ink">
                  {bn.scenario.title}
                </h2>
                <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-500">{bn.scenario.hint}</p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setOpen(false)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-xl text-slate-500 transition hover:bg-slate-50"
                aria-label={bn.scenario.close}
              >
                ×
              </button>
            </div>

            <div role="radiogroup" aria-labelledby={titleId} className="mt-4 space-y-2">
              {SCENARIO_IDS.map((scenarioId) => {
                const active = state.scenarioId === scenarioId;
                const copy = bn.scenario.options[scenarioId];
                const optionClass = active
                  ? 'border-teal-600 bg-teal-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50/40';
                const checkClass = active
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-300 bg-white text-transparent';
                const labelClass = active ? 'text-teal-950' : 'text-ink';
                return (
                  <button
                    key={scenarioId}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setScenario(scenarioId);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${optionClass}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-black ${checkClass}`}
                    >
                      ✓
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-bold ${labelClass}`}>
                        {copy.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] font-semibold text-slate-500">{copy.detail}</span>
                    </span>
                    {active ? (
                      <span className="rounded-full bg-teal-700 px-2 py-1 text-[9px] font-black text-white">
                        {bn.scenario.activeLabel}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-teal-700/20 bg-teal-700 px-2.5 text-[10px] font-black text-white shadow-sm transition hover:bg-teal-800"
      >
        <span aria-hidden="true" className="text-xs">
          {bn.scenario.emoji}
        </span>
        {bn.scenario.button}
      </button>
      {drawer}
    </>
  );
}
