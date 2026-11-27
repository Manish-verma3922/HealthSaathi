// Browser push notifications (they arrive even when Health Saathi is closed).
// Off until VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are set; generate a pair with
//   npx web-push generate-vapid-keys
import webpush from "web-push";
import PushSubscription from "../models/PushSubscription.js";

let configured = null;

export const isWebPushEnabled = () => {
  if (configured !== null) return configured;
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    configured = false;
    return configured;
  }
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:support@healthsaathi.in", VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    configured = true;
  } catch (error) {
    console.error("Web push is misconfigured:", error.message);
    configured = false;
  }
  return configured;
};

export const vapidPublicKey = () => (isWebPushEnabled() ? process.env.VAPID_PUBLIC_KEY : null);

// Sends one notification to every browser the users subscribed. Never throws.
export const sendWebPush = async (userIds, { title, body = "", link = "" }) => {
  if (!isWebPushEnabled() || !userIds.length) return;
  const subscriptions = await PushSubscription.find({ user: { $in: userIds } }).lean();
  const payload = JSON.stringify({ title, body, link });
  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification({ endpoint: subscription.endpoint, keys: subscription.keys }, payload, { TTL: 60 * 60 });
    } catch (error) {
      // The browser unsubscribed or the subscription expired: forget it.
      if (error.statusCode === 404 || error.statusCode === 410) {
        await PushSubscription.deleteOne({ _id: subscription._id });
      } else {
        console.error("Web push failed:", error.message);
      }
    }
  }));
};
