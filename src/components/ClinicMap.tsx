import { CircleMarker, MapContainer, Tooltip } from 'react-leaflet';
import type { ClinicWithDistance, GeoPoint } from '../lib/geo';
import { bn, formatBnNumber } from '../i18n/bn';

interface ClinicMapProps {
  readonly clinics: readonly ClinicWithDistance[];
  readonly point: GeoPoint;
}

export default function ClinicMap({ clinics, point }: ClinicMapProps) {
  const center: [number, number] = [point.lat, point.lng];

  return (
    <div
      role="img"
      aria-label={bn.result.mapA11y}
      className="h-44 w-full overflow-hidden rounded-2xl border border-teal-900/10 bg-[#e4f3ed]"
    >
      <MapContainer
        key={`${point.lat}-${point.lng}`}
        center={center}
        zoom={9}
        className="h-full w-full"
        zoomControl={false}
        attributionControl={false}
        dragging={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        boxZoom={false}
        keyboard={false}
      >
        {clinics.map((clinic, index) => (
          <CircleMarker
            key={clinic.id}
            center={[clinic.lat, clinic.lng]}
            radius={11}
            pathOptions={{ color: '#134e4a', fillColor: '#0f766e', fillOpacity: 1, weight: 2 }}
          >
            <Tooltip
              permanent
              direction="center"
              className="clinic-map-marker-label"
              opacity={1}
            >
              {formatBnNumber(index + 1, 0)}
            </Tooltip>
          </CircleMarker>
        ))}
        <CircleMarker
          center={center}
          radius={15}
          pathOptions={{
            color: '#0284c7',
            fillColor: '#0ea5e9',
            fillOpacity: 0.12,
            weight: 3,
            dashArray: '4 3',
          }}
        >
          <Tooltip>{bn.result.yourLocation}</Tooltip>
        </CircleMarker>
      </MapContainer>
    </div>
  );
}
