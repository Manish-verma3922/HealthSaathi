import crypto from "node:crypto";
import mongoose from "mongoose";
import ErrorLog from "../models/ErrorLog.js";
import User from "../models/User.js";
import { notify } from "./notify.js";
import { sendAlert } from "./alerts.js";

const clip = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");

// Numbers and ids change between occurrences of the same bug; drop them so repeats group together.
const normalise = (text) => text.replace(/[0-9a-f]{24}/gi, ":id").replace(/\d+/g, "0");

const fingerprintOf = ({ source, message, stack, where }) => {
  const firstFrame = (stack || "").split("\n").find((line) => line.trim().startsWith("at ")) || "";
  return crypto
    .createHash("sha1")
    .update([source, normalise(message), normalise(firstFrame.trim()), normalise(where || "")].join("|"))
    .digest("hex");
};

// Saves an error for the admin panel and tells admins the first time a new one appears.
// Never throws: reporting an error must not cause another one.
export const recordError = async ({ source, error, message, stack, where = "", status, appVersion = "", userAgent = "", userId }) => {
  try {
    if (process.env.NODE_ENV === "test" || mongoose.connection.readyState !== 1) return;
    const text = clip(message || error?.message || String(error || "Unknown error"), 500) || "Unknown error";
    const trace = clip(stack ?? error?.stack ?? "", 4000);
    const fingerprint = fingerprintOf({ source, message: text, stack: trace, where });
    const now = new Date();
    const result = await ErrorLog.findOneAndUpdate(
      { fingerprint },
      {
        $inc: { count: 1 },
        $set: {
          lastSeenAt: now,
          resolved: false,
          stack: trace,
          status,
          appVersion: clip(appVersion, 40),
          userAgent: clip(userAgent, 300),
          ...(userId && { lastUser: userId }),
        },
        $setOnInsert: { source, message: text, where: clip(where, 300), firstSeenAt: now },
      },
      { upsert: true, returnDocument: "after", includeResultMetadata: true },
    );
    // Server errors are also emailed to ALERT_EMAIL (each kind at most once per ALERT_REPEAT_MINUTES).
    if (source === "server") {
      sendAlert({ key: fingerprint, subject: `Server error: ${text.slice(0, 80)}`, lines: [where ? `Where: ${where}` : "", text].filter(Boolean) });
    }
    if (!result.lastErrorObject?.updatedExisting) {
      const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
      await notify(admins.map((admin) => admin._id), {
        type: "system.error",
        title: `New ${source} error`,
        body: text.slice(0, 200),
        link: "/admin",
      });
    }
  } catch (failure) {
    console.error("Could not record error:", failure.message);
  }
};
