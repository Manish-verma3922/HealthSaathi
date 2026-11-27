import mongoose from "mongoose";
import ErrorLog from "../models/ErrorLog.js";
import { recordError } from "../utils/errorLog.js";

// Public: the website and the app report crashes here. Signed-in users are linked.
// Body: { source: "web" | "mobile", message, stack, where, appVersion }.
export const reportClientError = async (req, res) => {
  const body = req.body || {};
  const source = ["web", "mobile"].includes(body.source) ? body.source : null;
  if (!source || typeof body.message !== "string" || !body.message.trim()) {
    return res.status(400).json({ message: "source and message are required." });
  }
  await recordError({
    source,
    message: body.message.trim(),
    stack: typeof body.stack === "string" ? body.stack : "",
    where: typeof body.where === "string" ? body.where : "",
    appVersion: typeof body.appVersion === "string" ? body.appVersion : "",
    userAgent: req.get("user-agent") || "",
    userId: req.user?._id,
  });
  return res.status(202).json({ ok: true });
};

// Admin: newest problems first. ?resolved=true shows the fixed ones.
export const listErrors = async (req, res, next) => {
  try {
    const filter = { resolved: req.query.resolved === "true" };
    if (["server", "web", "mobile"].includes(req.query.source)) filter.source = req.query.source;
    const errors = await ErrorLog.find(filter)
      .populate("lastUser", "fullName email role")
      .sort({ lastSeenAt: -1 })
      .limit(200)
      .lean();
    return res.json({ count: errors.length, errors });
  } catch (error) {
    return next(error);
  }
};

// Admin: mark an error as fixed. It reopens by itself if it happens again.
export const resolveError = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.errorId)) return res.status(400).json({ message: "Error identifier is invalid." });
    const updated = await ErrorLog.findByIdAndUpdate(req.params.errorId, { $set: { resolved: true } }, { returnDocument: "after" }).lean();
    if (!updated) return res.status(404).json({ message: "Error was not found." });
    return res.json({ error: updated });
  } catch (error) {
    return next(error);
  }
};
