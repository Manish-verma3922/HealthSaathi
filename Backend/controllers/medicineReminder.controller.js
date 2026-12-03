import mongoose from "mongoose";
import MedicineReminder from "../models/MedicineReminder.js";
import Medicine from "../models/Medicine.js";
import { resolvePerson } from "../utils/health.js";
import { istParts, isDate, isTime } from "../utils/istTime.js";
import { checkRefill } from "../utils/medicineReminders.js";

const MAX_REMINDERS = 30;

const readReminder = async (req, { partial }) => {
  const body = req.body || {};
  const update = {};
  if (!partial || body.medicineName !== undefined) {
    const name = typeof body.medicineName === "string" ? body.medicineName.trim() : "";
    if (name.length < 2 || name.length > 160) return { error: "Enter the medicine name." };
    update.medicineName = name;
  }
  if (!partial || body.times !== undefined) {
    const times = Array.isArray(body.times) ? [...new Set(body.times)].sort() : [];
    if (!times.length || times.length > 8 || !times.every(isTime)) return { error: "Add 1 to 8 times, like 09:00." };
    update.times = times;
  }
  if (body.daysOfWeek !== undefined) {
    const days = Array.isArray(body.daysOfWeek) ? [...new Set(body.daysOfWeek.map(Number))] : null;
    if (!days || !days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)) return { error: "Days must be 0 (Sunday) to 6 (Saturday)." };
    update.daysOfWeek = days.length === 7 ? [] : days.sort();
  }
  if (!partial || body.startDate !== undefined) {
    const start = body.startDate || istParts().date;
    if (!isDate(start)) return { error: "Start date is not valid." };
    update.startDate = start;
  }
  if (body.endDate !== undefined) {
    if (body.endDate && !isDate(body.endDate)) return { error: "End date is not valid." };
    update.endDate = body.endDate || "";
  }
  for (const field of ["dose", "instructions"]) {
    if (typeof body[field] === "string") update[field] = body[field].trim().slice(0, field === "dose" ? 80 : 200);
  }
  if (body.pillsLeft !== undefined) {
    if (body.pillsLeft === null || body.pillsLeft === "") update.pillsLeft = null;
    else {
      const value = Number(body.pillsLeft);
      if (!Number.isFinite(value) || value < 0 || value > 10000) return { error: "Pills left must be 0 to 10000." };
      update.pillsLeft = value;
      update.refillAlertSent = false;
    }
  }
  for (const [field, min, max] of [["pillsPerDose", 0.25, 20], ["refillAlertAt", 0, 1000]]) {
    if (body[field] === undefined || body[field] === "") continue;
    const value = Number(body[field]);
    if (!Number.isFinite(value) || value < min || value > max) return { error: `${field} must be between ${min} and ${max}.` };
    update[field] = value;
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") return { error: "isActive must be true or false." };
    update.isActive = body.isActive;
  }
  if (body.medicineId !== undefined) {
    if (body.medicineId && !mongoose.isValidObjectId(body.medicineId)) return { error: "Medicine is invalid." };
    update.medicine = body.medicineId && await Medicine.exists({ _id: body.medicineId }) ? body.medicineId : null;
  }
  if (!partial || body.memberId !== undefined) {
    const person = await resolvePerson(req.user, body.memberId);
    if (person.error) return { error: person.error, status: person.status };
    update.member = person.member?._id ?? null;
    update.personName = person.member ? person.name : "";
  }
  const start = update.startDate;
  const end = update.endDate;
  if (start && end && end < start) return { error: "End date must be after the start date." };
  return { update };
};

// Today's doses for a reminder: each time with taken / skipped / upcoming / missed.
const todayFor = (reminder, now = istParts()) => {
  const active = reminder.isActive && reminder.startDate <= now.date && (!reminder.endDate || reminder.endDate >= now.date)
    && (!reminder.daysOfWeek?.length || reminder.daysOfWeek.includes(now.day));
  if (!active) return [];
  return reminder.times.map((time) => {
    const slot = `${now.date} ${time}`;
    const logged = reminder.log?.find((entry) => entry.slot === slot);
    return { time, slot, status: logged?.status ?? (time > now.time ? "upcoming" : "due") };
  });
};

const present = (reminder) => ({ ...reminder, log: (reminder.log ?? []).slice(-30), today: todayFor(reminder) });

export const listReminders = async (req, res, next) => {
  try {
    const reminders = await MedicineReminder.find({ user: req.user._id }).sort({ isActive: -1, createdAt: -1 }).lean();
    const today = reminders.flatMap((reminder) => todayFor(reminder).map((dose) => ({
      ...dose, reminderId: reminder._id, medicineName: reminder.medicineName, dose: reminder.dose, personName: reminder.personName,
    }))).sort((a, b) => a.time.localeCompare(b.time));
    return res.json({ count: reminders.length, reminders: reminders.map(present), today });
  } catch (error) {
    return next(error);
  }
};

export const createReminder = async (req, res, next) => {
  try {
    if ((await MedicineReminder.countDocuments({ user: req.user._id })) >= MAX_REMINDERS) {
      return res.status(409).json({ message: `You can keep up to ${MAX_REMINDERS} reminders. Delete old ones first.` });
    }
    const { update, error, status } = await readReminder(req, { partial: false });
    if (error) return res.status(status ?? 400).json({ message: error });
    // A reminder made today does not fire for times that have already passed.
    const now = istParts();
    const passed = update.startDate === now.date ? update.times.filter((time) => time <= now.time).pop() : null;
    const reminder = await MedicineReminder.create({
      ...update, user: req.user._id, lastSentSlot: passed ? `${now.date} ${passed}` : "",
    });
    return res.status(201).json({ message: "Reminder saved. We will notify you at each time.", reminder: present(reminder.toObject()) });
  } catch (error) {
    return next(error);
  }
};

const findMine = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.reminderId)) {
    res.status(400).json({ message: "Reminder identifier is invalid." });
    return null;
  }
  const reminder = await MedicineReminder.findOne({ _id: req.params.reminderId, user: req.user._id });
  if (!reminder) res.status(404).json({ message: "Reminder was not found." });
  return reminder;
};

export const updateReminder = async (req, res, next) => {
  try {
    const reminder = await findMine(req, res);
    if (!reminder) return undefined;
    const { update, error, status } = await readReminder(req, { partial: true });
    if (error) return res.status(status ?? 400).json({ message: error });
    reminder.set(update);
    if (reminder.endDate && reminder.endDate < reminder.startDate) return res.status(400).json({ message: "End date must be after the start date." });
    await reminder.save();
    return res.json({ message: "Reminder updated.", reminder: present(reminder.toObject()) });
  } catch (error) {
    return next(error);
  }
};

export const deleteReminder = async (req, res, next) => {
  try {
    const reminder = await findMine(req, res);
    if (!reminder) return undefined;
    await reminder.deleteOne();
    return res.json({ message: "Reminder deleted." });
  } catch (error) {
    return next(error);
  }
};

// POST /:id/log { time: "09:00", status: "taken" | "skipped" } for today's dose.
export const logDose = async (req, res, next) => {
  try {
    const reminder = await findMine(req, res);
    if (!reminder) return undefined;
    const { time, status } = req.body || {};
    if (!["taken", "skipped"].includes(status)) return res.status(400).json({ message: "Mark the dose as taken or skipped." });
    if (!isTime(time) || !reminder.times.includes(time)) return res.status(400).json({ message: "That is not one of this reminder's times." });
    const slot = `${istParts().date} ${time}`;
    const previous = reminder.log.find((entry) => entry.slot === slot);
    // Counting pills: taking removes a dose, undoing a "taken" puts it back.
    if (reminder.pillsLeft !== null && reminder.pillsLeft !== undefined) {
      if (status === "taken" && previous?.status !== "taken") reminder.pillsLeft = Math.max(0, reminder.pillsLeft - reminder.pillsPerDose);
      if (status === "skipped" && previous?.status === "taken") reminder.pillsLeft += reminder.pillsPerDose;
    }
    reminder.log = [...reminder.log.filter((entry) => entry.slot !== slot), { slot, status, at: new Date() }].slice(-200);
    await reminder.save();
    const refillAlert = await checkRefill(reminder);
    return res.json({
      message: status === "taken" ? "Marked as taken. 👍" : "Marked as skipped.",
      reminder: present(reminder.toObject()),
      refillAlert,
    });
  } catch (error) {
    return next(error);
  }
};
