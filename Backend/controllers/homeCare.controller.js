import mongoose from "mongoose";
import HomeCareService, { HOME_CARE_CATEGORIES } from "../models/HomeCareService.js";
import HomeCareBooking, { HOME_CARE_NEXT, HOME_CARE_STATUSES } from "../models/HomeCareBooking.js";
import User from "../models/User.js";
import HomeCareProviderProfile from "../models/HomeCareProviderProfile.js";
import { STARTER_HOME_CARE_SERVICES } from "../data/homeCareServices.js";
import { getCoordinates } from "../utils/geo.js";
import { findServiceArea } from "../utils/serviceArea.js";
import { resolvePerson } from "../utils/health.js";
import { inBackground, notify, notifyAccountVerified } from "../utils/notify.js";
import { attachLicenseInfo, licenseApprovalError } from "./license.controller.js";

const SERVICE_FIELDS = "name slug category description price durationMinutes rating reviews";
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
    const bookings = await HomeCareBooking.find(filter).populate("patient", "fullName mobile email").populate("provider", "fullName mobile").sort({ scheduledAt: 1 }).limit(200).lean();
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
      const { providerId } = req.body || {};
      if (providerId) {
        // A registered, approved home care partner: their name and phone come from their account.
        if (!mongoose.isValidObjectId(providerId)) return res.status(400).json({ message: "Partner identifier is invalid." });
        const profile = await HomeCareProviderProfile.findOne({ user: providerId, isApproved: true }).populate("user", "fullName mobile isActive").lean();
        if (!profile?.user?.isActive) return res.status(422).json({ message: "Choose an approved, active home care partner." });
        booking.provider = profile.user._id;
        booking.caregiver = { name: profile.providerType === "agency" ? profile.providerName : profile.user.fullName, phone: profile.user.mobile };
      } else {
        const name = typeof caregiverName === "string" ? caregiverName.trim() : "";
        const phone = typeof caregiverPhone === "string" ? caregiverPhone.trim() : "";
        if (name.length < 2 || !/^\+?[0-9]{8,15}$/.test(phone)) return res.status(400).json({ message: "Choose a home care partner or enter the caregiver's name and mobile number." });
        booking.provider = null;
        booking.caregiver = { name, phone };
      }
    }
    if (typeof adminNote === "string") booking.adminNote = adminNote.trim().slice(0, 500);
    booking.status = status;
    if (status === "cancelled") booking.cancelledBy = "admin";
    if (status === "completed") booking.completedAt = new Date();
    await booking.save();
    const [title, body] = STATUS_MESSAGES[status](booking);
    inBackground(notify(booking.patient, { type: `homecare.${status}`, title, body, link: "/home-care", email: status !== "completed" }));
    if (booking.provider && (status === "assigned" || status === "cancelled")) {
      inBackground(notify(booking.provider, {
        type: `homecare.partner_${status}`,
        title: status === "assigned" ? `New home visit #${shortId(booking._id)} on ${when(booking.scheduledAt)}` : `Home visit #${shortId(booking._id)} was cancelled`,
        body: status === "assigned" ? `${booking.serviceName} × ${booking.sessions} for ${booking.patientName || "the patient"}.` : `${booking.serviceName} on ${when(booking.scheduledAt)}.`,
        link: "/home-care/partner",
        email: true,
      }));
    }
    return res.json({ message: `Booking ${status}.`, booking });
  } catch (error) {
    return next(error);
  }
};

// ---------- Home care partners (admin) ----------

const PROVIDER_USER_FIELDS = "fullName email mobile profileImage isActive isVerified createdAt";

// GET /api/admin/home-care/providers?status=pending|approved
export const adminListProviders = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status === "pending") filter.isApproved = false;
    if (req.query.status === "approved") filter.isApproved = true;
    const providers = await HomeCareProviderProfile.find(filter).populate("user", PROVIDER_USER_FIELDS).sort({ isApproved: 1, createdAt: -1 }).limit(200).lean();
    const open = await HomeCareBooking.aggregate([
      { $match: { provider: { $in: providers.map((item) => item.user?._id).filter(Boolean) }, status: "assigned" } },
      { $group: { _id: "$provider", count: { $sum: 1 } } },
    ]);
    const openBy = new Map(open.map((row) => [String(row._id), row.count]));
    const rows = providers.map((item) => ({ ...item, openVisits: openBy.get(String(item.user?._id)) ?? 0 }));
    return res.json({ count: rows.length, providers: await attachLicenseInfo(rows) });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/admin/home-care/providers/:providerId/approval { isApproved }
export const adminSetProviderApproval = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.providerId)) return res.status(400).json({ message: "Partner identifier is invalid." });
    if (typeof req.body?.isApproved !== "boolean") return res.status(400).json({ message: "isApproved must be true or false." });
    const provider = await HomeCareProviderProfile.findById(req.params.providerId);
    if (!provider) return res.status(404).json({ message: "Home care partner was not found." });
    const licenseError = req.body.isApproved && !provider.isApproved ? await licenseApprovalError(provider.user) : "";
    if (licenseError) return res.status(422).json({ message: licenseError });
    const wasApproved = provider.isApproved;
    provider.isApproved = req.body.isApproved;
    if (req.body.isApproved) provider.approvedAt = provider.approvedAt ?? new Date();
    await provider.save();
    await User.updateOne({ _id: provider.user }, { $set: { isVerified: req.body.isApproved } });
    if (req.body.isApproved && !wasApproved) {
      inBackground(notifyAccountVerified(provider.user, "Your home care partner account is verified. Our team will now assign home visits to you."));
    }
    return res.json({ message: req.body.isApproved ? "Home care partner approved." : "Home care partner suspended.", provider });
  } catch (error) {
    return next(error);
  }
};

// ---------- Home care partners (their own dashboard) ----------

const partnerProfile = (userId) => HomeCareProviderProfile.findOne({ user: userId });

// GET /api/home-care/partner/me: profile + counts for the dashboard header.
export const partnerSummary = async (req, res, next) => {
  try {
    const profile = await partnerProfile(req.user._id).lean();
    if (!profile) return res.status(404).json({ message: "Home care partner profile was not found." });
    const [upcoming, completed] = await Promise.all([
      HomeCareBooking.countDocuments({ provider: req.user._id, status: "assigned" }),
      HomeCareBooking.countDocuments({ provider: req.user._id, status: "completed" }),
    ]);
    return res.json({ profile, counts: { upcoming, completed } });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/home-care/partner/availability { isAvailable }
export const partnerSetAvailability = async (req, res, next) => {
  try {
    if (typeof req.body?.isAvailable !== "boolean") return res.status(400).json({ message: "isAvailable must be true or false." });
    const profile = await HomeCareProviderProfile.findOneAndUpdate(
      { user: req.user._id },
      { $set: { isAvailable: req.body.isAvailable } },
      { returnDocument: "after" },
    ).lean();
    if (!profile) return res.status(404).json({ message: "Home care partner profile was not found." });
    return res.json({ message: req.body.isAvailable ? "You are available for new visits." : "You will not get new visits until you switch back on.", profile });
  } catch (error) {
    return next(error);
  }
};

// GET /api/home-care/partner/bookings?status=assigned|completed|cancelled
export const partnerListBookings = async (req, res, next) => {
  try {
    const filter = { provider: req.user._id };
    if (["assigned", "completed", "cancelled"].includes(req.query.status)) filter.status = req.query.status;
    const bookings = await HomeCareBooking.find(filter)
      .select("patientName serviceName sessions unitPrice total address location scheduledAt notes status caregiver completedAt createdAt")
      .populate("patient", "mobile")
      .sort({ status: 1, scheduledAt: 1 })
      .limit(200)
      .lean();
    // The patient's phone is shared only while the visit is upcoming.
    const rows = bookings.map(({ patient, ...booking }) => ({ ...booking, patientMobile: booking.status === "assigned" ? patient?.mobile ?? "" : "" }));
    return res.json({ count: rows.length, bookings: rows });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/home-care/partner/bookings/:bookingId/complete
export const partnerCompleteBooking = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return res.status(400).json({ message: "Booking identifier is invalid." });
    const booking = await HomeCareBooking.findOneAndUpdate(
      { _id: req.params.bookingId, provider: req.user._id, status: "assigned", scheduledAt: { $lte: new Date(Date.now() + 60 * 60 * 1000) } },
      { $set: { status: "completed", completedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!booking) return res.status(409).json({ message: "Only an assigned visit can be marked done, from 1 hour before its time." });
    const [title, body] = STATUS_MESSAGES.completed(booking);
    inBackground(notify(booking.patient, { type: "homecare.completed", title, body, link: "/home-care" }));
    return res.json({ message: "Visit marked as completed.", booking });
  } catch (error) {
    return next(error);
  }
};
