import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Circle, MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';

const createBadgePin = (bg = '#FFCA20', border = '#141414') =>
  L.divIcon({
    className: 'cc-radar-pin',
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:${bg};border:3px solid ${border};box-shadow:0 3px 10px rgba(0,0,0,0.28);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });

const centerIcon = createBadgePin('#141414', '#FFCA20');
const itemIcon = createBadgePin('#FFCA20', '#141414');

export const NearbyRadarMap = ({
  centerLat = 28.6139,
  centerLng = 77.209,
  radiusKm = 10,
  markers = [],
  height = '320px',
}) => {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-neutral-200 shadow-sm dark:border-neutral-800"
      style={{ height }}
    >
      <MapContainer
        center={[centerLat, centerLng]}
        zoom={12}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[centerLat, centerLng]} icon={centerIcon}>
          <Popup>Your Search Center</Popup>
        </Marker>
        <Circle
          center={[centerLat, centerLng]}
          radius={radiusKm * 1000}
          pathOptions={{ color: '#CA8A04', fillColor: '#FFCA20', fillOpacity: 0.1 }}
        />
        {markers.map((m) => (
          <Marker key={m.id} position={[m.lat, m.lng]} icon={itemIcon}>
            <Popup>
              <div className="min-w-[150px] text-xs">
                <strong className="block text-sm text-neutral-900">{m.title}</strong>
                {m.subtitle && <p className="mt-0.5 text-neutral-600">{m.subtitle}</p>}
                {m.meta && <p className="mt-1 font-semibold text-neutral-800">{m.meta}</p>}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};
