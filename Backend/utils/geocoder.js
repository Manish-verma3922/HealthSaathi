// Address lookup through OpenStreetMap Nominatim (free, no API key).
// The public server allows at most one request per second and asks for an
// identifying User-Agent and caching, so every call is queued and cached here.
// To move to a paid provider later, replace the two exported functions only.

const BASE_URL = (process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org").replace(/\/+$/, "");
const USER_AGENT = `HealthSaathi/1.0 (${process.env.GEOCODER_CONTACT || "local development"})`;
const MIN_INTERVAL_MS = 1100;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_LIMIT = 2000;

const cache = new Map();
let queue = Promise.resolve();
let lastRequestAt = 0;

const fromCache = (key) => {
  const entry = cache.get(key);
  if (!entry || entry.expiresAt < Date.now()) return undefined;
  return entry.value;
};

const toCache = (key, value) => {
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
};

// Runs requests one at a time, at least MIN_INTERVAL_MS apart.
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

const request = async (path, params) => {
  const url = `${BASE_URL}${path}?${new URLSearchParams({ format: "jsonv2", addressdetails: "1", "accept-language": "en", ...params })}`;
  const response = await throttled(() =>
    fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(8000) }));
  if (!response.ok) throw new Error(`Geocoder responded with ${response.status}`);
  return response.json();
};

const toPlace = (result) => {
  const address = result.address || {};
  const area = address.suburb || address.neighbourhood || address.quarter || address.road || "";
  const city = address.city || address.town || address.village || address.county || address.state_district || "";
  const label = [area, city].filter((part, index, parts) => part && parts.indexOf(part) === index).join(", ");
  return {
    label: [label || result.display_name?.split(",")[0], address.postcode].filter(Boolean).join(" "),
    area,
    city,
    state: address.state || "",
    postcode: address.postcode || "",
    displayName: result.display_name || "",
    latitude: Number(result.lat),
    longitude: Number(result.lon),
  };
};

// Coordinates → place, or null when nothing is known there.
export const reverseGeocode = async ({ latitude, longitude }) => {
  // ~100 m rounding lets nearby visitors share one cached lookup.
  const key = `r:${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const cached = fromCache(key);
  if (cached !== undefined) return cached;
  const result = await request("/reverse", { lat: String(latitude), lon: String(longitude), zoom: "16" });
  const place = result?.error ? null : toPlace(result);
  toCache(key, place);
  return place;
};

// Pincode, area or city text → up to five places in India.
export const searchPlaces = async (query) => {
  const key = `s:${query.toLowerCase()}`;
  const cached = fromCache(key);
  if (cached !== undefined) return cached;
  const results = await request("/search", { q: query, countrycodes: "in", limit: "5" });
  const places = Array.isArray(results) ? results.map(toPlace) : [];
  toCache(key, places);
  return places;
};
