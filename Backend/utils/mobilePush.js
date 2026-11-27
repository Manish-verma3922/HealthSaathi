// Push notifications to the Health Saathi mobile app (they arrive even when the app is closed).
// Uses Expo's free push service, which delivers through Firebase (Android) and APNs (iOS).
// Works without any key; set EXPO_ACCESS_TOKEN only if "enhanced push security" is on in Expo.
// Independent of Web Push (utils/webPush.js), which the website keeps using unchanged.
import MobilePushToken from "../models/MobilePushToken.js";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const BATCH_SIZE = 100; // Expo's limit per request
const TOKEN_PATTERN = /^(ExponentPushToken|ExpoPushToken)\[[^\]]{10,120}\]$/;

export const isValidMobilePushToken = (token) => typeof token === "string" && TOKEN_PATTERN.test(token);

const isEnabled = () => process.env.NODE_ENV !== "test" && process.env.MOBILE_PUSH !== "off";

// Sends one notification to every phone the users signed in on. Never throws.
export const sendMobilePush = async (userIds, { title, body = "", link = "", type = "" }) => {
  if (!isEnabled() || !userIds.length) return;
  try {
    const tokens = await MobilePushToken.find({ user: { $in: userIds } }).select("token").lean();
    if (!tokens.length) return;
    const messages = tokens.map(({ token }) => ({
      to: token,
      title,
      body,
      sound: "default",
      priority: "high",
      channelId: "default",
      data: { link, type },
    }));

    for (let start = 0; start < messages.length; start += BATCH_SIZE) {
      const batch = messages.slice(start, start + BATCH_SIZE);
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(process.env.EXPO_ACCESS_TOKEN && { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }),
        },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(10_000),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error("Mobile push failed:", result?.errors?.[0]?.message ?? response.status);
        continue;
      }
      // Forget phones that uninstalled the app or turned notifications off.
      const gone = (result.data ?? [])
        .map((ticket, index) => (ticket?.details?.error === "DeviceNotRegistered" ? batch[index].to : null))
        .filter(Boolean);
      if (gone.length) await MobilePushToken.deleteMany({ token: { $in: gone } });
    }
  } catch (error) {
    console.error("Mobile push failed:", error.message);
  }
};
