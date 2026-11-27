import mongoose from "mongoose";
import DoctorProfile from "../models/DoctorProfile.js";
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import { decodeDataUrl } from "../utils/media.js";

// Only public catalogue photos are served here. A doctor's photo stays reachable
// after they are unlisted, so past appointments still show it.
const SOURCES = {
  doctor: { model: DoctorProfile, field: "profileImage", filter: {} },
  medicine: { model: Medicine, field: "image", filter: { isActive: true } },
  pharmacy: { model: Pharmacy, field: "image", filter: { isActive: true } },
};

export const getMedia = async (req, res, next) => {
  try {
    const source = SOURCES[req.params.kind];
    if (!source || !mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
    const item = await source.model.findOne({ _id: req.params.id, ...source.filter }).select(source.field).lean();
    const image = decodeDataUrl(item?.[source.field]);
    if (!image) return res.status(404).end();
    res.set({
      "Content-Type": image.type,
      "Content-Length": String(image.body.length),
      // The link carries a version, so a changed photo gets a new link.
      "Cache-Control": req.query.v ? "public, max-age=31536000, immutable" : "public, max-age=300",
      // The website runs on another origin and must be allowed to show these.
      "Cross-Origin-Resource-Policy": "cross-origin",
    });
    return res.send(image.body);
  } catch (error) {
    return next(error);
  }
};
