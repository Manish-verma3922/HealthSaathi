// Picking a location by hand is for testing on a laptop, whose browser location is often far off.
// It is on in development, or in a build made with VITE_ALLOW_MANUAL_RIDER_LOCATION=true.
export const MANUAL_LOCATION_ALLOWED =
  import.meta.env.DEV || import.meta.env.VITE_ALLOW_MANUAL_RIDER_LOCATION === "true";

const STORAGE_KEY = "healthSaathiRiderTestLocation";

export const readManualLocation = () => {
  if (!MANUAL_LOCATION_ALLOWED) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return Number.isFinite(saved?.latitude) && Number.isFinite(saved?.longitude) ? saved : null;
  } catch {
    return null;
  }
};

export const saveManualLocation = (point) => {
  try {
    if (point) localStorage.setItem(STORAGE_KEY, JSON.stringify(point));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // The pin still works until the page reloads.
  }
};
