import { useEffect, useRef, useState } from "react";
import * as Location from "expo-location";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import {
  backgroundLocationSupported,
  lastSharedAt,
  startBackgroundSharing,
  stopBackgroundSharing,
} from "@/location/backgroundLocation";

const idle = { sharing: false, background: false, error: "", last: null };

// While `enabled`, shares the phone's GPS with the backend at `path` so customers see where
// the rider / ambulance is (on the website and in the app).
// - Installed app: runs in the background too (Google Maps open, screen locked), with an
//   Android notification while sharing. It stops when `enabled` turns false (offline / trip done)
//   or on sign-out — not when this screen closes, so navigation never pauses tracking.
// - Expo Go: shares only while the app is open.
export const useLiveLocation = (path, enabled, everyMs = 15000, notice = {}) => {
  const { token } = useAuth();
  const [status, setStatus] = useState(idle);
  const lastSent = useRef(0);
  const title = notice.title ?? "Sharing your live location";
  const body = notice.body ?? "Customers can see where you are. Stops when you go offline.";

  // Background mode.
  useEffect(() => {
    if (!backgroundLocationSupported || !token) return undefined;
    let cancelled = false;
    if (enabled && path) {
      startBackgroundSharing({ path, token, title, body })
        .then((result) => {
          if (!cancelled) setStatus({ sharing: result.ok, background: result.ok, error: result.ok ? "" : result.reason, last: null });
        })
        .catch((err) => !cancelled && setStatus({ ...idle, error: err.message }));
    } else {
      stopBackgroundSharing().then(() => !cancelled && setStatus(idle));
    }
    return () => {
      cancelled = true;
    };
  }, [enabled, path, token, title, body]);

  // Show when the background task last sent a position.
  useEffect(() => {
    if (!backgroundLocationSupported || !enabled) return undefined;
    const read = () => lastSharedAt().then((last) => last && setStatus((prev) => ({ ...prev, last })));
    const first = setTimeout(read, 0);
    const timer = setInterval(read, 15000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [enabled]);

  // Expo Go fallback: foreground only.
  useEffect(() => {
    if (backgroundLocationSupported || !enabled || !path) return undefined;
    let subscription = null;
    let cancelled = false;

    (async () => {
      const { status: permission } = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (permission !== "granted") {
        setStatus({ ...idle, error: "Allow location access so customers can see where you are." });
        return;
      }
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 25, timeInterval: everyMs },
        (position) => {
          const now = Date.now();
          if (now - lastSent.current < everyMs) return;
          lastSent.current = now;
          const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
          api.post(path, point, { token })
            .then(() => setStatus({ sharing: true, background: false, error: "", last: new Date() }))
            .catch((err) => setStatus((prev) => ({ ...prev, error: err.message })));
        },
      );
      if (cancelled) subscription.remove();
    })().catch((err) => setStatus({ ...idle, error: err.message }));

    return () => {
      cancelled = true;
      subscription?.remove();
      lastSent.current = 0;
    };
  }, [path, enabled, everyMs, token]);

  return enabled ? status : idle;
};

export { backgroundLocationSupported };
