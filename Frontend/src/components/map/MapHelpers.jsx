import { useEffect } from "react";
import { useMap } from "react-leaflet";

export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Leaflet measures its box once. Inside a dialog, a tab or a section that opens later
// that box can still be 0 px wide, which leaves grey tiles. This re-measures whenever
// the container's size changes.
export const KeepSized = () => {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    const refresh = () => map.invalidateSize();
    const timer = setTimeout(refresh, 150);
    if (typeof ResizeObserver === "undefined") return () => clearTimeout(timer);
    const observer = new ResizeObserver(refresh);
    observer.observe(container);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [map]);
  return null;
};

// Brings a pin into view when it is set from outside the map (GPS arriving late,
// a hospital picked from a list) and would otherwise sit off-screen.
export const FollowPoint = ({ point }) => {
  const map = useMap();
  const latitude = point?.latitude;
  const longitude = point?.longitude;
  useEffect(() => {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    if (!map.getBounds().pad(-0.1).contains([latitude, longitude])) {
      map.setView([latitude, longitude], Math.max(map.getZoom(), 15));
    }
  }, [map, latitude, longitude]);
  return null;
};
