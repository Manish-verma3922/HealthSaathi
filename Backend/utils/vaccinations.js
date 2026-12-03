// Vaccination schedule for a child (from their date of birth) and the reminder job.
import FamilyMember from "../models/FamilyMember.js";
import PatientProfile from "../models/PatientProfile.js";
import VaccinationRecord from "../models/VaccinationRecord.js";
import { MAX_SCHEDULE_AGE_DAYS, VACCINE_BY_KEY, VACCINE_SCHEDULE } from "../data/vaccineSchedule.js";
import { addDays, istParts } from "./istTime.js";
import { notify } from "./notify.js";

const DUE_SOON_DAYS = 14;
const toDate = (value) => new Date(value).toISOString().slice(0, 10);

// Each vaccine with its due date and status: given, overdue, due_soon or upcoming.
export const buildSchedule = (dateOfBirth, records = [], today = istParts().date) => {
  const birth = toDate(dateOfBirth);
  const byKey = new Map(records.map((record) => [record.vaccineKey, record]));
  return VACCINE_SCHEDULE.map((vaccine) => {
    const dueDate = addDays(birth, vaccine.dueDay);
    const record = byKey.get(vaccine.key);
    const status = record?.givenOn
      ? "given"
      : dueDate < today ? "overdue" : dueDate <= addDays(today, DUE_SOON_DAYS) ? "due_soon" : "upcoming";
    return { ...vaccine, dueDate, status, givenOn: record?.givenOn ?? null, note: record?.note ?? "" };
  });
};

export const isChild = (dateOfBirth) =>
  Boolean(dateOfBirth) && Date.now() - new Date(dateOfBirth).getTime() < MAX_SCHEDULE_AGE_DAYS * 86_400_000;

// Reminder job (hourly): 3 days before each dose and on the day, once each.
export const sendVaccinationReminders = async () => {
  const today = istParts().date;
  const youngest = new Date(Date.now() - MAX_SCHEDULE_AGE_DAYS * 86_400_000);
  const [members, selves] = await Promise.all([
    FamilyMember.find({ dateOfBirth: { $gt: youngest } }).select("owner fullName dateOfBirth").lean(),
    PatientProfile.find({ dateOfBirth: { $gt: youngest } }).select("user dateOfBirth").lean(),
  ]);
  const people = [
    ...members.map((member) => ({ user: member.owner, member: member._id, name: member.fullName, dateOfBirth: member.dateOfBirth })),
    ...selves.map((self) => ({ user: self.user, member: null, name: "", dateOfBirth: self.dateOfBirth })),
  ];
  let sent = 0;
  for (const person of people) {
    const records = await VaccinationRecord.find({ user: person.user, member: person.member }).lean();
    for (const dose of buildSchedule(person.dateOfBirth, records, today)) {
      if (dose.status === "given") continue;
      const stage = dose.dueDate === today ? "due" : dose.dueDate === addDays(today, 3) ? "3d" : null;
      if (!stage) continue;
      const claimed = await VaccinationRecord.findOneAndUpdate(
        { user: person.user, member: person.member, vaccineKey: dose.key, remindersSent: { $ne: stage } },
        { $addToSet: { remindersSent: stage } },
        { upsert: true, returnDocument: "after" },
      ).catch((error) => (error.code === 11000 ? null : Promise.reject(error)));
      if (!claimed) continue;
      const who = person.name || "your child";
      await notify(person.user, {
        type: "vaccination.reminder",
        title: stage === "due" ? `${VACCINE_BY_KEY.get(dose.key).name} is due today for ${who}` : `${VACCINE_BY_KEY.get(dose.key).name} for ${who} in 3 days`,
        body: `Protects against ${dose.protectsAgainst}. Book with your paediatrician and mark it as given in the app.`,
        link: "/vaccinations",
        email: stage === "3d",
      });
      sent += 1;
    }
  }
  return sent;
};
