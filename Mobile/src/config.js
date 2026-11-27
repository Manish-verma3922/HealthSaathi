import Constants from "expo-constants";

// Where the app finds the backend API and the website.
//
// EXPO_PUBLIC_API_BASE_URL / EXPO_PUBLIC_WEBSITE_URL can be a full URL (use this for release
// builds, e.g. https://api.example.com/api) or "auto". With "auto" (or when unset) the app uses
// the computer that is running `npx expo start` — so it keeps working when your Wi-Fi IP changes.
const API_PORT = 5000;
const WEBSITE_PORT = 5173;

// "192.168.1.6:8081" → "192.168.1.6" while developing with Expo; null in a release build.
const devServerHost = () => {
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost ?? "";
  const host = hostUri.split(":")[0];
  return host || null;
};

const resolve = (value, port, path) => {
  const configured = (value || "").trim();
  if (configured && configured !== "auto") return configured.replace(/\/+$/, "");
  const host = devServerHost();
  return host ? `http://${host}:${port}${path}` : "";
};

export const API_BASE_URL = resolve(process.env.EXPO_PUBLIC_API_BASE_URL, API_PORT, "/api") || "http://localhost:5000/api";
export const WEBSITE_URL = resolve(process.env.EXPO_PUBLIC_WEBSITE_URL, WEBSITE_PORT, "");
