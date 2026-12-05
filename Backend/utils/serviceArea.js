import ServiceArea from "../models/ServiceArea.js";
import { distanceInKm } from "./geo.js";

const CACHE_MS = 60 * 1000;
let cached = { areas: [], blocked: [], loadedAt: 0 };

const loadAreas = async () => {
  if (Date.now() - cached.loadedAt > CACHE_MS) {
    const all = await ServiceArea.find({ $or: [{ isActive: true }, { isBlocked: true }] }).sort({ name: 1 }).lean();
    cached = {
      areas: all.filter((area) => area.isActive && !area.isBlocked),
      blocked: all.filter((area) => area.isBlocked),
      loadedAt: Date.now(),
    };
  }
  return cached;
};

// Areas that are open for service (active and not blocked).
export const getActiveAreas = async () => (await loadAreas()).areas;

// Test helper and admin hook: forget cached areas after they change.
export const clearServiceAreaCache = () => {
  cached = { areas: [], blocked: [], loadedAt: 0 };
};

// The closest active area whose circle contains the point, or null.
// A point inside any blocked area is never served.
export const findServiceArea = async (point) => {
  if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return null;
  const { areas, blocked } = await loadAreas();
  if (blocked.some((area) => distanceInKm(point, area) <= area.radiusKm)) return null;
  return areas
    .map((area) => ({ area, distance: distanceInKm(point, area) }))
    .filter(({ area, distance }) => distance <= area.radiusKm)
    .sort((first, second) => first.distance - second.distance)[0]?.area ?? null;
};

export const publicArea = (area) =>
  area && { areaId: area.areaId, name: area.name, state: area.state, radiusKm: area.radiusKm };
