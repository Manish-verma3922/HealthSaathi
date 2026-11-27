import MobilePushToken from "../models/MobilePushToken.js";
import { isValidMobilePushToken } from "../utils/mobilePush.js";

// The mobile app registers its Expo push token after sign-in.
// Body: { token: "ExponentPushToken[…]", platform: "android" | "ios" }
export const registerMobilePush = async (req, res, next) => {
  try {
    const { token, platform } = req.body || {};
    if (!isValidMobilePushToken(token)) return res.status(400).json({ message: "Push token is invalid." });
    // A phone belongs to whoever signed in on it last.
    await MobilePushToken.findOneAndUpdate(
      { token },
      { $set: { user: req.user._id, platform: platform === "ios" ? "ios" : "android" } },
      { upsert: true },
    );
    return res.status(201).json({ message: "Push notifications are on for this phone." });
  } catch (error) {
    return next(error);
  }
};

// Called on sign-out so the phone stops getting this account's notifications.
export const unregisterMobilePush = async (req, res, next) => {
  try {
    if (typeof req.body?.token === "string") {
      await MobilePushToken.deleteOne({ token: req.body.token, user: req.user._id });
    }
    return res.json({ message: "Push notifications are off for this phone." });
  } catch (error) {
    return next(error);
  }
};
