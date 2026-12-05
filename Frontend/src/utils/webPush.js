import { api } from "../api/client";

export const isPushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

// VAPID public keys are URL-safe base64; the browser wants raw bytes.
const toBytes = (base64) => {
  const padded = `${base64}${"=".repeat((4 - (base64.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
};

/**
 * Subscribes this browser to push notifications for the signed-in user.
 * Resolves true when push is on, false when the server or browser does not support it.
 */
export const enablePush = async (token) => {
  if (!isPushSupported()) return false;
  const { publicKey } = await api.get("/notifications/push/config").catch(() => ({ publicKey: null }));
  if (!publicKey) return false;
  if ((await Notification.requestPermission()) !== "granted") return false;
  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const subscription = (await registration.pushManager.getSubscription())
    ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) });
  await api.post("/notifications/push/subscribe", subscription.toJSON(), { token });
  return true;
};

// Whether this browser already has a push subscription (so the tab need not show its own alerts).
export const hasPushSubscription = async () => {
  if (!isPushSupported()) return false;
  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  return Boolean(await registration?.pushManager.getSubscription());
};

// Re-links an existing subscription to whoever is signed in now.
export const refreshPushSubscription = async (token) => {
  if (!isPushSupported() || Notification.permission !== "granted") return;
  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) await api.post("/notifications/push/subscribe", subscription.toJSON(), { token }).catch(() => {});
};

// On sign-out: stop this browser getting the signed-out person's notifications.
// The server forgets the subscription and the browser drops it, so a dead endpoint is never reused.
export const disablePushOnSignOut = async (token) => {
  if (!isPushSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  if (token) await api.post("/notifications/push/unsubscribe", { endpoint: subscription.endpoint }, { token }).catch(() => {});
  await subscription.unsubscribe().catch(() => {});
};
