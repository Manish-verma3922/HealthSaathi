import mongoose from "mongoose";
import Notification from "../models/Notification.js";

export const getMyNotifications = async (req, res, next) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30).lean(),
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
