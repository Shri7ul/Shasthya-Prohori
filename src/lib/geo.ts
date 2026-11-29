export type DistrictId = 'sylhet' | 'sunamganj' | 'dhaka';

export const DISTRICT_IDS: readonly DistrictId[] = ['sylhet', 'sunamganj', 'dhaka'];

export interface GeoPoint {
  readonly lat: number;
  readonly lng: number;
}

export interface Upazila extends GeoPoint {
  readonly id: string;
  readonly district: DistrictId;
  readonly nameBn: string;
}

export type ClinicType = 'hospital' | 'clinic' | 'pharmacy';
export type StockStatus = 'in_stock' | 'low' | 'out';
export type MedicineKey = 'ors' | 'iv_saline' | 'paracetamol' | 'antibiotic';

export interface Clinic extends GeoPoint {
  readonly id: string;
  readonly name: string;
  readonly type: ClinicType;
  readonly district: DistrictId;
  readonly meds: Record<MedicineKey, StockStatus>;
  readonly updatedAt: string;
  readonly seed: true;
}

export interface ClinicWithDistance extends Clinic {
  readonly distanceKm: number;
}

export interface UpazilaWithDistance extends Upazila {
  readonly distanceKm: number;
}

const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Great-circle distance in kilometres. Pure and offline-safe. */
export function haversine(a: GeoPoint, b: GeoPoint): number {
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const deltaLat = toRadians(b.lat - a.lat);
  const deltaLng = toRadians(b.lng - a.lng);
  const sinLat = Math.sin(deltaLat / 2);
  const sinLng = Math.sin(deltaLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function nearestClinics(
  clinics: readonly Clinic[],
  point: GeoPoint,
  limit = 3,
): ClinicWithDistance[] {
  return clinics
    .map((clinic) => ({ ...clinic, distanceKm: haversine(point, clinic) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, Math.max(0, limit));
}

export function nearestUpazila(
  upazilas: readonly Upazila[],
  point: GeoPoint,
): UpazilaWithDistance | null {
  const ranked = upazilas
    .map((upazila) => ({ ...upazila, distanceKm: haversine(point, upazila) }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
  return ranked[0] ?? null;
}
