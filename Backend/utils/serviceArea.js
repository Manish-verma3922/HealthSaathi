import ServiceArea from "../models/ServiceArea.js";
import { distanceInKm } from "./geo.js";

const CACHE_MS = 60 * 1000;
let cached = { areas: [], loadedAt: 0 };

export const getActiveAreas = async () => {
  if (Date.now() - cached.loadedAt > CACHE_MS) {
    cached = {
      areas: await ServiceArea.find({ isActive: true }).sort({ name: 1 }).lean(),
      loadedAt: Date.now(),
    };
  }
  return cached.areas;
};

// Test helper and admin hook: forget cached areas after they change.
export const clearServiceAreaCache = () => {
  cached = { areas: [], loadedAt: 0 };
};

// The closest active area whose circle contains the point, or null.
export const findServiceArea = async (point) => {
  if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return null;
  const areas = await getActiveAreas();
  return areas
    .map((area) => ({ area, distance: distanceInKm(point, area) }))
    .filter(({ area, distance }) => distance <= area.radiusKm)
    .sort((first, second) => first.distance - second.distance)[0]?.area ?? null;
};

export const publicArea = (area) =>
  area && { areaId: area.areaId, name: area.name, state: area.state, radiusKm: area.radiusKm };
