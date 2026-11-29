import { bn } from '../i18n/bn';

const STEPS = [
  { label: bn.progress.symptoms },
  { label: bn.progress.location },
  { label: bn.progress.result },
] as const;

export default function StepIndicator({ current }: { readonly current: 0 | 1 | 2 }) {
  return (
    <nav aria-label={bn.progress.label} className="mb-5">
      <ol className="grid grid-cols-3 gap-1.5">
        {STEPS.map((step, index) => {
          const isDone = index < current;
          const isCurrent = index === current;
          const stateClass = isCurrent
            ? 'border-teal-700 bg-teal-700 text-white shadow-sm'
            : isDone
              ? 'border-teal-700/25 bg-teal-50 text-teal-900'
              : 'border-slate-200 bg-white/70 text-slate-500';
          return (
            <li
              key={step.label}
              aria-current={isCurrent ? 'step' : undefined}
              className={`rounded-xl border px-2 py-2 text-center text-[11px] font-bold transition ${stateClass}`}
            >
              <span className="block text-[10px] font-semibold opacity-80">
                {bn.progress.stepOf(index + 1, STEPS.length)}
              </span>
              <span className="mt-0.5 block truncate">{step.label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
