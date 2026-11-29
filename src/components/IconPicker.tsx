import { SYMPTOM_IDS, type SymptomId } from '../engine/types';
import { bn, symptomCopy, symptomGroups } from '../i18n/bn';

interface IconPickerProps {
  readonly selected: readonly SymptomId[];
  readonly onToggle: (symptom: SymptomId) => void;
}

export default function IconPicker({ selected, onToggle }: IconPickerProps) {
  const selectedSet = new Set(selected);

  return (
    <div className="space-y-6">
      {symptomGroups.map((group) => {
        const items = SYMPTOM_IDS.filter((id) => symptomCopy[id].group === group.id);
        return (
          <section key={group.id} aria-labelledby={`symptom-group-${group.id}`}>
            <h2
              id={`symptom-group-${group.id}`}
              className="mb-2.5 flex items-center gap-2 text-sm font-bold text-teal-950"
            >
              <span aria-hidden="true" className="text-lg">
                {group.emoji}
              </span>
              {group.label}
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {items.map((symptom) => {
                const copy = symptomCopy[symptom];
                const isSelected = selectedSet.has(symptom);
                const cardClass = isSelected
                  ? 'border-teal-600 bg-teal-50 shadow-soft'
                  : 'border-teal-900/10 bg-white shadow-sm hover:border-teal-600/40 hover:bg-teal-50/40';
                const checkClass = isSelected
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-300 bg-white text-transparent';
                return (
                  <button
                    key={symptom}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={bn.symptomsPage.itemA11y(copy.label, isSelected)}
                    onClick={() => onToggle(symptom)}
                    className={`relative flex min-h-[116px] flex-col items-start justify-between rounded-2xl border-2 p-3 text-left transition active:scale-[0.985] ${cardClass}`}
                  >
                    <span aria-hidden="true" className="text-[32px] leading-none">
                      {copy.emoji}
                    </span>
                    <span className="pr-5 text-[13px] font-bold leading-snug text-ink">{copy.label}</span>
                    <span
                      aria-hidden="true"
                      className={`absolute right-2.5 top-2.5 grid h-5 w-5 place-items-center rounded-full border text-[11px] font-black ${checkClass}`}
                    >
                      ✓
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
