import type { ClinicWithDistance, GeoPoint, MedicineKey, StockStatus } from '../lib/geo';
import { bn, formatBnDateTime, formatBnNumber } from '../i18n/bn';
import ClinicMap from './ClinicMap';

interface ClinicListProps {
  readonly clinics: readonly ClinicWithDistance[];
  readonly userPoint: GeoPoint | null;
}

const MEDICINE_ORDER: readonly MedicineKey[] = ['ors', 'iv_saline', 'paracetamol', 'antibiotic'];

const stockStyle: Record<StockStatus, string> = {
  in_stock: 'border-emerald-200 bg-emerald-50 text-emerald-950',
  low: 'border-amber-200 bg-amber-50 text-amber-950',
  out: 'border-red-200 bg-red-50 text-red-950',
};

const stockDot: Record<StockStatus, string> = {
  in_stock: 'bg-emerald-500',
  low: 'bg-amber-500',
  out: 'bg-red-500',
};

export default function ClinicList({ clinics, userPoint }: ClinicListProps) {
  return (
    <section aria-labelledby="clinic-list-title">
      <div className="mb-3">
        <h2 id="clinic-list-title" className="text-lg font-black text-ink">
          {bn.result.clinicsTitle}
        </h2>
        <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-500">{bn.result.clinicsHint}</p>
      </div>

      {!userPoint ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-4 text-sm font-semibold text-slate-600">
          {bn.result.noLocation}
        </p>
      ) : clinics.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-4 text-sm font-semibold text-slate-600">
          {bn.result.clinicsEmpty}
        </p>
      ) : (
        <div className="space-y-3">
          <ClinicMap clinics={clinics} point={userPoint} />
          <div className="-mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-bold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-teal-700" />
              {bn.result.mapClinicLegend}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              {bn.result.mapUserLegend}
            </span>
          </div>
          <p className="text-[10px] font-semibold text-slate-400">{bn.result.mapHint}</p>
          {clinics.map((clinic, index) => (
            <article key={clinic.id} className="surface-card p-4">
              <div className="flex items-start gap-2.5">
                <span aria-hidden="true" className="text-2xl leading-none">
                  {bn.result.clinicTypeEmoji[clinic.type]}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-black leading-snug text-ink">
                        <span className="mr-1 text-teal-700">{formatBnNumber(index + 1, 0)}.</span>
                        {clinic.name}
                      </h3>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                        <span>{bn.result.clinicTypes[clinic.type]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{bn.result.distance(formatBnNumber(clinic.distanceKm, 1))}</span>
                      </p>
                    </div>
                    {clinic.seed ? (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[9px] font-black uppercase tracking-wide text-slate-500">
                        {bn.demoDataTag}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3">
                    <p className="mb-1.5 text-[10px] font-black uppercase tracking-wide text-slate-400">
                      {bn.result.stockTitle}
                    </p>
                    <ul className="flex flex-wrap gap-1.5">
                      {MEDICINE_ORDER.map((medicine) => {
                        const status = clinic.meds[medicine];
                        return (
                          <li
                            key={medicine}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${stockStyle[status]}`}
                          >
                            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${stockDot[status]}`} />
                            <span>{bn.result.medicines[medicine]}</span>
                            <span className="opacity-60">:</span>
                            <span>{bn.result.stock[status]}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <p className="mt-2.5 text-[10px] font-semibold text-slate-400">
                    {bn.result.updated(formatBnDateTime(clinic.updatedAt))}
                  </p>
                </div>
              </div>
            </article>
          ))}
          <p className="text-[10px] font-semibold text-slate-400">{bn.result.demoStockNote}</p>
        </div>
      )}
    </section>
  );
}
