import mongoose from "mongoose";
import LabBooking, { canMoveLabBooking } from "../models/LabBooking.js";
import LabOffering from "../models/LabOffering.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import LabTest from "../models/LabTest.js";
import { normaliseAvailability } from "../utils/slots.js";
import { MAX_PRESCRIPTION_BYTES, saveFile } from "../utils/prescriptionFiles.js";
import { inBackground } from "../utils/notify.js";
import { isBookableSlot, notifyPatientOfLabStatus, refundLabIfPaid } from "../utils/labBookings.js";

export const LAB_REPORT_BUCKET = "lab_reports";
const MOBILE = /^[6-9]\d{9}$/;
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const BOOKING_FIELDS = "-payment.razorpayOrderId -payment.razorpayPaymentId -payment.refundId -report.fileId";

const myLab = async (req, res) => {
  const lab = await LabPartnerProfile.findOne({ user: req.user._id });
  if (!lab) res.status(404).json({ message: "Lab profile was not found." });
  return lab;
};

export const getLabStatus = async (req, res, next) => {
  try {
    const lab = await myLab(req, res);
    if (!lab) return undefined;
    const [offerings, catalogue, counts] = await Promise.all([
      LabOffering.find({ lab: lab._id }).populate("test", "name slug category isPackage isActive reportTimeHours").lean(),
      LabTest.find({ isActive: true }).select("name slug category isPackage").sort({ isPackage: -1, name: 1 }).lean(),
      LabBooking.aggregate([{ $match: { lab: lab._id } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);
    return res.json({
      lab,
      offerings: offerings.filter((offering) => offering.test),
      catalogue,
      counts: Object.fromEntries(counts.map((row) => [row._id, row.count])),
    });
  } catch (error) {
    return next(error);
  }
};

// Home collection settings and weekly opening hours.
export const updateLabSettings = async (req, res, next) => {
  try {
    const lab = await myLab(req, res);
    if (!lab) return undefined;
    const body = req.body || {};
    if (body.homeCollection !== undefined) {
      const settings = body.homeCollection || {};
      const radiusKm = Number(settings.radiusKm);
      const baseCharge = Number(settings.baseCharge);
      const perKmCharge = Number(settings.perKmCharge);
      if (typeof settings.isAvailable !== "boolean") return res.status(400).json({ message: "Say whether you offer home collection." });
      if (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 50) return res.status(400).json({ message: "Collection radius must be 1 to 50 km." });
      if (!Number.isFinite(baseCharge) || baseCharge < 0 || baseCharge > 2000) return res.status(400).json({ message: "Base charge must be ₹0 to ₹2000." });
      if (!Number.isFinite(perKmCharge) || perKmCharge < 0 || perKmCharge > 200) return res.status(400).json({ message: "Per-km charge must be ₹0 to ₹200." });
      lab.homeCollection = { isAvailable: settings.isAvailable, radiusKm, baseCharge, perKmCharge };
    }
    if (body.availability !== undefined) {
      const { availability, error } = normaliseAvailability(body.availability);
      if (error) return res.status(400).json({ message: error });
      const slotCapacity = Number(body.availability.slotCapacity ?? lab.availability?.slotCapacity ?? 3);
      if (!Number.isInteger(slotCapacity) || slotCapacity < 1 || slotCapacity > 50) return res.status(400).json({ message: "Bookings per slot must be 1 to 50." });
      lab.availability = { ...availability, slotCapacity };
    }
    await lab.save();
    return res.json({ message: "Settings saved.", lab });
  } catch (error) {
    return next(error);
  }
};

export const upsertOffering = async (req, res, next) => {
  try {
    const lab = await myLab(req, res);
    if (!lab) return undefined;
    if (!mongoose.isValidObjectId(req.params.testId)) return res.status(400).json({ message: "Test identifier is invalid." });
    const test = await LabTest.findOne({ _id: req.params.testId, isActive: true }).select("name").lean();
    if (!test) return res.status(404).json({ message: "Test was not found in the catalogue." });
    const body = req.body || {};
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 1 || price > 200000) return res.status(400).json({ message: "Enter your price in rupees." });
    const update = { price: Math.round(price) };
    if (body.mrp !== undefined && body.mrp !== "" && body.mrp !== null) {
      const mrp = Number(body.mrp);
      if (!Number.isFinite(mrp) || mrp < price) return res.status(400).json({ message: "MRP must be at least your price." });
      update.mrp = Math.round(mrp);
    } else {
      update.mrp = undefined;
    }
    for (const key of ["homeCollection", "isAvailable"]) {
      if (body[key] !== undefined) {
        if (typeof body[key] !== "boolean") return res.status(400).json({ message: `${key} must be true or false.` });
        update[key] = body[key];
      }
    }
    if (body.reportTimeHours !== undefined && body.reportTimeHours !== "") {
      const hours = Number(body.reportTimeHours);
      if (!Number.isFinite(hours) || hours < 1 || hours > 720) return res.status(400).json({ message: "Report time must be 1 to 720 hours." });
      update.reportTimeHours = hours;
    }
    const offering = await LabOffering.findOneAndUpdate(
      { lab: lab._id, test: test._id },
      { $set: update, $setOnInsert: { lab: lab._id, test: test._id } },
      { upsert: true, returnDocument: "after", runValidators: true },
    ).populate("test", "name slug category isPackage");
    return res.json({ message: `Price saved for ${test.name}.`, offering });
  } catch (error) {
    return next(error);
  }
};

export const removeOffering = async (req, res, next) => {
  try {
    const lab = await myLab(req, res);
    if (!lab) return undefined;
    if (!mongoose.isValidObjectId(req.params.testId)) return res.status(400).json({ message: "Test identifier is invalid." });
    await LabOffering.deleteOne({ lab: lab._id, test: req.params.testId });
    return res.json({ message: "Test removed from your lab." });
  } catch (error) {
    return next(error);
  }
};

export const listLabBookings = async (req, res, next) => {
  try {
    const lab = await myLab(req, res);
    if (!lab) return undefined;
    const filter = { lab: lab._id, status: { $ne: "payment_pending" } };
    if (req.query.scope === "active") filter.status = { $in: ["pending", "confirmed", "rescheduled", "collector_assigned", "sample_collected", "processing", "sample_rejected"] };
    if (req.query.scope === "done") filter.status = { $in: ["report_ready", "completed", "rejected", "cancelled"] };
    const bookings = await LabBooking.find(filter)
      .select(BOOKING_FIELDS)
      .populate("patient", "fullName mobile")
      .sort({ scheduledAt: 1 })
      .limit(200)
      .lean();
    return res.json({ count: bookings.length, bookings: bookings.map((booking) => ({ ...booking, hasReport: Boolean(booking.report?.uploadedAt) })) });
  } catch (error) {
    return next(error);
  }
};

const myBooking = async (req, res, lab) => {
  if (!mongoose.isValidObjectId(req.params.bookingId)) {
    res.status(400).json({ message: "Booking identifier is invalid." });
    return null;
  }
  const booking = await LabBooking.findOne({ _id: req.params.bookingId, lab: lab._id, status: { $ne: "payment_pending" } });
  if (!booking) res.status(404).json({ message: "Booking was not found." });
  return booking;
};

const move = async (booking, status, note = "") => {
  booking.status = status;
  booking.statusHistory.push({ status, note: note || undefined });
  await booking.save();
};

// One endpoint for the lab's next step: confirm, reject, assign a collector, mark collected,
// processing, sample rejected, reschedule or complete. Only allowed transitions pass.
export const updateLabBooking = async (req, res, next) => {
  try {
    const lab = await myLab(req, res);
    if (!lab) return undefined;
    const booking = await myBooking(req, res, lab);
    if (!booking) return undefined;
    const body = req.body || {};
    const status = body.status;
    if (!canMoveLabBooking(booking.status, status) || status === "report_ready" || status === "cancelled") {
      return res.status(409).json({ message: "That step is not possible at this booking's stage." });
    }
    const note = text(body.note, 300);
    let extra = "";

    if (status === "rejected" || status === "sample_rejected") {
      if (note.length < 5) return res.status(400).json({ message: "Tell the patient why." });
      booking.reason = note;
      extra = note;
    }
    if (status === "collector_assigned") {
      if (booking.collectionType !== "home") return res.status(400).json({ message: "Collectors are for home collection only." });
      const name = text(body.collector?.name, 120);
      const mobile = text(body.collector?.mobile, 15);
      if (name.length < 2 || !MOBILE.test(mobile)) return res.status(400).json({ message: "Enter the collector's name and 10-digit mobile." });
      booking.collector = { name, mobile, assignedAt: new Date() };
      extra = `${name} (${mobile}) will collect the sample.`;
    }
    if (status === "sample_collected") booking.sampleCollectedAt = new Date();
    if (status === "rescheduled") {
      const moment = new Date(body.scheduledAt);
      if (!(await isBookableSlot(lab, moment))) return res.status(400).json({ message: "Choose a free slot in your opening hours." });
      booking.scheduledAt = moment;
      extra = `New time: ${moment.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}.`;
    }
    if (status === "completed" && !booking.report?.uploadedAt) {
      return res.status(409).json({ message: "Upload the report before completing." });
    }

    await move(booking, status, note);
    if (status === "rejected") await refundLabIfPaid(booking);
    inBackground(notifyPatientOfLabStatus(booking, extra));
    return res.json({ message: "Booking updated.", booking });
  } catch (error) {
    return next(error);
  }
};

// Body: { fileName, data (base64 PDF), verifiedBy }. Only a PDF signed off by the pathologist is accepted.
export const uploadLabReport = async (req, res, next) => {
  try {
    const lab = await myLab(req, res);
    if (!lab) return undefined;
    const booking = await myBooking(req, res, lab);
    if (!booking) return undefined;
    if (!["sample_collected", "processing", "report_ready"].includes(booking.status)) {
      return res.status(409).json({ message: "Upload the report after the sample is collected." });
    }
    const verifiedBy = text(req.body?.verifiedBy, 120) || lab.pathologistName;
    if (req.body?.confirmVerified !== true) {
      return res.status(400).json({ message: "Confirm that the pathologist has verified this report." });
    }
    const base64 = String(req.body?.data ?? "").replace(/^data:[^;]+;base64,/, "");
    if (!base64 || !/^[A-Za-z0-9+/]+=*$/.test(base64)) return res.status(400).json({ message: "Choose the report PDF." });
    const buffer = Buffer.from(base64, "base64");
    if (buffer.length > MAX_PRESCRIPTION_BYTES) return res.status(413).json({ message: "Reports must be 5 MB or smaller." });
    if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") return res.status(415).json({ message: "Reports must be PDF files." });

    const fileName = (text(req.body?.fileName, 120) || `report-${booking._id}.pdf`).replace(/[^\w.\- ]+/g, "_");
    const fileId = await saveFile(buffer, { fileName, mimeType: "application/pdf", ownerId: booking.patient }, LAB_REPORT_BUCKET);
    booking.report = { fileId, fileName, mimeType: "application/pdf", size: buffer.length, uploadedAt: new Date(), verifiedBy };
    const firstTime = booking.status !== "report_ready";
    if (firstTime) {
      if (booking.status === "sample_collected") booking.statusHistory.push({ status: "processing" });
      await move(booking, "report_ready", `Verified by ${verifiedBy}`);
    } else {
      await booking.save();
    }
    inBackground(notifyPatientOfLabStatus(booking, firstTime ? "" : "The lab uploaded a corrected report."));
    return res.status(201).json({ message: "Report uploaded and sent to the patient.", booking });
  } catch (error) {
    return next(error);
  }
};
