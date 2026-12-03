import mongoose from "mongoose";
import VitalReading, { SUGAR_CONTEXTS, VITAL_TYPES } from "../models/VitalReading.js";
import { resolvePerson } from "../utils/health.js";
import { VALUE_LIMITS, flagReading } from "../utils/vitals.js";

const withFlag = (reading) => ({ ...reading, flag: flagReading(reading) });

// GET /api/vitals?member=&type=&days=90 → readings (newest first) and the latest of each type.
export const listVitals = async (req, res, next) => {
  try {
    const person = await resolvePerson(req.user, req.query.member);
    if (person.error) return res.status(person.status).json({ message: person.error });
    const days = Math.min(Math.max(Number(req.query.days) || 90, 1), 730);
    const filter = { user: req.user._id, member: person.member?._id ?? null, takenAt: { $gte: new Date(Date.now() - days * 86_400_000) } };
    if (req.query.type) {
      if (!VITAL_TYPES[req.query.type]) return res.status(400).json({ message: "Unknown reading type." });
      filter.type = req.query.type;
    }
    const readings = await VitalReading.find(filter).sort({ takenAt: -1 }).limit(500).lean();
    const latest = {};
    for (const reading of readings) latest[reading.type] ??= withFlag(reading);
    return res.json({ types: VITAL_TYPES, count: readings.length, readings: readings.map(withFlag), latest });
  } catch (error) {
    return next(error);
  }
};

export const addVital = async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!VITAL_TYPES[body.type]) return res.status(400).json({ message: "Choose what you measured." });
    const person = await resolvePerson(req.user, body.memberId);
    if (person.error) return res.status(person.status).json({ message: person.error });
    const reading = { user: req.user._id, member: person.member?._id ?? null, type: body.type };
    if (body.type === "bp") {
      const systolic = Number(body.systolic);
      const diastolic = Number(body.diastolic);
      if (!Number.isFinite(systolic) || !Number.isFinite(diastolic) || systolic < 50 || systolic > 260 || diastolic < 30 || diastolic > 160 || diastolic >= systolic) {
        return res.status(400).json({ message: "Enter blood pressure like 120 / 80." });
      }
      Object.assign(reading, { systolic: Math.round(systolic), diastolic: Math.round(diastolic) });
    } else {
      const value = Number(body.value);
      const [min, max] = VALUE_LIMITS[body.type];
      if (!Number.isFinite(value) || value < min || value > max) {
        return res.status(400).json({ message: `${VITAL_TYPES[body.type].label} must be between ${min} and ${max} ${VITAL_TYPES[body.type].unit}.` });
      }
      reading.value = Math.round(value * 10) / 10;
    }
    if (body.type === "sugar") {
      if (!SUGAR_CONTEXTS.includes(body.context)) return res.status(400).json({ message: "Was it fasting, after a meal, or random?" });
      reading.context = body.context;
    }
    const takenAt = body.takenAt ? new Date(body.takenAt) : new Date();
    if (Number.isNaN(takenAt.getTime()) || takenAt > new Date(Date.now() + 5 * 60_000)) return res.status(400).json({ message: "Time of the reading is not valid." });
    reading.takenAt = takenAt;
    reading.note = typeof body.note === "string" ? body.note.trim().slice(0, 200) : "";
    const saved = await VitalReading.create(reading);
    const flagged = withFlag(saved.toObject());
    const message = flagged.flag === "very_high"
      ? "Saved. This reading is very high — contact a doctor today, or call 108 if you feel unwell."
      : flagged.flag === "high" || flagged.flag === "low" ? "Saved. This reading is outside the usual range; keep an eye on it and talk to your doctor." : "Saved.";
    return res.status(201).json({ message, reading: flagged });
  } catch (error) {
    return next(error);
  }
};

export const deleteVital = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.readingId)) return res.status(400).json({ message: "Reading identifier is invalid." });
    const { deletedCount } = await VitalReading.deleteOne({ _id: req.params.readingId, user: req.user._id });
    if (!deletedCount) return res.status(404).json({ message: "Reading was not found." });
    return res.json({ message: "Reading deleted." });
  } catch (error) {
    return next(error);
  }
};

// For the doctor's patient summary: the last 90 days, at most 60 readings.
export const recentVitalsFor = async (patientId, member) => {
  const readings = await VitalReading.find({ user: patientId, member: member ?? null, takenAt: { $gte: new Date(Date.now() - 90 * 86_400_000) } })
    .sort({ takenAt: -1 }).limit(60).lean();
  return readings.map(withFlag);
};
