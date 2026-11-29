import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import StepIndicator from '../components/StepIndicator';
import { upazilas } from '../data';
import { bn, districtCopy, formatBnNumber } from '../i18n/bn';
import { useSentinel } from '../lib/flow';
import { DISTRICT_IDS, nearestUpazila, type DistrictId } from '../lib/geo';

const MAX_DEMO_DISTANCE_KM = 120;

interface GeoMessage {
  readonly tone: 'success' | 'error';
  readonly text: string;
}

export default function Location() {
  const { state, selectedUpazila, setDistrict, setUpazila } = useSentinel();
  const navigate = useNavigate();
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<GeoMessage | null>(null);

  const availableUpazilas = upazilas.filter((item) => item.district === state.districtId);
  const selectedDistrictName = state.districtId ? districtCopy[state.districtId].name : null;

  const handleDistrictChange = (value: string): void => {
    setGeoMessage(null);
    if ((DISTRICT_IDS as readonly string[]).includes(value)) {
      setDistrict(value as DistrictId);
    }
  };

  const handleUpazilaChange = (value: string): void => {
    setGeoMessage(null);
    if (value) setUpazila(value);
  };

  const handleUseLocation = (): void => {
    setGeoMessage(null);
    if (!('geolocation' in navigator)) {
      setGeoMessage({ tone: 'error', text: bn.locationPage.locationUnsupported });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        const nearest = nearestUpazila(upazilas, point);
        if (!nearest || nearest.distanceKm > MAX_DEMO_DISTANCE_KM) {
          setGeoMessage({ tone: 'error', text: bn.locationPage.locationOutOfRange });
          return;
        }
        setDistrict(nearest.district);
        setUpazila(nearest.id);
        setGeoMessage({
          tone: 'success',
          text: bn.locationPage.locationSuccess(nearest.nameBn, formatBnNumber(nearest.distanceKm, 1)),
        });
      },
      (error) => {
        setLocating(false);
        const text = error.code === 1 ? bn.locationPage.locationDenied : bn.locationPage.locationError;
        setGeoMessage({ tone: 'error', text });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-2 pt-5">
      <StepIndicator current={1} />

      <Link
        to="/symptoms"
        className="mb-3 inline-flex min-h-[36px] items-center gap-1 text-xs font-bold text-teal-800"
      >
        <span aria-hidden="true">←</span>
        {bn.nav.back}
      </Link>

      <header>
        <p className="eyebrow">{bn.progress.location}</p>
        <h1 className="mt-1 text-[28px] font-black leading-tight text-ink">{bn.locationPage.title}</h1>
        <p className="mt-2 text-[13px] font-semibold leading-relaxed text-slate-600">{bn.locationPage.subtitle}</p>
      </header>

      <div className="surface-card mt-5 space-y-4 p-4">
        <div>
          <label htmlFor="district" className="mb-1.5 block text-xs font-black text-ink">
            {bn.locationPage.districtLabel}
          </label>
          <div className="relative">
            <select
              id="district"
              value={state.districtId ?? ''}
              onChange={(event) => handleDistrictChange(event.target.value)}
              className="min-h-[54px] w-full appearance-none rounded-2xl border-2 border-teal-900/15 bg-white px-3.5 pr-10 text-sm font-bold text-ink shadow-sm transition focus:border-teal-600 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">{bn.locationPage.districtPlaceholder}</option>
              {DISTRICT_IDS.map((districtId) => (
                <option key={districtId} value={districtId}>
                  {districtCopy[districtId].name}
                </option>
              ))}
            </select>
            <span aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
              ▾
            </span>
          </div>
          <p className="mt-1.5 text-[10px] font-semibold leading-relaxed text-slate-400">
            {bn.locationPage.districtHelp}
          </p>
        </div>

        <div>
          <label htmlFor="upazila" className="mb-1.5 block text-xs font-black text-ink">
            {bn.locationPage.upazilaLabel}
          </label>
          <div className="relative">
            <select
              id="upazila"
              value={state.upazilaId ?? ''}
              onChange={(event) => handleUpazilaChange(event.target.value)}
              disabled={!state.districtId}
              className="min-h-[54px] w-full appearance-none rounded-2xl border-2 border-teal-900/15 bg-white px-3.5 pr-10 text-sm font-bold text-ink shadow-sm transition focus:border-teal-600 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">{bn.locationPage.upazilaPlaceholder}</option>
              {availableUpazilas.map((upazila) => (
                <option key={upazila.id} value={upazila.id}>
                  {upazila.nameBn}
                </option>
              ))}
            </select>
            <span aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
              ▾
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleUseLocation}
          disabled={locating}
          className="flex min-h-[58px] w-full items-center gap-3 rounded-2xl border-2 border-dashed border-teal-600/35 bg-teal-50/60 px-3.5 py-2.5 text-left transition hover:border-teal-600/60 hover:bg-teal-50 disabled:opacity-70"
        >
          <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-lg shadow-sm">
            📍
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-black text-teal-950">
              {locating ? bn.locationPage.locating : bn.locationPage.useLocation}
            </span>
            <span className="mt-0.5 block text-[10px] font-semibold leading-relaxed text-teal-900/65">
              {bn.locationPage.locationPrivacy}
            </span>
          </span>
        </button>

        {geoMessage ? (
          <p
            role={geoMessage.tone === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border px-3 py-2.5 text-[11px] font-bold leading-relaxed ${
              geoMessage.tone === 'error'
                ? 'border-amber-300 bg-amber-50 text-amber-950'
                : 'border-emerald-300 bg-emerald-50 text-emerald-950'
            }`}
          >
            {geoMessage.text}
          </p>
        ) : null}

        {selectedUpazila && selectedDistrictName ? (
          <div className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
            <span aria-hidden="true" className="text-sm">✅</span>
            <p className="text-[11px] font-bold leading-relaxed text-slate-700">
              {bn.result.areaLine(selectedDistrictName, selectedUpazila.nameBn)}
            </p>
          </div>
        ) : null}
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 mt-5 border-t border-teal-900/10 bg-canvas/95 px-4 pt-3 backdrop-blur safe-bottom">
        {!state.upazilaId ? (
          <p className="mb-2 text-[11px] font-bold text-amber-800">{bn.locationPage.missingUpazila}</p>
        ) : null}
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Link to="/symptoms" className="btn-secondary min-h-[54px] px-4">
            {bn.nav.back}
          </Link>
          <button
            type="button"
            disabled={!state.upazilaId}
            onClick={() => navigate('/result')}
            className="btn-primary"
          >
            {bn.locationPage.next}
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>
  );
}
