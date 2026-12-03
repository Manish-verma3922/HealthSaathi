import mongoose from "mongoose";
import AccessLog from "../models/AccessLog.js";

// Admin: GET /api/admin/access-logs?subject=<userId>&actor=<userId>
export const listAccessLogs = async (req, res, next) => {
  try {
    const filter = {};
    for (const key of ["subject", "actor"]) {
      if (req.query[key] === undefined) continue;
      if (!mongoose.isValidObjectId(req.query[key])) return res.status(400).json({ message: `${key} is not a valid id.` });
      filter[key] = req.query[key];
    }
    const entries = await AccessLog.find(filter)
      .populate("actor", "fullName email role")
      .populate("subject", "fullName email role")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return res.json({ count: entries.length, entries });
  } catch (error) {
    return next(error);
  }
};
