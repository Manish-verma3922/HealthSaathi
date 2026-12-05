import { attachLicenseInfo, licenseApprovalError } from "./license.controller.js";
import mongoose from "mongoose";
import AmbulanceBooking, { ACTIVE_STATUSES } from "../models/AmbulanceBooking.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import AmbulanceVehicle, { REQUIRED_DOCUMENTS } from "../models/AmbulanceVehicle.js";
import User from "../models/User.js";
import { openFile } from "../utils/prescriptionFiles.js";
import { inBackground, notify, notifyAccountVerified } from "../utils/notify.js";
import { announceChange } from "../utils/ambulance.js";
import { DOCUMENT_BUCKET } from "./ambulanceProvider.controller.js";

// profileImage lets the admin match the partner's photo with their licence before approving.
const USER_FIELDS = "fullName email mobile profileImage isActive isVerified createdAt";

const validId = (res, id, label) => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({ message: `${label} identifier is invalid.` });
  return false;
};

export const listAmbulanceProviders = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status === "pending") filter.isApproved = false;
    if (req.query.status === "approved") filter.isApproved = true;
    const providers = await AmbulanceProviderProfile.find(filter).populate("user", USER_FIELDS).sort({ isApproved: 1, createdAt: -1 }).limit(200).lean();
    const counts = await AmbulanceVehicle.aggregate([
      { $match: { provider: { $in: providers.map((provider) => provider.user?._id).filter(Boolean) } } },
      { $group: { _id: "$provider", total: { $sum: 1 }, approved: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } } } },
    ]);
    const byProvider = new Map(counts.map((row) => [String(row._id), row]));
    return res.json({
      count: providers.length,
      providers: await attachLicenseInfo(providers.map((provider) => ({
        ...provider,
        vehicles: { total: byProvider.get(String(provider.user?._id))?.total ?? 0, approved: byProvider.get(String(provider.user?._id))?.approved ?? 0 },
      }))),
    });
  } catch (error) {
    return next(error);
  }
};

export const setAmbulanceProviderApproval = async (req, res, next) => {
  try {
    if (!validId(res, req.params.providerId, "Provider")) return undefined;
    if (typeof req.body?.isApproved !== "boolean") return res.status(400).json({ message: "isApproved must be true or false." });
    const provider = await AmbulanceProviderProfile.findById(req.params.providerId);
    if (!provider) return res.status(404).json({ message: "Provider was not found." });
    const licenseError = req.body.isApproved && !provider.isApproved ? await licenseApprovalError(provider.user) : "";
    if (licenseError) return res.status(422).json({ message: licenseError });
    provider.isApproved = req.body.isApproved;
    if (req.body.isApproved) provider.approvedAt = provider.approvedAt ?? new Date();
    await provider.save();
    await User.updateOne({ _id: provider.user }, { $set: { isVerified: req.body.isApproved } });
    if (!req.body.isApproved) await AmbulanceVehicle.updateMany({ provider: provider.user }, { $set: { isOnline: false } });
    else inBackground(notifyAccountVerified(provider.user, "Your ambulance provider account is verified. Each ambulance is checked separately before it can go online."));
    return res.json({ message: req.body.isApproved ? "Provider approved." : "Provider suspended. Their ambulances are offline.", provider });
  } catch (error) {
    return next(error);
  }
};

export const listAmbulanceVehicles = async (req, res, next) => {
  try {
    const filter = {};
    if (["pending", "approved", "rejected", "suspended"].includes(req.query.status)) filter.status = req.query.status;
    const vehicles = await AmbulanceVehicle.find(filter)
      .select("-documents.fileId")
      .populate("provider", "fullName mobile email")
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();
    const profiles = await AmbulanceProviderProfile.find({ user: { $in: vehicles.map((vehicle) => vehicle.provider?._id).filter(Boolean) } })
      .select("user providerName providerType isApproved cancelledTrips").lean();
    const byUser = new Map(profiles.map((profile) => [String(profile.user), profile]));
    return res.json({
      count: vehicles.length,
      requiredDocuments: REQUIRED_DOCUMENTS,
      vehicles: vehicles.map((vehicle) => ({
        ...vehicle,
        providerProfile: byUser.get(String(vehicle.provider?._id)) ?? null,
        missingDocuments: REQUIRED_DOCUMENTS.filter((kind) => !vehicle.documents.some((doc) => doc.kind === kind)),
      })),
    });
  } catch (error) {
    return next(error);
  }
};

// Approve only after checking every paper; reject or suspend with a reason the provider sees.
export const reviewAmbulanceVehicle = async (req, res, next) => {
  try {
    if (!validId(res, req.params.vehicleId, "Ambulance")) return undefined;
    const { status } = req.body || {};
    const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 300) : "";
    if (!["approved", "rejected", "suspended"].includes(status)) return res.status(400).json({ message: "Choose approve, reject or suspend." });
    if (status !== "approved" && note.length < 5) return res.status(400).json({ message: "Tell the provider why, so they can fix it." });
    const vehicle = await AmbulanceVehicle.findById(req.params.vehicleId);
    if (!vehicle) return res.status(404).json({ message: "Ambulance was not found." });
    if (status === "approved") {
      const missing = REQUIRED_DOCUMENTS.filter((kind) => !vehicle.documents.some((doc) => doc.kind === kind));
      if (missing.length) return res.status(422).json({ message: `Documents missing: ${missing.join(", ")}.` });
      if (!(await AmbulanceProviderProfile.exists({ user: vehicle.provider, isApproved: true }))) {
        return res.status(422).json({ message: "Approve the provider account first." });
      }
      vehicle.approvedAt = new Date();
    } else {
      vehicle.isOnline = false;
    }
    vehicle.status = status;
    vehicle.reviewNote = note;
    await vehicle.save();
    inBackground(notify(vehicle.provider, {
      type: "ambulance.vehicle_review",
      title: status === "approved" ? `${vehicle.vehicleNumber} is verified` : `${vehicle.vehicleNumber} was ${status}`,
      body: status === "approved" ? "You can now go online and receive ambulance requests." : note,
      link: "/ambulance-partner",
      email: true,
    }));
    return res.json({ message: `Ambulance ${status}.`, vehicle: { _id: vehicle._id, status: vehicle.status, reviewNote: vehicle.reviewNote } });
  } catch (error) {
    return next(error);
  }
};

export const downloadAmbulanceDocument = async (req, res, next) => {
  try {
    if (!validId(res, req.params.vehicleId, "Ambulance") || !validId(res, req.params.documentId, "Document")) return undefined;
    const vehicle = await AmbulanceVehicle.findById(req.params.vehicleId).lean();
    const doc = vehicle?.documents.find((item) => String(item._id) === req.params.documentId);
    if (!doc) return res.status(404).json({ message: "Document was not found." });
    res.set({
      "Content-Type": doc.mimeType,
      "Content-Disposition": `inline; filename="${String(doc.fileName).replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    });
    const stream = openFile(doc.fileId, DOCUMENT_BUCKET);
    stream.once("error", next);
    return stream.pipe(res);
  } catch (error) {
    return next(error);
  }
};

// Live trips and recent ones; trips with an open safety alert come first.
export const listAmbulanceBookings = async (req, res, next) => {
  try {
    const filter = req.query.scope === "active" ? { status: { $in: ACTIVE_STATUSES } } : {};
    const bookings = await AmbulanceBooking.find(filter)
      .select("patientName contactMobile status isEmergency ambulanceType pickup destination crew fare safetyAlerts createdAt completedAt cancelledBy")
      .populate("patient", "fullName mobile")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    const withAlerts = bookings.map((booking) => ({ ...booking, openAlerts: (booking.safetyAlerts ?? []).filter((alert) => !alert.resolvedAt).length }));
    withAlerts.sort((first, second) => second.openAlerts - first.openAlerts);
    return res.json({ count: withAlerts.length, bookings: withAlerts });
  } catch (error) {
    return next(error);
  }
};

export const resolveSafetyAlerts = async (req, res, next) => {
  try {
    if (!validId(res, req.params.bookingId, "Booking")) return undefined;
    const booking = await AmbulanceBooking.findById(req.params.bookingId);
    if (!booking) return res.status(404).json({ message: "Booking was not found." });
    booking.safetyAlerts.forEach((alert) => {
      if (!alert.resolvedAt) alert.resolvedAt = new Date();
    });
    await booking.save();
    announceChange(booking);
    return res.json({ message: "Safety alerts marked as handled." });
  } catch (error) {
    return next(error);
  }
};
