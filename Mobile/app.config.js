import { existsSync } from "node:fs";

// app.json holds the config. google-services.json (Firebase, for push notifications) is not in git.
// On EAS it can come from the GOOGLE_SERVICES_JSON file variable; when it is not there at all the
// app is still built, just without push notifications (the in-app notification list still works).
export default ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON
    ?? (existsSync(config.android.googleServicesFile) ? config.android.googleServicesFile : undefined);
  const { googleServicesFile: _local, ...android } = config.android;
  return { ...config, android: googleServicesFile ? { ...android, googleServicesFile } : android };
};
