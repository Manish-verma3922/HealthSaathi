// GET /api/my-health → one summary of the patient's health tools for the dashboard and home page:
// today's doses, latest BP / sugar, the next child vaccine, wallet, prescription quotes,
// home care and the next appointment.
import MedicineReminder from "../models/MedicineReminder.js";
import VitalReading from "../models/VitalReading.js";
import FamilyMember from "../models/FamilyMember.js";
import PatientProfile from "../models/PatientProfile.js";
import VaccinationRecord from "../models/VaccinationRecord.js";
import RxRequest from "../models/RxRequest.js";
import HomeCareBooking from "../models/HomeCareBooking.js";
import Appointment from "../models/Appointment.js";
import { istParts } from "../utils/istTime.js";
import { flagReading } from "../utils/vitals.js";
import { walletBalance } from "../utils/wallet.js";
import { buildSchedule, isChild } from "../utils/vaccinations.js";

const todayDoses = (reminders, now) => reminders.flatMap((reminder) => {
  const active = reminder.isActive && reminder.startDate <= now.date && (!reminder.endDate || reminder.endDate >= now.date)
    && (!reminder.daysOfWeek?.length || reminder.daysOfWeek.includes(now.day));
  if (!active) return [];
  return reminder.times.map((time) => {
    const logged = reminder.log?.find((entry) => entry.slot === `${now.date} ${time}`);
    return { reminderId: reminder._id, medicineName: reminder.medicineName, time, status: logged?.status ?? (time > now.time ? "upcoming" : "due") };
  });
}).sort((a, b) => a.time.localeCompare(b.time));

export const getMyHealth = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const now = istParts();
    const [reminders, latestBp, latestSugar, members, self, wallet, rxOpen, homeCare, appointment] = await Promise.all([
      MedicineReminder.find({ user: userId, isActive: true }).select("medicineName times daysOfWeek startDate endDate isActive log pillsLeft refillAlertAt").lean(),
      VitalReading.findOne({ user: userId, member: null, type: "bp" }).sort({ takenAt: -1 }).lean(),
      VitalReading.findOne({ user: userId, member: null, type: "sugar" }).sort({ takenAt: -1 }).lean(),
      FamilyMember.find({ owner: userId, dateOfBirth: { $ne: null } }).select("fullName dateOfBirth").lean(),
      PatientProfile.findOne({ user: userId }).select("dateOfBirth").lean(),
      walletBalance(userId),
      RxRequest.find({ patient: userId, status: { $in: ["requested", "quoted"] } }).select("status").lean(),
      HomeCareBooking.findOne({ patient: userId, status: { $in: ["requested", "confirmed", "assigned"] } }).sort({ scheduledAt: 1 }).select("serviceName scheduledAt status").lean(),
      Appointment.findOne({ patient: userId, status: { $in: ["requested", "confirmed"] }, scheduledAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) } })
        .sort({ scheduledAt: 1 }).populate("doctor", "name specialization").select("doctor scheduledAt status consultationMode").lean(),
    ]);

    const doses = todayDoses(reminders, now);
    const lowStock = reminders.filter((item) => item.pillsLeft !== null && item.pillsLeft !== undefined && item.pillsLeft <= item.refillAlertAt)
      .map((item) => ({ reminderId: item._id, medicineName: item.medicineName, pillsLeft: Math.floor(item.pillsLeft) }));

    // The soonest vaccine not yet given, across the account holder and children.
    const people = [
      ...members.filter((member) => isChild(member.dateOfBirth)).map((member) => ({ member: member._id, name: member.fullName, dateOfBirth: member.dateOfBirth })),
      ...(self?.dateOfBirth && isChild(self.dateOfBirth) ? [{ member: null, name: req.user.fullName, dateOfBirth: self.dateOfBirth }] : []),
    ];
    let nextVaccine = null;
    for (const person of people) {
      const records = await VaccinationRecord.find({ user: userId, member: person.member }).select("vaccineKey givenOn").lean();
      const schedule = buildSchedule(person.dateOfBirth, records, now.date);
      const pending = schedule.filter((dose) => dose.status !== "given");
      const overdue = pending.filter((dose) => dose.status === "overdue").length;
      const soonest = pending.find((dose) => dose.status !== "overdue") ?? pending[0];
      if (soonest && (!nextVaccine || soonest.dueDate < nextVaccine.dueDate)) {
        nextVaccine = { name: soonest.name, dueDate: soonest.dueDate, personName: person.name, memberId: person.member, overdue };
      }
    }

    const vital = (reading) => (reading ? { ...reading, flag: flagReading(reading) } : null);
    return res.json({
      date: now.date,
      doses: { total: doses.length, taken: doses.filter((dose) => dose.status === "taken").length, next: doses.find((dose) => dose.status === "upcoming" || dose.status === "due") ?? null, list: doses },
      lowStock,
      vitals: { bp: vital(latestBp), sugar: vital(latestSugar) },
      nextVaccine,
      wallet: { balance: wallet },
      rxRequests: { open: rxOpen.length, quoted: rxOpen.filter((item) => item.status === "quoted").length },
      homeCare,
      appointment,
      hasChildren: people.length > 0,
    });
  } catch (error) {
    return next(error);
  }
};

