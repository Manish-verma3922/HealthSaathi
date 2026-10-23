import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const markerStyles = {
  store: { emoji: "🏪", background: "#0f766e" },
  home: { emoji: "🏠", background: "#2563eb" },
  station: { emoji: "🚉", background: "#7c3aed" },
  rider: { emoji: "🛵", background: "#ea580c" },
  you: { emoji: "📍", background: "#dc2626" },
};

const iconCache = new Map();
// Emoji pins avoid Leaflet's default image markers, whose asset paths break under bundlers.
const iconFor = (kind) => {
  if (!iconCache.has(kind)) {
    const style = markerStyles[kind] ?? markerStyles.you;
    iconCache.set(kind, L.divIcon({
      className: "",
      html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:${style.background};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);font-size:18px">${style.emoji}</div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      popupAnchor: [0, -18],
    }));
  }
  return iconCache.get(kind);
};

const isPoint = (marker) => Number.isFinite(marker?.latitude) && Number.isFinite(marker?.longitude);

// Re-frames the map when the set of things shown changes, not on every position update.
const FitToContent = ({ points, frameKey }) => {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 14);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- frameKey captures what should trigger a re-frame
  }, [map, frameKey]);
  return null;
};

// markers: [{ id, kind: "store" | "home" | "station" | "rider" | "you", latitude, longitude, label }]
// route:   [[latitude, longitude], ...] drawn as the path still to travel.
const MapView = ({ markers = [], route = null, className = "h-80" }) => {
  const shown = markers.filter(isPoint);
  const points = useMemo(
    () => [
      ...shown.map((marker) => [marker.latitude, marker.longitude]),
      ...(route ?? []),
    ],
    [shown, route],
  );
  const frameKey = shown.map((marker) => `${marker.kind}:${marker.id}`).join("|") + `|route:${Boolean(route?.length)}`;

  if (!points.length) return null;

  return (
    <div className={`relative z-0 overflow-hidden rounded-2xl border border-slate-200 ${className}`}>
      <MapContainer center={points[0]} zoom={13} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {route?.length > 1 && (
          <Polyline positions={route} pathOptions={{ color: "#2563eb", weight: 5, opacity: 0.85 }} />
        )}
        {shown.map((marker) => (
          <Marker key={`${marker.kind}:${marker.id}`} position={[marker.latitude, marker.longitude]} icon={iconFor(marker.kind)}>
            {marker.label && <Popup>{marker.label}</Popup>}
          </Marker>
        ))}
        <FitToContent points={points} frameKey={frameKey} />
      </MapContainer>
    </div>
  );
};

export default MapView;
