import mongoose from "mongoose";
import HomeCareService, { HOME_CARE_CATEGORIES } from "../models/HomeCareService.js";
import HomeCareBooking, { HOME_CARE_NEXT, HOME_CARE_STATUSES } from "../models/HomeCareBooking.js";
import User from "../models/User.js";
import { STARTER_HOME_CARE_SERVICES } from "../data/homeCareServices.js";
import { getCoordinates } from "../utils/geo.js";
import { findServiceArea } from "../utils/serviceArea.js";
import { resolvePerson } from "../utils/health.js";
import { inBackground, notify } from "../utils/notify.js";

const SERVICE_FIELDS = "name slug category description price durationMinutes";
const shortId = (id) => String(id).slice(-6).toUpperCase();
const when = (date) => new Date(date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// ---------- Patients ----------

export const listServices = async (_req, res, next) => {
  try {
    const services = await HomeCareService.find({ isActive: true }).select(SERVICE_FIELDS).sort({ category: 1, price: 1 }).lean();
    return res.json({ count: services.length, services, categories: HOME_CARE_CATEGORIES });
  } catch (error) {
    return next(error);
  }
};

// POST /api/home-care/bookings { serviceId, sessions, scheduledAt, address, latitude, longitude, notes, memberId }
export const createBooking = async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!mongoose.isValidObjectId(body.serviceId)) return res.status(400).json({ message: "Choose a service." });
    const service = await HomeCareService.findOne({ _id: body.serviceId, isActive: true }).lean();
    if (!service) return res.status(404).json({ message: "This service is not available." });
    const sessions = body.sessions === undefined ? 1 : Number(body.sessions);
    if (!Number.isInteger(sessions) || sessions < 1 || sessions > 30) return res.status(400).json({ message: "Choose 1 to 30 visits." });
    const scheduledAt = new Date(body.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt < new Date(Date.now() + 2 * 60 * 60 * 1000) || scheduledAt > new Date(Date.now() + 60 * 86_400_000)) {
      return res.status(400).json({ message: "Choose a time at least 2 hours from now and within 60 days." });
    }
    const address = typeof body.address === "string" ? body.address.trim() : "";
    if (address.length < 8 || address.length > 500) return res.status(400).json({ message: "Enter the full address for the visit." });
    const location = getCoordinates(body);
    if (!location) return res.status(400).json({ message: "Choose the visit location on the map." });
    if (!(await findServiceArea(location))) return res.status(422).json({ message: "Home care is not available at this location yet." });
    const person = await resolvePerson(req.user, body.memberId);
    if (person.error) return res.status(person.status).json({ message: person.error });

    const booking = await HomeCareBooking.create({
      patient: req.user._id,
      member: person.member?._id ?? null,
      patientName: person.name,
      service: service._id,
      serviceName: service.name,
      unitPrice: service.price,
      sessions,
      total: service.price * sessions,
      address,
      location,
      scheduledAt,
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : "",
    });
    const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
    inBackground(notify(admins.map((admin) => admin._id), {
      type: "homecare.new",
      title: `New home care request #${shortId(booking._id)}`,
      body: `${service.name} × ${sessions} on ${when(scheduledAt)}.`,
      link: "/admin",
      email: true,
    }));
    return res.status(201).json({ message: "Request sent. Our care team will call you to confirm.", booking });
  } catch (error) {
    return next(error);
  }
};

export const listMyBookings = async (req, res, next) => {
  try {
    const bookings = await HomeCareBooking.find({ patient: req.user._id }).sort({ scheduledAt: -1 }).limit(50).lean();
    return res.json({ count: bookings.length, bookings });
  } catch (error) {
    return next(error);
  }
};

export const cancelMyBooking = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return res.status(400).json({ message: "Booking identifier is invalid." });
    const booking = await HomeCareBooking.findOneAndUpdate(
      { _id: req.params.bookingId, patient: req.user._id, status: { $in: ["requested", "confirmed", "assigned"] } },
      { $set: { status: "cancelled", cancelledBy: "patient" } },
      { returnDocument: "after" },
    );
    if (!booking) return res.status(409).json({ message: "This booking can no longer be cancelled." });
    return res.json({ message: "Booking cancelled.", booking });
  } catch (error) {
    return next(error);
  }
};

// ---------- Admin ----------

const readService = (body, { partial }) => {
  const update = {};
  if (!partial || body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name.length < 3) return { error: "Enter the service name." };
    update.name = name.slice(0, 120);
  }
  if (!partial || body.category !== undefined) {
    if (!HOME_CARE_CATEGORIES.includes(body.category)) return { error: "Choose a category." };
    update.category = body.category;
  }
  if (!partial || body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0 || price > 100000) return { error: "Price must be 0 to 100000." };
    update.price = price;
  }
  if (body.durationMinutes !== undefined && body.durationMinutes !== "") {
    const minutes = Number(body.durationMinutes);
    if (!Number.isInteger(minutes) || minutes < 15 || minutes > 1440) return { error: "Duration must be 15 to 1440 minutes." };
    update.durationMinutes = minutes;
  }
  if (typeof body.description === "string") update.description = body.description.trim().slice(0, 1000);
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") return { error: "isActive must be true or false." };
    update.isActive = body.isActive;
  }
  return { update };
};

export const adminListServices = async (_req, res, next) => {
  try {
    const services = await HomeCareService.find().sort({ isActive: -1, category: 1, name: 1 }).lean();
    return res.json({ count: services.length, services });
  } catch (error) {
    return next(error);
  }
};

export const adminCreateService = async (req, res, next) => {
  try {
    const { update, error } = readService(req.body || {}, { partial: false });
    if (error) return res.status(400).json({ message: error });
    const slug = update.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
    if (await HomeCareService.exists({ slug })) return res.status(409).json({ message: "A service with this name already exists." });
    const service = await HomeCareService.create({ ...update, slug });
    return res.status(201).json({ message: "Service added.", service });
  } catch (error) {
    return next(error);
  }
};

export const adminUpdateService = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.serviceId)) return res.status(400).json({ message: "Service identifier is invalid." });
    const { update, error } = readService(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ message: error });
    const service = await HomeCareService.findByIdAndUpdate(req.params.serviceId, { $set: update }, { returnDocument: "after", runValidators: true });
    if (!service) return res.status(404).json({ message: "Service was not found." });
    return res.json({ message: "Service updated.", service });
  } catch (error) {
    return next(error);
  }
};

export const adminImportStarterServices = async (_req, res, next) => {
  try {
    let added = 0;
    for (const service of STARTER_HOME_CARE_SERVICES) {
      const result = await HomeCareService.updateOne({ slug: service.slug }, { $setOnInsert: service }, { upsert: true });
      added += result.upsertedCount;
    }
    return res.json({ message: added ? `${added} starter services added.` : "Starter services are already there.", added });
  } catch (error) {
    return next(error);
  }
};

export const adminListBookings = async (req, res, next) => {
  try {
    const filter = {};
    if (HOME_CARE_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (req.query.status === "open") filter.status = { $in: ["requested", "confirmed", "assigned"] };
    const bookings = await HomeCareBooking.find(filter).populate("patient", "fullName mobile email").sort({ scheduledAt: 1 }).limit(200).lean();
    return res.json({ count: bookings.length, bookings });
  } catch (error) {
    return next(error);
  }
};

const STATUS_MESSAGES = {
  confirmed: (b) => [`Home care confirmed for ${when(b.scheduledAt)}`, `${b.serviceName}. We will share the caregiver's details before the visit.`],
  assigned: (b) => [`${b.caregiver?.name} will visit on ${when(b.scheduledAt)}`, `${b.serviceName}. Caregiver's phone: ${b.caregiver?.phone}.`],
  completed: (b) => ["Home care visit completed", `${b.serviceName}. Thank you for choosing Health Saathi.`],
  cancelled: (b) => ["Home care booking cancelled", b.adminNote || `${b.serviceName} on ${when(b.scheduledAt)} was cancelled by our team.`],
};

// PATCH /api/admin/home-care/bookings/:id { status, caregiverName, caregiverPhone, adminNote }
export const adminUpdateBooking = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return res.status(400).json({ message: "Booking identifier is invalid." });
    const booking = await HomeCareBooking.findById(req.params.bookingId);
    if (!booking) return res.status(404).json({ message: "Booking was not found." });
    const { status, caregiverName, caregiverPhone, adminNote } = req.body || {};
    if (!HOME_CARE_NEXT[booking.status]?.includes(status)) {
      return res.status(409).json({ message: `A ${booking.status} booking cannot become ${status}.` });
    }
    if (status === "assigned") {
      const name = typeof caregiverName === "string" ? caregiverName.trim() : "";
      const phone = typeof caregiverPhone === "string" ? caregiverPhone.trim() : "";
      if (name.length < 2 || !/^\+?[0-9]{8,15}$/.test(phone)) return res.status(400).json({ message: "Enter the caregiver's name and mobile number." });
      booking.caregiver = { name, phone };
    }
    if (typeof adminNote === "string") booking.adminNote = adminNote.trim().slice(0, 500);
    booking.status = status;
    if (status === "cancelled") booking.cancelledBy = "admin";
    await booking.save();
    const [title, body] = STATUS_MESSAGES[status](booking);
    inBackground(notify(booking.patient, { type: `homecare.${status}`, title, body, link: "/home-care", email: status !== "completed" }));
    return res.json({ message: `Booking ${status}.`, booking });
  } catch (error) {
    return next(error);
  }
};
