import { attachLicenseInfo, licenseApprovalError } from "./license.controller.js";
import mongoose from "mongoose";
import User from "../models/User.js";
import DoctorProfile from "../models/DoctorProfile.js";
import MedicalStoreProfile from "../models/MedicalStoreProfile.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import HomeCareProviderProfile from "../models/HomeCareProviderProfile.js";
import HomeCareBooking from "../models/HomeCareBooking.js";
import CarePlanEnrollment from "../models/CarePlanEnrollment.js";
import AmbulanceVehicle from "../models/AmbulanceVehicle.js";
import AmbulanceBooking, { ACTIVE_STATUSES as AMBULANCE_ACTIVE } from "../models/AmbulanceBooking.js";
import Pharmacy from "../models/Pharmacy.js";
import ServiceArea from "../models/ServiceArea.js";
import Order from "../models/Order.js";
import { getCoordinates } from "../utils/geo.js";
import { clearServiceAreaCache, findServiceArea } from "../utils/serviceArea.js";
import { inBackground, notifyAccountVerified } from "../utils/notify.js";
import { deleteAccountData, deletionBlockers } from "../utils/accountDeletion.js";

// profileImage lets the admin match the partner's photo with their licence before approving.
const USER_FIELDS = "fullName email mobile profileImage isActive isVerified createdAt";
// The all-users list stays light: no photos.
const LIST_USER_FIELDS = "fullName email mobile isActive isVerified createdAt";
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const invalidId = (res, id, label) => {
  if (mongoose.isValidObjectId(id)) return false;
  res.status(400).json({ message: `${label} identifier is invalid.` });
  return true;
};

// ---------- Overview ----------

export const getOverview = async (_req, res, next) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [usersByRole, ordersByStatus, pendingDoctors, pendingStores, pendingRiders, pendingLabs, pendingAmbulanceProviders, pendingAmbulances, activeAmbulanceTrips, openSafetyAlerts, ordersToday, activeAreas, pendingHomeCareProviders, newHomeCareRequests, newCarePlanRequests] =
      await Promise.all([
        User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
        Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        DoctorProfile.countDocuments({ isListed: false, user: { $exists: true } }),
        MedicalStoreProfile.countDocuments({ isListed: false }),
        DeliveryBoyProfile.countDocuments({ isApproved: { $ne: true } }),
        LabPartnerProfile.countDocuments({ isListed: false }),
        AmbulanceProviderProfile.countDocuments({ isApproved: false }),
        AmbulanceVehicle.countDocuments({ status: "pending" }),
        AmbulanceBooking.countDocuments({ status: { $in: AMBULANCE_ACTIVE } }),
        AmbulanceBooking.countDocuments({ safetyAlerts: { $elemMatch: { resolvedAt: null } } }),
        Order.countDocuments({ createdAt: { $gte: startOfDay } }),
        ServiceArea.countDocuments({ isActive: true, isBlocked: { $ne: true } }),
        HomeCareProviderProfile.countDocuments({ isApproved: false }),
        HomeCareBooking.countDocuments({ status: "requested" }),
        CarePlanEnrollment.countDocuments({ status: "requested" }),
      ]);
    const toMap = (rows) => Object.fromEntries(rows.map((row) => [row._id, row.count]));
    return res.json({
      users: toMap(usersByRole),
      orders: toMap(ordersByStatus),
      ordersToday,
      pending: { doctors: pendingDoctors, stores: pendingStores, riders: pendingRiders, labs: pendingLabs, ambulanceProviders: pendingAmbulanceProviders, ambulances: pendingAmbulances, homeCareProviders: pendingHomeCareProviders, homeCareRequests: newHomeCareRequests, carePlanRequests: newCarePlanRequests },
      ambulance: { activeTrips: activeAmbulanceTrips, openSafetyAlerts },
      activeServiceAreas: activeAreas,
    });
  } catch (error) {
    return next(error);
  }
};

// ---------- Doctors ----------

export const listDoctors = async (req, res, next) => {
  try {
    const filter = { user: { $exists: true } };
    if (req.query.status === "pending") filter.isListed = false;
    if (req.query.status === "listed") filter.isListed = true;
    const doctors = await DoctorProfile.find(filter)
      .populate("user", USER_FIELDS)
      .sort({ isListed: 1, createdAt: -1 })
      .limit(200)
      .lean();
    return res.json({ count: doctors.length, doctors: await attachLicenseInfo(doctors) });
  } catch (error) {
    return next(error);
  }
};

export const setDoctorListing = async (req, res, next) => {
  try {
    if (invalidId(res, req.params.doctorId, "Doctor")) return undefined;
    if (typeof req.body?.isListed !== "boolean") return res.status(400).json({ message: "isListed must be true or false." });
    if (req.body.isListed) {
      const existing = await DoctorProfile.findById(req.params.doctorId).select("user isListed").lean();
      const licenseError = existing && !existing.isListed ? await licenseApprovalError(existing.user) : "";
      if (licenseError) return res.status(422).json({ message: licenseError });
    }
    const doctor = await DoctorProfile.findByIdAndUpdate(
      req.params.doctorId,
      { $set: { isListed: req.body.isListed } },
      { returnDocument: "after" },
    ).populate("user", USER_FIELDS);
    if (!doctor) return res.status(404).json({ message: "Doctor was not found." });
    if (doctor.user) await User.updateOne({ _id: doctor.user._id }, { $set: { isVerified: req.body.isListed } });
    if (doctor.user && req.body.isListed) {
      inBackground(notifyAccountVerified(doctor.user._id, "Patients can now find you on Health Saathi. Set your consulting hours in the Doctor Dashboard to open bookings."));
    }
    return res.json({ message: req.body.isListed ? "Doctor verified and listed." : "Doctor unlisted.", doctor });
  } catch (error) {
    return next(error);
  }
};

// ---------- Medical stores ----------

export const listStores = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status === "pending") filter.isListed = false;
    if (req.query.status === "approved") filter.isListed = true;
    const stores = await MedicalStoreProfile.find(filter)
      .populate("user", USER_FIELDS)
      .sort({ isListed: 1, createdAt: -1 })
      .limit(200)
      .lean();
    const pharmacies = await Pharmacy.find({ owner: { $in: stores.map((store) => store.user?._id).filter(Boolean) } })
      .select("owner name address latitude longitude isActive phone")
      .lean();
    const byOwner = new Map(pharmacies.map((pharmacy) => [String(pharmacy.owner), pharmacy]));
    return res.json({
      count: stores.length,
      stores: await attachLicenseInfo(stores.map((store) => ({ ...store, pharmacy: byOwner.get(String(store.user?._id)) ?? null }))),
    });
  } catch (error) {
    return next(error);
  }
};

// Verifies a store: creates (or moves) its pharmacy at the chosen map pin and lists it.
export const approveStore = async (req, res, next) => {
  try {
    if (invalidId(res, req.params.storeId, "Store")) return undefined;
    const pin = getCoordinates(req.body || {});
    if (!pin) return res.status(400).json({ message: "Pick the store's location on the map." });
    const area = await findServiceArea(pin);
    if (!area) {
      return res.status(422).json({ message: "This location is outside every active service area. Add a service area first." });
    }
    const store = await MedicalStoreProfile.findById(req.params.storeId).populate("user", "fullName mobile");
    if (!store?.user) return res.status(404).json({ message: "Store was not found." });
    const licenseError = store.isListed ? "" : await licenseApprovalError(store.user._id);
    if (licenseError) return res.status(422).json({ message: licenseError });

    const address = typeof req.body.address === "string" && req.body.address.trim().length >= 8
      ? req.body.address.trim()
      : `${store.storeAddress}, ${store.city}`;
    const pharmacy = await Pharmacy.findOneAndUpdate(
      { owner: store.user._id },
      {
        $set: {
          name: store.storeName,
          address,
          city: store.city,
          latitude: pin.latitude,
          longitude: pin.longitude,
          isActive: true,
          isDemo: false,
        },
        $setOnInsert: { owner: store.user._id, phone: store.user.mobile },
      },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
    store.isListed = true;
    await store.save();
    await User.updateOne({ _id: store.user._id }, { $set: { isVerified: true } });
    inBackground(notifyAccountVerified(store.user._id, `${store.storeName} is now live in ${area.name}. Add your medicines from Inventory to start receiving orders.`));
    return res.json({ message: `Store approved in ${area.name}.`, store, pharmacy });
  } catch (error) {
    return next(error);
  }
};

export const suspendStore = async (req, res, next) => {
  try {
    if (invalidId(res, req.params.storeId, "Store")) return undefined;
    const store = await MedicalStoreProfile.findByIdAndUpdate(
      req.params.storeId,
      { $set: { isListed: false } },
      { returnDocument: "after" },
    );
    if (!store) return res.status(404).json({ message: "Store was not found." });
    await Pharmacy.updateOne({ owner: store.user }, { $set: { isActive: false } });
    return res.json({ message: "Store suspended. It no longer appears to customers.", store });
  } catch (error) {
    return next(error);
  }
};

// ---------- Delivery partners ----------

export const listRiders = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status === "pending") filter.isApproved = { $ne: true };
    if (req.query.status === "approved") filter.isApproved = true;
    const riders = await DeliveryBoyProfile.find(filter)
      .populate("user", USER_FIELDS)
      .sort({ isApproved: 1, createdAt: -1 })
      .limit(200)
      .lean();
    return res.json({ count: riders.length, riders: await attachLicenseInfo(riders) });
  } catch (error) {
    return next(error);
  }
};

export const setRiderApproval = async (req, res, next) => {
  try {
    if (invalidId(res, req.params.riderId, "Rider")) return undefined;
    if (typeof req.body?.isApproved !== "boolean") return res.status(400).json({ message: "isApproved must be true or false." });
    const update = { isApproved: req.body.isApproved };
    if (!req.body.isApproved) update.isOnline = false;
    if (req.body.isApproved) {
      const existing = await DeliveryBoyProfile.findById(req.params.riderId).select("user isApproved").lean();
      const licenseError = existing && !existing.isApproved ? await licenseApprovalError(existing.user) : "";
      if (licenseError) return res.status(422).json({ message: licenseError });
    }
    const rider = await DeliveryBoyProfile.findByIdAndUpdate(
      req.params.riderId,
      { $set: update },
      { returnDocument: "after" },
    ).populate("user", USER_FIELDS);
    if (!rider) return res.status(404).json({ message: "Delivery partner was not found." });
    await User.updateOne({ _id: rider.user._id }, { $set: { isVerified: req.body.isApproved } });
    if (req.body.isApproved) {
      inBackground(notifyAccountVerified(rider.user._id, "You can now go online in the Delivery Dashboard and start taking orders."));
    }
    return res.json({ message: req.body.isApproved ? "Delivery partner approved." : "Delivery partner suspended.", rider });
  } catch (error) {
    return next(error);
  }
};

// ---------- Service areas ----------

const readArea = (body, { requireAll }) => {
  const update = {};
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim().length < 2) return { error: "Enter the city or area name." };
    update.name = body.name.trim();
  }
  if (body.state !== undefined) update.state = String(body.state).trim();
  if (body.latitude !== undefined || body.longitude !== undefined) {
    const centre = getCoordinates(body);
    if (!centre) return { error: "Choose a valid centre point." };
    Object.assign(update, centre);
  }
  if (body.radiusKm !== undefined) {
    const radius = Number(body.radiusKm);
    if (!Number.isFinite(radius) || radius < 1 || radius > 100) return { error: "Radius must be between 1 and 100 km." };
    update.radiusKm = radius;
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") return { error: "isActive must be true or false." };
    update.isActive = body.isActive;
  }
  if (body.isBlocked !== undefined) {
    if (typeof body.isBlocked !== "boolean") return { error: "isBlocked must be true or false." };
    update.isBlocked = body.isBlocked;
  }
  if (requireAll && (!update.name || update.latitude === undefined || !update.radiusKm)) {
    return { error: "Name, centre point and radius are required." };
  }
  return { update };
};

export const listServiceAreas = async (_req, res, next) => {
  try {
    const areas = await ServiceArea.find().sort({ isActive: -1, name: 1 }).lean();
    return res.json({ count: areas.length, serviceAreas: areas });
  } catch (error) {
    return next(error);
  }
};

export const createServiceArea = async (req, res, next) => {
  try {
    const { update, error } = readArea(req.body || {}, { requireAll: true });
    if (error) return res.status(400).json({ message: error });
    const baseId = update.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "area";
    let areaId = baseId;
    for (let suffix = 2; await ServiceArea.exists({ areaId }); suffix += 1) areaId = `${baseId}-${suffix}`;
    const area = await ServiceArea.create({ ...update, areaId, isActive: update.isActive ?? true });
    clearServiceAreaCache();
    const message = area.isBlocked ? `${area.name} is now blocked.` : `${area.name} is now a service area.`;
    return res.status(201).json({ message, serviceArea: area });
  } catch (error) {
    return next(error);
  }
};

export const updateServiceArea = async (req, res, next) => {
  try {
    const { update, error } = readArea(req.body || {}, { requireAll: false });
    if (error) return res.status(400).json({ message: error });
    if (!Object.keys(update).length) return res.status(400).json({ message: "Nothing to update." });
    const area = await ServiceArea.findOneAndUpdate(
      { areaId: req.params.areaId },
      { $set: update },
      { returnDocument: "after", runValidators: true },
    );
    if (!area) return res.status(404).json({ message: "Service area was not found." });
    clearServiceAreaCache();
    const message = update.isBlocked === true ? `${area.name} is blocked.`
      : update.isBlocked === false ? `${area.name} is unblocked.` : "Service area updated.";
    return res.json({ message, serviceArea: area });
  } catch (error) {
    return next(error);
  }
};

export const deleteServiceArea = async (req, res, next) => {
  try {
    const area = await ServiceArea.findOneAndDelete({ areaId: req.params.areaId });
    if (!area) return res.status(404).json({ message: "Service area was not found." });
    clearServiceAreaCache();
    return res.json({ message: `${area.name} was deleted.` });
  } catch (error) {
    return next(error);
  }
};

// ---------- Orders and users ----------

export const listOrders = async (req, res, next) => {
  try {
    const filter = typeof req.query.status === "string" && req.query.status
      ? { status: { $in: req.query.status.split(",") } }
      : {};
    const orders = await Order.find(filter)
      .populate("pharmacy", "name city")
      .populate("customer", "fullName mobile")
      .populate("deliveryPartner", "fullName mobile")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return res.json({ count: orders.length, orders });
  } catch (error) {
    return next(error);
  }
};

export const listUsers = async (req, res, next) => {
  try {
    const filter = { deletedAt: { $exists: false } };
    if (typeof req.query.role === "string" && req.query.role) filter.role = req.query.role;
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 80) : "";
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ fullName: pattern }, { email: pattern }, { mobile: pattern }];
    }
    const users = await User.find(filter).select(`${LIST_USER_FIELDS} role`).sort({ createdAt: -1 }).limit(200).lean();
    return res.json({ count: users.length, users });
  } catch (error) {
    return next(error);
  }
};

export const setUserActive = async (req, res, next) => {
  try {
    if (invalidId(res, req.params.userId, "User")) return undefined;
    if (typeof req.body?.isActive !== "boolean") return res.status(400).json({ message: "isActive must be true or false." });
    if (String(req.params.userId) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot block your own account." });
    }
    const user = await User.findOneAndUpdate(
      { _id: req.params.userId, role: { $ne: "admin" } },
      { $set: { isActive: req.body.isActive } },
      { returnDocument: "after" },
    ).select(`${LIST_USER_FIELDS} role`);
    if (!user) return res.status(404).json({ message: "User was not found, or is an admin." });
    return res.json({ message: req.body.isActive ? "Account unblocked." : "Account blocked.", user });
  } catch (error) {
    return next(error);
  }
};

// Erases a user's personal data the same way "delete my account" does.
export const deleteUser = async (req, res, next) => {
  try {
    if (invalidId(res, req.params.userId, "User")) return undefined;
    if (String(req.params.userId) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot delete your own account here." });
    }
    const user = await User.findOne({ _id: req.params.userId, role: { $ne: "admin" }, deletedAt: { $exists: false } });
    if (!user) return res.status(404).json({ message: "User was not found, or is an admin." });
    const blockers = await deletionBlockers(user);
    if (blockers.length) {
      return res.status(409).json({ message: `${user.fullName} cannot be deleted yet: ${blockers.join(" ")} You can block them meanwhile.`, blockers });
    }
    const name = user.fullName;
    await deleteAccountData(user._id);
    return res.json({ message: `${name}'s account and data were deleted.` });
  } catch (error) {
    return next(error);
  }
};
