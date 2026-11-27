// Nearby hospitals from OpenStreetMap through the Overpass API (free, no key).
// Results are cached per ~1 km area for an hour; set OVERPASS_URL for a private server.
import { distanceFrom } from "./geo.js";

// Public servers are tried in turn, so one being down does not empty the list.
const SERVERS = (process.env.OVERPASS_URL || "https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter")
  .split(",").map((url) => url.trim().replace(/\/+$/, "")).filter(Boolean);
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_LIMIT = 500;
const cache = new Map();

const phoneOf = (tags) => String(tags.phone || tags["contact:phone"] || tags["emergency:phone"] || "").split(";")[0].trim();
const addressOf = (tags) =>
  [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"], tags["addr:city"]].filter(Boolean).join(", ");

// Hospitals within `radiusKm` of a point, nearest first. Never throws: returns [] when the service is down.
export const nearbyHospitals = async ({ latitude, longitude }, radiusKm = 10) => {
  const key = `${latitude.toFixed(2)},${longitude.toFixed(2)},${radiusKm}`;
  const hit = cache.get(key);
  let places = hit && hit.expiresAt > Date.now() ? hit.places : null;

  if (!places) {
    const query = `[out:json][timeout:15];(nwr["amenity"="hospital"](around:${radiusKm * 1000},${latitude},${longitude}););out center tags 60;`;
    try {
      let body = null;
      let lastError = null;
      for (const server of SERVERS) {
        try {
          const response = await fetch(server, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "HealthSaathi/1.0" },
            body: new URLSearchParams({ data: query }),
            signal: AbortSignal.timeout(10_000),
          });
          if (!response.ok) throw new Error(`${server} answered ${response.status}`);
          body = await response.json();
          break;
        } catch (error) {
          lastError = error;
        }
      }
      if (!body) throw lastError ?? new Error("no server answered");
      places = (body.elements ?? [])
        .map((element) => {
          const tags = element.tags ?? {};
          const lat = element.lat ?? element.center?.lat;
          const lon = element.lon ?? element.center?.lon;
          if (!tags.name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
          return {
            id: `${element.type}/${element.id}`,
            name: tags.name,
            latitude: lat,
            longitude: lon,
            address: addressOf(tags),
            phone: phoneOf(tags),
            emergency: tags.emergency === "yes",
            type: tags["healthcare:speciality"] || tags.operator_type || "",
          };
        })
        .filter(Boolean);
    } catch (error) {
      console.error("Hospital lookup failed:", error.message);
      return [];
    }
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(key, { places, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  return places
    .map((place) => ({ ...place, distance: distanceFrom({ latitude, longitude }, place) }))
    .sort((first, second) => Number(second.emergency) - Number(first.emergency) || first.distance - second.distance)
    .slice(0, 25);
};
