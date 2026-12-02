import { useEffect } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';

const createPinIcon = (color = '#141414') =>
  L.divIcon({
    className: 'cc-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#FFCA20;border:3px solid ${color};box-shadow:0 4px 12px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:${color};"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

const pinIcon = createPinIcon('#141414');

const RecenterMap = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      map.setView([lat, lng], map.getZoom(), { animate: true });
    }
  }, [lat, lng, map]);
  return null;
};

const ClickHandler = ({ onChange }) => {
  useMapEvents({
    click(e) {
      onChange({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    },
  });
  return null;
};

export const LocationMapPicker = ({ lat, lng, radiusKm = 0, onChange, height = '240px' }) => {
  const safeLat = Number.isFinite(Number(lat)) ? Number(lat) : 28.6139;
  const safeLng = Number.isFinite(Number(lng)) ? Number(lng) : 77.209;

  return (
    <div
      className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-700"
      style={{ height }}
    >
      <MapContainer
        center={[safeLat, safeLng]}
        zoom={13}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap lat={safeLat} lng={safeLng} />
        <ClickHandler onChange={onChange} />
        <Marker
          position={[safeLat, safeLng]}
          icon={pinIcon}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const pos = e.target.getLatLng();
              onChange({
                lat: Number(pos.lat.toFixed(6)),
                lng: Number(pos.lng.toFixed(6)),
              });
            },
          }}
        />
        {radiusKm > 0 && (
          <Circle
            center={[safeLat, safeLng]}
            radius={radiusKm * 1000}
            pathOptions={{ color: '#CA8A04', fillColor: '#FFCA20', fillOpacity: 0.14 }}
          />
        )}
      </MapContainer>
    </div>
  );
};
