import mongoose from "mongoose";
import BloodDonor, { BLOOD_GROUPS } from "../models/BloodDonor.js";
import BloodRequest from "../models/BloodRequest.js";
import User from "../models/User.js";
import { distanceInKm, getCoordinates } from "../utils/geo.js";
import { istParts, isDate } from "../utils/istTime.js";
import { COMPATIBLE_DONORS, NOTIFY_RADIUS_KM, boxAround, canGiveTo, isEligible } from "../utils/blood.js";
import { inBackground, notify } from "../utils/notify.js";

const MAX_OPEN_REQUESTS = 3;
const today = () => istParts().date;
const shortId = (id) => String(id).slice(-6).toUpperCase();
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const PHONE = /^\+?[0-9]{10,13}$/;

const donorView = (donor) => donor && {
  bloodGroup: donor.bloodGroup,
  city: donor.city,
  latitude: donor.latitude,
  longitude: donor.longitude,
  lastDonatedOn: donor.lastDonatedOn,
  isAvailable: donor.isAvailable,
  donations: donor.donations,
  canDonateNow: isEligible(donor.lastDonatedOn, today()),
};

// ---------- Donors ----------

export const getMyDonor = async (req, res, next) => {
  try {
    const donor = await BloodDonor.findOne({ user: req.user._id }).lean();
    return res.json({ donor: donorView(donor) });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/blood/donor { bloodGroup, city, latitude, longitude, lastDonatedOn, isAvailable }
export const saveMyDonor = async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!BLOOD_GROUPS.includes(body.bloodGroup)) return res.status(400).json({ message: "Choose your blood group." });
    const city = text(body.city, 100);
    if (city.length < 2) return res.status(400).json({ message: "Enter your city." });
    const location = getCoordinates(body);
    if (!location) return res.status(400).json({ message: "Choose your location on the map so nearby requests reach you." });
    const lastDonatedOn = body.lastDonatedOn ? String(body.lastDonatedOn) : "";
    if (lastDonatedOn && (!isDate(lastDonatedOn) || lastDonatedOn > today())) return res.status(400).json({ message: "Enter a valid last donation date." });
    const isAvailable = body.isAvailable === undefined ? true : body.isAvailable === true;
    const donor = await BloodDonor.findOneAndUpdate(
      { user: req.user._id },
      { $set: { bloodGroup: body.bloodGroup, city, ...location, lastDonatedOn, isAvailable } },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    return res.json({ message: isAvailable ? "Thank you! You are now a blood donor on Health Saathi." : "Saved. You will not get requests until you turn availability on.", donor: donorView(donor) });
  } catch (error) {
    return next(error);
  }
};

export const deleteMyDonor = async (req, res, next) => {
  try {
    await BloodDonor.deleteOne({ user: req.user._id });
    return res.json({ message: "You are no longer listed as a blood donor." });
  } catch (error) {
    return next(error);
  }
};

// Public: how many available donors could give to this blood group near a place (no personal data).
// GET /api/blood/donors/count?bloodGroup=B%2B&latitude=&longitude=
export const countDonors = async (req, res, next) => {
  try {
    const location = getCoordinates(req.query);
    if (!location) return res.status(400).json({ message: "Choose a location." });
    const group = req.query.bloodGroup;
    const groups = BLOOD_GROUPS.includes(group) ? COMPATIBLE_DONORS[group] : BLOOD_GROUPS;
    const donors = await BloodDonor.find({ isAvailable: true, bloodGroup: { $in: groups }, ...boxAround(location, NOTIFY_RADIUS_KM) })
      .select("bloodGroup latitude longitude lastDonatedOn").limit(5000).lean();
    const near = donors.filter((donor) => distanceInKm(location, donor) <= NOTIFY_RADIUS_KM && isEligible(donor.lastDonatedOn, today()));
    const byGroup = Object.fromEntries(BLOOD_GROUPS.map((item) => [item, near.filter((donor) => donor.bloodGroup === item).length]));
    return res.json({ radiusKm: NOTIFY_RADIUS_KM, total: near.length, byGroup });
  } catch (error) {
    return next(error);
  }
};

// ---------- Requests ----------

// POST /api/blood/requests { patientName, bloodGroup, units, hospital, city, latitude, longitude, neededBy, contactPhone, note }
export const createRequest = async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!BLOOD_GROUPS.includes(body.bloodGroup)) return res.status(400).json({ message: "Choose the blood group needed." });
    const units = Number(body.units ?? 1);
    if (!Number.isInteger(units) || units < 1 || units > 10) return res.status(400).json({ message: "Units must be 1 to 10." });
    const patientName = text(body.patientName, 120);
    const hospital = text(body.hospital, 200);
    const city = text(body.city, 100);
    if (patientName.length < 2 || hospital.length < 3 || city.length < 2) return res.status(400).json({ message: "Enter the patient's name, the hospital and the city." });
    const location = getCoordinates(body);
    if (!location) return res.status(400).json({ message: "Choose the hospital location on the map." });
    const neededBy = new Date(body.neededBy);
    if (Number.isNaN(neededBy.getTime()) || neededBy < new Date(Date.now() - 60 * 60 * 1000) || neededBy > new Date(Date.now() + 14 * 86_400_000)) {
      return res.status(400).json({ message: "Choose when the blood is needed (within the next 14 days)." });
    }
    const contactPhone = text(body.contactPhone, 15).replace(/[\s-]/g, "");
    if (!PHONE.test(contactPhone)) return res.status(400).json({ message: "Enter a mobile number donors can call." });
    if (await BloodRequest.countDocuments({ requester: req.user._id, status: "open" }) >= MAX_OPEN_REQUESTS) {
      return res.status(409).json({ message: `You already have ${MAX_OPEN_REQUESTS} open requests. Close one that is done first.` });
    }

    const request = await BloodRequest.create({
      requester: req.user._id, patientName, bloodGroup: body.bloodGroup, units, hospital, city, ...location,
      neededBy, contactPhone, note: text(body.note, 300),
    });

    // Tell eligible, available donors nearby who can give to this group.
    const donors = await BloodDonor.find({
      isAvailable: true,
      bloodGroup: { $in: COMPATIBLE_DONORS[body.bloodGroup] },
      user: { $ne: req.user._id },
      ...boxAround(location, NOTIFY_RADIUS_KM),
    }).select("user latitude longitude lastDonatedOn").limit(2000).lean();
    const recipients = donors
      .filter((donor) => distanceInKm(location, donor) <= NOTIFY_RADIUS_KM && isEligible(donor.lastDonatedOn, today()))
      .map((donor) => donor.user);
    if (recipients.length) {
      await BloodRequest.updateOne({ _id: request._id }, { $set: { notifiedDonors: recipients.length } });
      inBackground(notify(recipients, {
        type: "blood.request",
        title: `🩸 ${body.bloodGroup} blood needed near you`,
        body: `${units} unit${units > 1 ? "s" : ""} at ${hospital}, ${city}. Can you help?`,
        link: `/blood?request=${request._id}`,
        email: true,
      }));
    }
    return res.status(201).json({
      message: recipients.length
        ? `Request posted. ${recipients.length} nearby donor${recipients.length > 1 ? "s were" : " was"} told. Donors who can help will call you.`
        : "Request posted. No registered donor matches nearby yet; please also contact the nearest blood bank.",
      request: { ...request.toObject(), notifiedDonors: recipients.length },
    });
  } catch (error) {
    return next(error);
  }
};

export const listMyRequests = async (req, res, next) => {
  try {
    const requests = await BloodRequest.find({ requester: req.user._id }).sort({ createdAt: -1 }).limit(30).lean();
    return res.json({ count: requests.length, requests });
  } catch (error) {
    return next(error);
  }
};

// For donors: open requests near them that their blood group can serve.
export const listNearbyRequests = async (req, res, next) => {
  try {
    const donor = await BloodDonor.findOne({ user: req.user._id }).lean();
    if (!donor) return res.json({ isDonor: false, requests: [] });
    const requests = await BloodRequest.find({
      status: "open",
      neededBy: { $gte: new Date(Date.now() - 6 * 60 * 60 * 1000) },
      bloodGroup: { $in: canGiveTo(donor.bloodGroup) },
      requester: { $ne: req.user._id },
      ...boxAround(donor, NOTIFY_RADIUS_KM),
    }).sort({ neededBy: 1 }).limit(50).lean();
    const rows = requests
      .map((request) => ({ request, distance: distanceInKm(donor, request) }))
      .filter(({ distance }) => distance <= NOTIFY_RADIUS_KM)
      .map(({ request, distance }) => {
        const answered = request.responses.some((response) => String(response.donor) === String(req.user._id));
        return {
          _id: request._id,
          patientName: request.patientName,
          bloodGroup: request.bloodGroup,
          units: request.units,
          hospital: request.hospital,
          city: request.city,
          neededBy: request.neededBy,
          note: request.note,
          distance: Number(distance.toFixed(1)),
          responses: request.responses.length,
          answered,
          // The family's phone is shown only to a donor who said they can help.
          contactPhone: answered ? request.contactPhone : "",
        };
      });
    return res.json({ isDonor: true, requests: rows });
  } catch (error) {
    return next(error);
  }
};

// POST /api/blood/requests/:requestId/respond — "I can donate".
export const respondToRequest = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.requestId)) return res.status(400).json({ message: "Request identifier is invalid." });
    const donor = await BloodDonor.findOne({ user: req.user._id }).lean();
    if (!donor) return res.status(403).json({ message: "Register as a donor first." });
    if (!isEligible(donor.lastDonatedOn, today())) return res.status(409).json({ message: "You donated less than 90 days ago. Please rest before donating again." });
    const account = await User.findById(req.user._id).select("fullName mobile").lean();
    const request = await BloodRequest.findOneAndUpdate(
      {
        _id: req.params.requestId,
        status: "open",
        requester: { $ne: req.user._id },
        bloodGroup: { $in: canGiveTo(donor.bloodGroup) },
        "responses.donor": { $ne: req.user._id },
      },
      { $push: { responses: { donor: req.user._id, name: account.fullName, phone: account.mobile, bloodGroup: donor.bloodGroup } } },
      { returnDocument: "after" },
    ).lean();
    if (!request) return res.status(409).json({ message: "This request is closed, already answered by you, or needs a different blood group." });
    inBackground(notify(request.requester, {
      type: "blood.response",
      title: `${account.fullName} (${donor.bloodGroup}) can donate blood`,
      body: `For request #${shortId(request._id)} at ${request.hospital}. Call them: ${account.mobile}.`,
      link: "/blood",
      email: true,
    }));
    return res.json({ message: "Thank you! The family has your name and number. Please call them too.", contactPhone: request.contactPhone });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/blood/requests/:requestId { status: "fulfilled" | "cancelled" }
export const closeRequest = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.requestId)) return res.status(400).json({ message: "Request identifier is invalid." });
    const { status } = req.body || {};
    if (!["fulfilled", "cancelled"].includes(status)) return res.status(400).json({ message: "Mark it fulfilled or cancelled." });
    const filter = { _id: req.params.requestId, status: "open", ...(req.user.role !== "admin" && { requester: req.user._id }) };
    const request = await BloodRequest.findOneAndUpdate(filter, { $set: { status } }, { returnDocument: "after" }).lean();
    if (!request) return res.status(404).json({ message: "Open request was not found." });
    return res.json({ message: status === "fulfilled" ? "Glad the blood was arranged. Request closed." : "Request cancelled.", request });
  } catch (error) {
    return next(error);
  }
};

// Admin: every request, to spot misuse.
export const adminListRequests = async (req, res, next) => {
  try {
    const filter = ["open", "fulfilled", "cancelled", "expired"].includes(req.query.status) ? { status: req.query.status } : {};
    const [requests, donors] = await Promise.all([
      BloodRequest.find(filter).populate("requester", "fullName mobile email").sort({ createdAt: -1 }).limit(200).lean(),
      BloodDonor.aggregate([{ $group: { _id: "$bloodGroup", count: { $sum: 1 } } }]),
    ]);
    return res.json({ requests, donorsByGroup: Object.fromEntries(donors.map((row) => [row._id, row.count])) });
  } catch (error) {
    return next(error);
  }
};

// Hourly: requests whose date has passed by a day are closed as expired.
export const expireBloodRequests = async (now = new Date()) => {
  const result = await BloodRequest.updateMany({ status: "open", neededBy: { $lt: new Date(now.getTime() - 86_400_000) } }, { $set: { status: "expired" } });
  return result.modifiedCount;
};
