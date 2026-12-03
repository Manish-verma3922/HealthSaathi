import mongoose from "mongoose";
import RxRequest from "../models/RxRequest.js";
import Prescription, { prescriptionExpiry } from "../models/Prescription.js";
import Pharmacy from "../models/Pharmacy.js";
import Medicine, { notExpired } from "../models/Medicine.js";
import { resolvePerson } from "../utils/health.js";
import { inBackground, notify } from "../utils/notify.js";
import { mediaUrl } from "../utils/media.js";

const OPEN = ["requested", "quoted"];
const shortId = (id) => String(id).slice(-6).toUpperCase();
const quoteTotal = (items) => Math.round(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) / 100;
const withTotal = (request) => ({ ...request, total: quoteTotal(request.items ?? []) });

// ---------- Patient ----------

// POST /api/rx-requests { pharmacyId, prescriptionId, note, memberId }
export const createRxRequest = async (req, res, next) => {
  try {
    const { pharmacyId, prescriptionId, note, memberId } = req.body || {};
    if (!mongoose.isValidObjectId(pharmacyId)) return res.status(400).json({ message: "Choose a pharmacy." });
    if (!mongoose.isValidObjectId(prescriptionId)) return res.status(400).json({ message: "Upload your prescription first." });
    const [pharmacy, prescription, person] = await Promise.all([
      Pharmacy.findOne({ _id: pharmacyId, isActive: true }).select("name owner").lean(),
      Prescription.findOne({ _id: prescriptionId, patient: req.user._id }).lean(),
      resolvePerson(req.user, memberId),
    ]);
    if (!pharmacy) return res.status(404).json({ message: "This pharmacy is not available." });
    if (!prescription) return res.status(404).json({ message: "Prescription was not found." });
    if (person.error) return res.status(person.status).json({ message: person.error });
    if (prescriptionExpiry(prescription) <= new Date()) return res.status(422).json({ message: "This prescription has expired. Upload a recent one." });
    const open = await RxRequest.countDocuments({ patient: req.user._id, status: { $in: OPEN } });
    if (open >= 5) return res.status(409).json({ message: "You already have 5 open requests. Wait for a reply or cancel one." });

    const request = await RxRequest.create({
      patient: req.user._id,
      member: person.member?._id ?? null,
      patientName: person.name,
      pharmacy: pharmacy._id,
      prescription: prescription._id,
      note: typeof note === "string" ? note.trim().slice(0, 500) : "",
    });
    inBackground(notify(pharmacy.owner, {
      type: "rx.request",
      title: `New prescription to quote #${shortId(request._id)}`,
      body: "A customer sent a prescription. Pick the medicines from your stock and send a quote.",
      link: "/store/orders",
      email: true,
    }));
    return res.status(201).json({ message: "Sent to the pharmacy. You will get the price list shortly.", request: withTotal(request.toObject()) });
  } catch (error) {
    return next(error);
  }
};

export const listMyRxRequests = async (req, res, next) => {
  try {
    const requests = await RxRequest.find({ patient: req.user._id })
      .populate("pharmacy", "name address city phone")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.json({ count: requests.length, requests: requests.map(withTotal) });
  } catch (error) {
    return next(error);
  }
};

const findMine = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.requestId)) {
    res.status(400).json({ message: "Request identifier is invalid." });
    return null;
  }
  const request = await RxRequest.findOne({ _id: req.params.requestId, patient: req.user._id });
  if (!request) res.status(404).json({ message: "Request was not found." });
  return request;
};

export const cancelMyRxRequest = async (req, res, next) => {
  try {
    const request = await findMine(req, res);
    if (!request) return undefined;
    if (!OPEN.includes(request.status)) return res.status(409).json({ message: "This request is already closed." });
    request.status = "cancelled";
    request.respondedAt = new Date();
    await request.save();
    return res.json({ message: "Request cancelled.", request: withTotal(request.toObject()) });
  } catch (error) {
    return next(error);
  }
};

// Accepting returns the quoted medicines (with current stock and price) for the cart and checkout.
export const acceptRxQuote = async (req, res, next) => {
  try {
    const request = await findMine(req, res);
    if (!request) return undefined;
    if (request.status !== "quoted") return res.status(409).json({ message: "There is no quote to accept yet." });
    const medicines = await Medicine.find({
      _id: { $in: request.items.map((item) => item.medicine) }, isActive: true, ...notExpired(),
    }).populate("pharmacy", "name address city latitude longitude stationId").lean();
    const byId = new Map(medicines.map((medicine) => [String(medicine._id), medicine]));
    const cart = request.items.map((item) => {
      const medicine = byId.get(String(item.medicine));
      if (!medicine || medicine.stockQuantity < 1) return null;
      return {
        ...medicine,
        image: mediaUrl(req, "medicine", medicine._id, medicine.image),
        quantity: Math.min(item.quantity, medicine.stockQuantity),
      };
    }).filter(Boolean);
    if (!cart.length) return res.status(409).json({ message: "These medicines are no longer in stock. Ask the pharmacy for a new quote." });
    request.status = "accepted";
    request.respondedAt = new Date();
    await request.save();
    return res.json({
      message: "Quote accepted. Review your cart and check out.",
      request: withTotal(request.toObject()),
      cart,
      prescriptionId: request.prescription,
      memberId: request.member,
    });
  } catch (error) {
    return next(error);
  }
};

// ---------- Store ----------

export const listStoreRxRequests = async (req, res, next) => {
  try {
    const filter = { pharmacy: req.pharmacy._id };
    if (req.query.status === "open") filter.status = { $in: OPEN };
    const requests = await RxRequest.find(filter)
      .populate("patient", "fullName mobile")
      .populate("prescription", "fileName mimeType")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ count: requests.length, requests: requests.map(withTotal) });
  } catch (error) {
    return next(error);
  }
};

const findForStore = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.requestId)) {
    res.status(400).json({ message: "Request identifier is invalid." });
    return null;
  }
  const request = await RxRequest.findOne({ _id: req.params.requestId, pharmacy: req.pharmacy._id });
  if (!request) res.status(404).json({ message: "Request was not found." });
  return request;
};

// POST /api/store/rx-requests/:id/quote { items: [{ medicineId, quantity }], note }
export const quoteRxRequest = async (req, res, next) => {
  try {
    const request = await findForStore(req, res);
    if (!request) return undefined;
    if (!OPEN.includes(request.status)) return res.status(409).json({ message: "This request is already closed." });
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (!items.length || items.length > 20) return res.status(400).json({ message: "Add 1 to 20 medicines from your stock." });
    if (items.some((item) => !mongoose.isValidObjectId(item?.medicineId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)) {
      return res.status(400).json({ message: "Each medicine needs a quantity from 1 to 20." });
    }
    const ids = items.map((item) => String(item.medicineId));
    if (new Set(ids).size !== ids.length) return res.status(400).json({ message: "Each medicine can appear only once." });
    const medicines = await Medicine.find({ _id: { $in: ids }, pharmacy: req.pharmacy._id, isActive: true, ...notExpired() }).lean();
    if (medicines.length !== ids.length) return res.status(400).json({ message: "Quote only active, in-date medicines from your own inventory." });
    const byId = new Map(medicines.map((medicine) => [String(medicine._id), medicine]));
    request.items = items.map((item) => {
      const medicine = byId.get(String(item.medicineId));
      return { medicine: medicine._id, name: medicine.name, quantity: item.quantity, unitPrice: medicine.price };
    });
    request.storeNote = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : "";
    request.status = "quoted";
    request.quotedAt = new Date();
    await request.save();
    inBackground(notify(request.patient, {
      type: "rx.quoted",
      title: `${req.pharmacy.name} sent your price list`,
      body: `${request.items.length} medicine${request.items.length > 1 ? "s" : ""} · ₹${quoteTotal(request.items)}. Accept it to check out.`,
      link: "/rx-requests",
      email: true,
    }));
    return res.json({ message: "Quote sent to the customer.", request: withTotal(request.toObject()) });
  } catch (error) {
    return next(error);
  }
};

export const declineRxRequest = async (req, res, next) => {
  try {
    const request = await findForStore(req, res);
    if (!request) return undefined;
    if (!OPEN.includes(request.status)) return res.status(409).json({ message: "This request is already closed." });
    request.status = "declined";
    request.storeNote = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : "";
    request.respondedAt = new Date();
    await request.save();
    inBackground(notify(request.patient, {
      type: "rx.declined",
      title: `${req.pharmacy.name} could not fill your prescription`,
      body: request.storeNote || "Try another pharmacy nearby.",
      link: "/rx-requests",
    }));
    return res.json({ message: "Request declined.", request: withTotal(request.toObject()) });
  } catch (error) {
    return next(error);
  }
};
