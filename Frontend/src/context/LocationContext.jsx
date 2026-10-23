import { useCallback, useEffect, useMemo, useState } from "react";
import { LocationContext } from "./locationStore";
import { api } from "../api/client";
import { distanceInKm } from "../utils/geo";
import LocationPicker from "../components/LocationPicker.jsx";

const LOCATION_STORAGE_KEY = "userLocation";
const NEARBY_STATION_KM = 30;

const readLocation = () => {
  try {
    const value = JSON.parse(localStorage.getItem(LOCATION_STORAGE_KEY) || "null");
    if (
      Number.isFinite(value?.latitude) &&
      Number.isFinite(value?.longitude)
    ) return value;
    return null;
  } catch {
    return null;
  }
};

const saveLocation = (value) => {
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

const coordinateLabel = ({ latitude, longitude }) =>
  `Your location (${latitude.toFixed(3)}, ${longitude.toFixed(3)})`;

// Names the position: a street-level place from the address lookup when
// available, otherwise the nearest pilot station, otherwise the coordinates.
const describeLocation = async (position) => {
  try {
    const { place } = await api.get(
      `/location/reverse?latitude=${position.latitude}&longitude=${position.longitude}`,
    );
    if (place?.label) return place.label;
  } catch {
    // Fall through to the station name.
  }
  try {
    const { stations } = await api.get("/pilot-stations");
    const nearest = stations
      .map((station) => ({ station, distance: distanceInKm(position, station) }))
      .sort((first, second) => first.distance - second.distance)[0];
    if (nearest && nearest.distance <= NEARBY_STATION_KM) {
      return `Near ${nearest.station.name} · ${nearest.distance.toFixed(1)} km`;
    }
  } catch {
    // Fall back to coordinates when the station list is unavailable.
  }
  return coordinateLabel(position);
};

const errorMessages = {
  1: "Location permission is blocked. Click the lock icon in the address bar, allow Location, then try again.",
  2: "Your device could not find its location. On Windows, turn on Settings > Privacy & security > Location, then try again.",
  3: "Finding your location took too long. Check your connection and try again.",
};

export const LocationProvider = ({ children }) => {
  const [location, setLocation] = useState(readLocation);
  const [locationError, setLocationError] = useState("");
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);

  const detectLocation = useCallback(() => new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      const error = new Error("Location detection is not supported by this browser.");
      setLocationError(error.message);
      reject(error);
      return;
    }

    setIsDetectingLocation(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const position = { latitude: coords.latitude, longitude: coords.longitude };
        const nextLocation = { ...position, address: coordinateLabel(position) };
        setLocation(nextLocation);
        if (!saveLocation(nextLocation)) {
          setLocationError("Location is available for this session but could not be saved in this browser.");
        }
        setIsDetectingLocation(false);
        resolve(nextLocation);

        describeLocation(position).then((address) => {
          const described = { ...position, address };
          setLocation((current) =>
            current?.latitude === position.latitude && current?.longitude === position.longitude
              ? described
              : current,
          );
          saveLocation(described);
        });
      },
      (error) => {
        setIsDetectingLocation(false);
        const message = errorMessages[error.code] ??
          "Could not detect location. Check browser location permissions and try again.";
        setLocationError(message);
        reject(new Error(message));
      },
      // Desktop browsers rarely have GPS; network-based positioning is faster and reliable enough here.
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 },
    );
  }), []);

  // Whether we deliver at the chosen location. Results are keyed by coordinates so a
  // stale answer is never shown for a newer location.
  const [serviceCheck, setServiceCheck] = useState({ key: "", available: null, serviceArea: null, serviceAreas: [] });
  const locationKey = location ? `${location.latitude},${location.longitude}` : "";
  useEffect(() => {
    if (!locationKey) return undefined;
    const [latitude, longitude] = locationKey.split(",");
    const controller = new AbortController();
    api.get(`/service-areas/check?latitude=${latitude}&longitude=${longitude}`, { signal: controller.signal })
      .then((result) => setServiceCheck({
        key: locationKey,
        available: typeof result?.available === "boolean" ? result.available : null,
        serviceArea: result?.serviceArea ?? null,
        serviceAreas: result?.serviceAreas ?? [],
      }))
      .catch((error) => {
        if (error.name !== "AbortError") {
          setServiceCheck({ key: locationKey, available: null, serviceArea: null, serviceAreas: [] });
        }
      });
    return () => controller.abort();
  }, [locationKey]);

  // "none" (no location yet), "checking", "available", "unavailable" or "unknown" (check failed).
  const serviceStatus = !locationKey
    ? "none"
    : serviceCheck.key !== locationKey
      ? "checking"
      : serviceCheck.available === null
        ? "unknown"
        : serviceCheck.available ? "available" : "unavailable";
  const serviceArea = serviceCheck.key === locationKey ? serviceCheck.serviceArea : null;
  const serviceAreas = serviceCheck.serviceAreas;

  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const openLocationPicker = useCallback(() => setIsPickerOpen(true), []);

  // Sets a place picked from the location search instead of the device position.
  const chooseLocation = useCallback((place) => {
    const nextLocation = {
      latitude: place.latitude,
      longitude: place.longitude,
      address: place.label,
    };
    setLocation(nextLocation);
    setLocationError("");
    saveLocation(nextLocation);
  }, []);

  const value = useMemo(() => ({
    location,
    locationError,
    isDetectingLocation,
    detectLocation,
    chooseLocation,
    serviceStatus,
    serviceArea,
    serviceAreas,
    openLocationPicker,
  }), [
    location,
    locationError,
    isDetectingLocation,
    detectLocation,
    chooseLocation,
    serviceStatus,
    serviceArea,
    serviceAreas,
    openLocationPicker,
  ]);

  return (
    <LocationContext.Provider value={value}>
      {children}
      {isPickerOpen && <LocationPicker onClose={() => setIsPickerOpen(false)} />}
    </LocationContext.Provider>
  );
};
