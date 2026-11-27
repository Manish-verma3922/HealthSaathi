import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import PushSubscription from "../models/PushSubscription.js";
import { vapidPublicKey } from "../utils/webPush.js";

export const getMyNotifications = async (req, res, next) => {
  try {
    // ?limit= (up to 200, default 30) and ?unread=1 for the full notifications page.
    const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
    const filter = { user: req.user._id, ...(req.query.unread === "1" && { readAt: null }) };
    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
      Notification.countDocuments({ user: req.user._id, readAt: null }),
    ]);
    return res.json({ unreadCount, notifications });
  } catch (error) {
    return next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.notificationId)) {
      return res.status(400).json({ message: "Notification identifier is invalid." });
    }
    await Notification.updateOne(
      { _id: req.params.notificationId, user: req.user._id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    return res.json({ message: "Marked as read." });
  } catch (error) {
    return next(error);
  }
};

export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ user: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
    return res.json({ message: "All notifications marked as read." });
  } catch (error) {
    return next(error);
  }
};

// ---------- Browser push ----------

export const getPushConfig = (_req, res) => res.json({ publicKey: vapidPublicKey() });

// Body: the browser's PushSubscription JSON ({ endpoint, keys: { p256dh, auth } }).
export const subscribePush = async (req, res, next) => {
  try {
    if (!vapidPublicKey()) return res.status(503).json({ message: "Push notifications are not set up on this server." });
    const { endpoint, keys } = req.body || {};
    if (typeof endpoint !== "string" || !/^https:\/\//.test(endpoint) || endpoint.length > 1000
      || typeof keys?.p256dh !== "string" || typeof keys?.auth !== "string") {
      return res.status(400).json({ message: "Push subscription is invalid." });
    }
    // A browser belongs to whoever signed in on it last.
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      { $set: { user: req.user._id, keys: { p256dh: keys.p256dh.slice(0, 200), auth: keys.auth.slice(0, 100) } } },
      { upsert: true },
    );
    return res.status(201).json({ message: "Push notifications are on for this browser." });
  } catch (error) {
    return next(error);
  }
};

export const unsubscribePush = async (req, res, next) => {
  try {
    if (typeof req.body?.endpoint === "string") {
      await PushSubscription.deleteOne({ endpoint: req.body.endpoint, user: req.user._id });
    }
    return res.json({ message: "Push notifications are off for this browser." });
  } catch (error) {
    return next(error);
  }
};
