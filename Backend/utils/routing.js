// Road routes through OSRM (free public demo server by default). Results are
// cached briefly and requests are spaced out; set OSRM_URL to a self-hosted or
// paid routing server before heavy production use.
import { distanceInKm } from "./geo.js";

const BASE_URL = (process.env.OSRM_URL || "https://router.project-osrm.org").replace(/\/+$/, "");
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_LIMIT = 1000;
const MIN_INTERVAL_MS = 300;
const AVERAGE_SPEED_KMH = 20;

const cache = new Map();
let queue = Promise.resolve();
let lastRequestAt = 0;

const throttled = (task) => {
  const run = queue.then(async () => {
    const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastRequestAt = Date.now();
    return task();
  });
  queue = run.catch(() => {});
  return run;
};

// Straight lines between the stops, used when the routing service is unavailable.
const straightRoute = (points) => {
  const distanceKm = points.slice(1).reduce((total, point, index) => total + distanceInKm(points[index], point), 0);
  return {
    coordinates: points.map(({ latitude, longitude }) => [latitude, longitude]),
    distanceKm: Number(distanceKm.toFixed(1)),
    durationMinutes: Math.max(1, Math.round((distanceKm / AVERAGE_SPEED_KMH) * 60)),
    isApproximate: true,
  };
};

// Points are { latitude, longitude } stops in travel order.
// Returns { coordinates: [[lat, lng], ...], distanceKm, durationMinutes, isApproximate }.
export const getRoute = async (points) => {
  const stops = points.filter((point) => Number.isFinite(point?.latitude) && Number.isFinite(point?.longitude));
  if (stops.length < 2) return null;

  // ~100 m rounding lets repeated polls share one lookup while a rider moves.
  const key = stops.map(({ latitude, longitude }) => `${latitude.toFixed(3)},${longitude.toFixed(3)}`).join(";");
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.route;

  let route;
  try {
    const path = stops.map(({ latitude, longitude }) => `${longitude},${latitude}`).join(";");
    const response = await throttled(() =>
      fetch(`${BASE_URL}/route/v1/driving/${path}?overview=full&geometries=geojson`, {
        headers: { "User-Agent": "HealthSaathi/1.0" },
        signal: AbortSignal.timeout(8000),
      }));
    const body = await response.json();
    const best = body.routes?.[0];
    if (!response.ok || body.code !== "Ok" || !best) throw new Error(body.message || `status ${response.status}`);
    route = {
      coordinates: best.geometry.coordinates.map(([longitude, latitude]) => [latitude, longitude]),
      distanceKm: Number((best.distance / 1000).toFixed(1)),
      durationMinutes: Math.max(1, Math.round(best.duration / 60)),
      isApproximate: false,
    };
  } catch (error) {
    console.error("Routing failed, using straight lines:", error.message);
    route = straightRoute(stops);
  }

  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  cache.set(key, { route, expiresAt: Date.now() + CACHE_TTL_MS });
  return route;
};
