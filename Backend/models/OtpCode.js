import mongoose from "mongoose";

// A one-time code emailed to prove the person owns the address ("email"),
// or the second step of an admin sign-in ("admin_login", target = the admin's user id).
const schema = new mongoose.Schema(
  {
    channel: { type: String, enum: ["email", "admin_login"], default: "email" },
    target: { type: String, required: true, trim: true },
    // Only a keyed hash of the code is stored.
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, required: true },
    // Codes sent in the current one-hour window, to stop email flooding.
    sentInWindow: { type: Number, default: 1 },
    windowStartedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

schema.index({ channel: 1, target: 1 }, { unique: true });
// Records disappear a day after their last use.
schema.index({ updatedAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export default mongoose.model("OtpCode", schema);
