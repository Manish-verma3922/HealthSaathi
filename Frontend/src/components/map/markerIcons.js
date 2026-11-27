import L from "leaflet";

const markerStyles = {
  store: { emoji: "🏪", background: "#0f766e" },
  home: { emoji: "🏠", background: "#2563eb" },
  station: { emoji: "🚉", background: "#7c3aed" },
  rider: { emoji: "🛵", background: "#ea580c" },
  you: { emoji: "📍", background: "#dc2626" },
  ambulance: { emoji: "🚑", background: "#dc2626" },
  hospital: { emoji: "🏥", background: "#0f766e" },
  pickup: { emoji: "🧍", background: "#2563eb" },
};

const iconCache = new Map();
// Emoji pins avoid Leaflet's default image markers, whose asset paths break under bundlers.
export const iconFor = (kind) => {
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
