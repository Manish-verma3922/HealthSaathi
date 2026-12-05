import mongoose from "mongoose";
import Hospital from "../models/Hospital.js";
import { distanceFrom, getCoordinates } from "../utils/geo.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PUBLIC_FIELDS = "name type address city state pincode phone latitude longitude acceptsAyushman emergency24x7 specialties";

// GET /api/hospitals?ayushman=true&search=&latitude=&longitude=
export const listHospitals = async (req, res, next) => {
  try {
    const coordinates = getCoordinates(req.query);
    if (coordinates === false) return res.status(400).json({ message: "Location is invalid." });
    const filter = { isActive: true };
    if (req.query.ayushman === "true") filter.acceptsAyushman = true;
    if (req.query.emergency === "true") filter.emergency24x7 = true;
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 80) : "";
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: pattern }, { city: pattern }, { specialties: pattern }, { pincode: pattern }];
    }
    const hospitals = (await Hospital.find(filter).select(PUBLIC_FIELDS).limit(500).lean())
      .map((hospital) => ({ ...hospital, distance: distanceFrom(coordinates, hospital) }))
      .sort((first, second) => (first.distance ?? Infinity) - (second.distance ?? Infinity) || first.name.localeCompare(second.name))
      .slice(0, 100);
    return res.json({ count: hospitals.length, hospitals });
  } catch (error) {
    return next(error);
  }
};

const readHospital = (body, { partial }) => {
  const update = {};
  const text = (field, max, min = 0, label = field) => {
    if (partial && body[field] === undefined) return null;
    const value = typeof body[field] === "string" ? body[field].trim() : "";
    if (value.length < min) return `Enter the ${label}.`;
    update[field] = value.slice(0, max);
    return null;
  };
  const error = text("name", 200, 3, "hospital name") || text("address", 300, 5, "address") || text("city", 100, 2, "city");
  if (error) return { error };
  if (!partial || body.type !== undefined) {
    if (!["government", "private"].includes(body.type)) return { error: "Choose government or private." };
    update.type = body.type;
  }
  for (const field of ["state", "phone"]) if (typeof body[field] === "string") update[field] = body[field].trim().slice(0, field === "phone" ? 20 : 100);
  if (body.pincode !== undefined) {
    const pincode = String(body.pincode).trim();
    if (pincode && !/^\d{6}$/.test(pincode)) return { error: "Pincode has 6 digits." };
    update.pincode = pincode;
  }
  if (body.latitude !== undefined || body.longitude !== undefined) {
    if (body.latitude === "" && body.longitude === "") {
      update.latitude = undefined;
      update.longitude = undefined;
    } else {
      const location = getCoordinates(body);
      if (!location) return { error: "Latitude and longitude are invalid." };
      Object.assign(update, location);
    }
  }
  for (const field of ["acceptsAyushman", "emergency24x7", "isActive"]) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "boolean") return { error: `${field} must be true or false.` };
      update[field] = body[field];
    }
  }
  if (body.specialties !== undefined) {
    const list = Array.isArray(body.specialties) ? body.specialties : String(body.specialties).split(",");
    update.specialties = list.map((item) => String(item).trim()).filter(Boolean).slice(0, 20).map((item) => item.slice(0, 60));
  }
  return { update };
};

export const adminListHospitals = async (_req, res, next) => {
  try {
    const hospitals = await Hospital.find().sort({ isActive: -1, city: 1, name: 1 }).limit(1000).lean();
    return res.json({ count: hospitals.length, hospitals });
  } catch (error) {
    return next(error);
  }
};

export const adminCreateHospital = async (req, res, next) => {
  try {
    const { update, error } = readHospital(req.body || {}, { partial: false });
    if (error) return res.status(400).json({ message: error });
    const hospital = await Hospital.create(update);
    return res.status(201).json({ message: "Hospital added.", hospital });
  } catch (error) {
    return next(error);
  }
};

export const adminUpdateHospital = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.hospitalId)) return res.status(400).json({ message: "Hospital identifier is invalid." });
    const { update, error } = readHospital(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ message: error });
    const unset = Object.fromEntries(Object.entries(update).filter(([, value]) => value === undefined).map(([key]) => [key, ""]));
    const set = Object.fromEntries(Object.entries(update).filter(([, value]) => value !== undefined));
    const hospital = await Hospital.findByIdAndUpdate(req.params.hospitalId, { $set: set, ...(Object.keys(unset).length && { $unset: unset }) }, { returnDocument: "after", runValidators: true });
    if (!hospital) return res.status(404).json({ message: "Hospital was not found." });
    return res.json({ message: "Hospital updated.", hospital });
  } catch (error) {
    return next(error);
  }
};

export const adminDeleteHospital = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.hospitalId)) return res.status(400).json({ message: "Hospital identifier is invalid." });
    const deleted = await Hospital.findByIdAndDelete(req.params.hospitalId);
    if (!deleted) return res.status(404).json({ message: "Hospital was not found." });
    return res.json({ message: "Hospital removed." });
  } catch (error) {
    return next(error);
  }
};
