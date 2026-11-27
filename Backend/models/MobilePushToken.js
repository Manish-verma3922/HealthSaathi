import mongoose from "mongoose";

// A phone running the Health Saathi mobile app that agreed to receive push notifications.
// Separate from PushSubscription (browsers / Web Push), which the website uses.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Expo push token, e.g. "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]".
    token: { type: String, required: true, unique: true, maxlength: 200 },
    platform: { type: String, enum: ["android", "ios"], default: "android" },
  },
  { timestamps: true },
);

export default mongoose.model("MobilePushToken", schema);
