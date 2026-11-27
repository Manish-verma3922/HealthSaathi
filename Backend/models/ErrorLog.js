import mongoose from "mongoose";

// One row per distinct error (same place, same message). Repeats only bump
// `count`, so a crash loop cannot fill the database. Rows go away 30 days
// after the error was last seen.
const errorLogSchema = new mongoose.Schema(
  {
    fingerprint: { type: String, required: true, unique: true },
    source: { type: String, enum: ["server", "web", "mobile"], required: true, index: true },
    message: { type: String, required: true, maxlength: 500 },
    stack: { type: String, default: "", maxlength: 4000 },
    where: { type: String, default: "", maxlength: 300 },
    status: Number,
    appVersion: { type: String, default: "", maxlength: 40 },
    userAgent: { type: String, default: "", maxlength: 300 },
    lastUser: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    count: { type: Number, default: 1 },
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    resolved: { type: Boolean, default: false, index: true },
  },
  { versionKey: false },
);

errorLogSchema.index({ lastSeenAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export default mongoose.models.ErrorLog || mongoose.model("ErrorLog", errorLogSchema);
