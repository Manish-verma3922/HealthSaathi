import PatientProfile from "../models/PatientProfile.js";
import VaccinationRecord from "../models/VaccinationRecord.js";
import { VACCINE_BY_KEY } from "../data/vaccineSchedule.js";
import { resolvePerson } from "../utils/health.js";
import { buildSchedule, isChild } from "../utils/vaccinations.js";

const personWithBirth = async (req, memberId) => {
  const person = await resolvePerson(req.user, memberId);
  if (person.error) return person;
  const dateOfBirth = person.member
    ? person.member.dateOfBirth
    : (await PatientProfile.findOne({ user: req.user._id }).select("dateOfBirth").lean())?.dateOfBirth;
  return { ...person, dateOfBirth };
};

// GET /api/vaccinations?member=<id> → the child's full schedule with due dates.
export const getSchedule = async (req, res, next) => {
  try {
    const person = await personWithBirth(req, req.query.member);
    if (person.error) return res.status(person.status).json({ message: person.error });
    if (!person.dateOfBirth) {
      return res.json({ needsDateOfBirth: true, name: person.name, schedule: [] });
    }
    const records = await VaccinationRecord.find({ user: req.user._id, member: person.member?._id ?? null }).lean();
    const schedule = buildSchedule(person.dateOfBirth, records);
    const summary = schedule.reduce((counts, dose) => ({ ...counts, [dose.status]: (counts[dose.status] ?? 0) + 1 }), {});
    return res.json({
      name: person.name,
      dateOfBirth: person.dateOfBirth,
      isChild: isChild(person.dateOfBirth),
      summary,
      schedule,
      source: "Indian Academy of Pediatrics schedule. Your child's doctor may change the timing.",
    });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/vaccinations/:vaccineKey { memberId, givenOn: "YYYY-MM-DD" | null, note }
export const markVaccine = async (req, res, next) => {
  try {
    if (!VACCINE_BY_KEY.has(req.params.vaccineKey)) return res.status(404).json({ message: "Unknown vaccine." });
    const person = await personWithBirth(req, req.body?.memberId);
    if (person.error) return res.status(person.status).json({ message: person.error });
    let givenOn = null;
    if (req.body?.givenOn) {
      givenOn = new Date(`${String(req.body.givenOn).slice(0, 10)}T12:00:00+05:30`);
      if (Number.isNaN(givenOn.getTime()) || givenOn > new Date(Date.now() + 86_400_000)) return res.status(400).json({ message: "Enter the date the vaccine was given." });
      if (person.dateOfBirth && givenOn < new Date(new Date(person.dateOfBirth).getTime() - 86_400_000)) {
        return res.status(400).json({ message: "The date cannot be before the date of birth." });
      }
    }
    await VaccinationRecord.findOneAndUpdate(
      { user: req.user._id, member: person.member?._id ?? null, vaccineKey: req.params.vaccineKey },
      { $set: { givenOn, note: typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 200) : "" } },
      { upsert: true },
    );
    return res.json({ message: givenOn ? "Marked as given." : "Marked as not given." });
  } catch (error) {
    return next(error);
  }
};
