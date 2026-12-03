import mongoose from "mongoose";
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import { validateProductImage } from "../utils/image.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Case-insensitive whole-name match, used to stop duplicate listings.
const exactName = (name) => new RegExp(`^${escapeRegex(name)}$`, "i");

// Fields a store owner may set on its own medicine listings.
const TEXT_FIELDS = ["name", "brand", "category", "packSize", "description", "composition", "batchNumber"];
const NUMBER_FIELDS = ["price", "originalPrice", "stockQuantity"];

// Builds a safe update from the request body; returns { update } or { error }.
const readMedicineFields = (body, { requireAll }) => {
  const update = {};
  for (const field of TEXT_FIELDS) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "string") return { error: `${field} must be text.` };
    update[field] = body[field].trim();
  }
  for (const field of NUMBER_FIELDS) {
    if (body[field] === undefined || body[field] === "") continue;
    const value = Number(body[field]);
    if (!Number.isFinite(value) || value < 0) return { error: `${field} must be a number of 0 or more.` };
    update[field] = field === "stockQuantity" ? Math.floor(value) : Math.round(value * 100) / 100;
  }
  for (const field of ["prescriptionRequired", "isActive"]) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "boolean") return { error: `${field} must be true or false.` };
    update[field] = body[field];
  }
  if (body.expiryDate !== undefined) {
    if (body.expiryDate === "" || body.expiryDate === null) {
      update.expiryDate = null;
    } else {
      const date = new Date(`${String(body.expiryDate).slice(0, 10)}T23:59:59+05:30`);
      if (Number.isNaN(date.getTime())) return { error: "Enter a valid expiry date." };
      update.expiryDate = date;
    }
  }
  if (body.gstRate !== undefined && body.gstRate !== "") {
    const rate = Number(body.gstRate);
    if (![0, 5, 12, 18, 28].includes(rate)) return { error: "GST rate must be 0, 5, 12, 18 or 28 percent." };
    update.gstRate = rate;
  }
  if (body.image !== undefined) {
    const imageError = validateProductImage(body.image);
    if (imageError) return { error: imageError };
    update.image = body.image;
  }
  if (requireAll) {
    const missing = ["name", "brand", "category", "price"].filter((field) => update[field] === undefined || update[field] === "");
    if (missing.length) return { error: `Please fill in: ${missing.join(", ")}.` };
    update.originalPrice ??= update.price;
    update.stockQuantity ??= 0;
  }
  if (update.price !== undefined && update.originalPrice !== undefined && update.originalPrice < update.price) {
    return { error: "MRP (original price) cannot be lower than the selling price." };
  }
  return { update };
};

export const EXPIRY_WARNING_DAYS = 30;

export const getInventory = async (req, res, next) => {
  try {
    const medicines = await Medicine.find({ pharmacy: req.pharmacy._id })
      .sort({ isActive: -1, name: 1 })
      .limit(500)
      .lean();
    const now = Date.now();
    const soon = now + EXPIRY_WARNING_DAYS * 86_400_000;
    const expiry = {
      expired: medicines.filter((item) => item.expiryDate && new Date(item.expiryDate).getTime() <= now).length,
      expiringSoon: medicines.filter((item) => item.expiryDate && new Date(item.expiryDate).getTime() > now && new Date(item.expiryDate).getTime() <= soon).length,
      warningDays: EXPIRY_WARNING_DAYS,
    };
    return res.json({ count: medicines.length, medicines, expiry });
  } catch (error) {
    return next(error);
  }
};

export const addInventoryItem = async (req, res, next) => {
  try {
    const { update, error } = readMedicineFields(req.body || {}, { requireAll: true });
    if (error) return res.status(400).json({ message: error });
    const duplicate = await Medicine.exists({
      pharmacy: req.pharmacy._id,
      name: exactName(update.name),
      packSize: update.packSize ?? "",
    });
    if (duplicate) {
      return res.status(409).json({ message: "This medicine and pack size is already in your inventory. Update its stock instead." });
    }
    const medicine = await Medicine.create({
      ...update,
      pharmacy: req.pharmacy._id,
      isActive: update.isActive ?? true,
      isDemo: false,
    });
    return res.status(201).json({ message: "Medicine added.", medicine });
  } catch (error) {
    return next(error);
  }
};

export const updateInventoryItem = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.medicineId)) {
      return res.status(400).json({ message: "Medicine identifier is invalid." });
    }
    const { update, error } = readMedicineFields(req.body || {}, { requireAll: false });
    if (error) return res.status(400).json({ message: error });
    if (!Object.keys(update).length) return res.status(400).json({ message: "Nothing to update." });

    const existing = await Medicine.findOne({ _id: req.params.medicineId, pharmacy: req.pharmacy._id });
    if (!existing) return res.status(404).json({ message: "This medicine is not in your inventory." });
    const price = update.price ?? existing.price;
    const originalPrice = update.originalPrice ?? existing.originalPrice;
    if (originalPrice < price) {
      return res.status(400).json({ message: "MRP (original price) cannot be lower than the selling price." });
    }
    existing.set(update);
    await existing.save();
    return res.json({ message: "Medicine updated.", medicine: existing });
  } catch (error) {
    return next(error);
  }
};

// Adds or removes stock relative to the current amount, e.g. { change: 10 } after a delivery.
export const adjustInventoryStock = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.medicineId)) {
      return res.status(400).json({ message: "Medicine identifier is invalid." });
    }
    const change = Number(req.body?.change);
    if (!Number.isInteger(change) || change === 0 || Math.abs(change) > 10000) {
      return res.status(400).json({ message: "change must be a whole number between -10000 and 10000." });
    }
    const medicine = await Medicine.findOneAndUpdate(
      {
        _id: req.params.medicineId,
        pharmacy: req.pharmacy._id,
        ...(change < 0 ? { stockQuantity: { $gte: -change } } : {}),
      },
      { $inc: { stockQuantity: change } },
      { returnDocument: "after" },
    );
    if (!medicine) {
      return res.status(409).json({ message: "Stock cannot go below zero, or the medicine is not in your inventory." });
    }
    return res.json({ message: "Stock updated.", medicine });
  } catch (error) {
    return next(error);
  }
};

// Contact details the store may change itself; location and listing are set during verification.
export const updateMyPharmacy = async (req, res, next) => {
  try {
    const update = {};
    if (req.body?.phone !== undefined) {
      if (typeof req.body.phone !== "string" || !/^\+?[0-9]{8,15}$/.test(req.body.phone.trim())) {
        return res.status(400).json({ message: "Phone must contain 8 to 15 digits, with an optional leading +." });
      }
      update.phone = req.body.phone.trim();
    }
    if (req.body?.address !== undefined) {
      if (typeof req.body.address !== "string" || req.body.address.trim().length < 8) {
        return res.status(400).json({ message: "Address must contain at least 8 characters." });
      }
      update.address = req.body.address.trim();
    }
    if (!Object.keys(update).length) return res.status(400).json({ message: "Nothing to update." });
    const pharmacy = await Pharmacy.findByIdAndUpdate(
      req.pharmacy._id,
      { $set: update },
      { returnDocument: "after", runValidators: true },
    ).lean();
    return res.json({ message: "Store details updated.", pharmacy });
  } catch (error) {
    return next(error);
  }
};
