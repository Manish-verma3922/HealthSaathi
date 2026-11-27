import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { api } from "@/api/client";

// The patient's chosen location (GPS or a searched place), remembered between launches.
// Shape: { latitude, longitude, label, displayName }
const LOCATION_KEY = "healthSaathi.location";
const LocationContext = createContext(null);

export const LocationProvider = ({ children }) => {
  const [location, setLocationState] = useState(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    AsyncStorage.getItem(LOCATION_KEY)
      .then((saved) => {
        const parsed = JSON.parse(saved || "null");
        if (Number.isFinite(parsed?.latitude) && Number.isFinite(parsed?.longitude)) setLocationState(parsed);
      })
      .catch(() => {});
  }, []);

  const setLocation = useCallback((next) => {
    setLocationState(next);
    setError("");
    if (next) AsyncStorage.setItem(LOCATION_KEY, JSON.stringify(next)).catch(() => {});
    else AsyncStorage.removeItem(LOCATION_KEY).catch(() => {});
  }, []);

  // Asks for permission, reads GPS and names the place with the backend's reverse geocoder.
  const detectLocation = useCallback(async () => {
    setLocating(true);
    setError("");
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") throw new Error("Allow location access to find services near you, or search for your area.");
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = position.coords;
      let place = null;
      try {
        ({ place } = await api.get(`/location/reverse?latitude=${latitude}&longitude=${longitude}`));
      } catch {
        // The coordinates are enough; the label is a nicety.
      }
      const next = {
        latitude,
        longitude,
        label: place?.label || "Current location",
        displayName: place?.displayName || "",
      };
      setLocation(next);
      return next;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setLocating(false);
    }
  }, [setLocation]);

  const value = useMemo(() => ({ location, setLocation, detectLocation, locating, error }), [location, setLocation, detectLocation, locating, error]);
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
};

export const useLocation = () => {
  const value = useContext(LocationContext);
  if (!value) throw new Error("useLocation must be used within LocationProvider.");
  return value;
};

// "latitude=..&longitude=.." for API queries, or "" without a location.
export const coordsQuery = (location) =>
  location ? `latitude=${location.latitude}&longitude=${location.longitude}` : "";
