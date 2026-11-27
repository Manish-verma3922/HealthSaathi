import { Platform } from "react-native";
import { isRunningInExpoGo } from "expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { api } from "@/api/client";

// Live location for delivery partners and ambulance crews that keeps working while they
// navigate in Google Maps or the phone is locked. It posts to the same backend endpoints
// as before (/delivery/location, /ambulance-partner/vehicles/:id/location), so customers
// see the moving pin on both the website and the app.
//
// Background location needs an installed build of the app; Expo Go can't run it, so there
// useLiveLocation falls back to sharing only while the app is open.
export const LOCATION_TASK = "healthsaathi-live-location";
const CONFIG_KEY = "healthSaathi.liveLocation";
const MIN_GAP_MS = 10_000;

export const backgroundLocationSupported = !isRunningInExpoGo() && Platform.OS !== "web";

let lastSentAt = 0;

// Runs for every batch of positions, in the foreground or background.
// Must be defined at module scope so it exists when Android wakes the app for an update.
if (backgroundLocationSupported) {
  TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
    if (error || !data?.locations?.length) return;
    try {
      const config = JSON.parse((await AsyncStorage.getItem(CONFIG_KEY)) || "null");
      if (!config?.path || !config?.token) return;
      const now = Date.now();
      if (now - lastSentAt < MIN_GAP_MS) return;
      lastSentAt = now;
      const { latitude, longitude } = data.locations[data.locations.length - 1].coords;
      await api.post(config.path, { latitude, longitude }, { token: config.token });
      await AsyncStorage.setItem(`${CONFIG_KEY}.lastSentAt`, String(now));
    } catch {
      // The next position update tries again.
    }
  });
}

// Starts (or re-targets) background sharing. Returns { ok: true } or { ok: false, reason }.
export const startBackgroundSharing = async ({ path, token, title, body }) => {
  if (!backgroundLocationSupported) return { ok: false, reason: "unsupported" };
  const foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status !== "granted") return { ok: false, reason: "Allow location access so customers can see where you are." };
  const background = await Location.requestBackgroundPermissionsAsync();
  if (background.status !== "granted") {
    return { ok: false, reason: "Choose \"Allow all the time\" for location, so tracking continues while you use Google Maps." };
  }

  await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify({ path, token }));
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) return { ok: true };
  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: MIN_GAP_MS,
    distanceInterval: 20,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: title,
      notificationBody: body,
      notificationColor: "#4F46E5",
      killServiceOnDestroy: false,
    },
  });
  return { ok: true };
};

// Stops sharing (going offline, trip finished, sign-out). Never throws.
export const stopBackgroundSharing = async () => {
  try {
    await AsyncStorage.removeItem(CONFIG_KEY);
    if (backgroundLocationSupported && (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK))) {
      await Location.stopLocationUpdatesAsync(LOCATION_TASK);
    }
  } catch {
    // Nothing else to clean up.
  }
};

// When the last position was sent (for the "Live · 1 min ago" label), or null.
export const lastSharedAt = async () => {
  const value = Number(await AsyncStorage.getItem(`${CONFIG_KEY}.lastSentAt`).catch(() => null));
  return value ? new Date(value) : null;
};
