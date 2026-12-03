// Clinic tokens: today's confirmed in-person visits for a doctor, numbered 1, 2, 3… by visit time.
// The doctor moves the "now serving" number; patients see their token and how many are ahead.
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import { emitToUsers } from "./realtime.js";
import { inBackground, notify } from "./notify.js";
import { istParts } from "./istTime.js";

const IST_OFFSET_MS = 330 * 60 * 1000;

// The UTC start and end of an India date.
const dayBounds = (date) => {
  const start = new Date(new Date(`${date}T00:00:00Z`).getTime() - IST_OFFSET_MS);
  return { start, end: new Date(start.getTime() + 86_400_000) };
};

export const queueFor = async (doctorId, date = istParts().date) => {
  const { start, end } = dayBounds(date);
  const visits = await Appointment.find({
    doctor: doctorId,
    consultationMode: { $ne: "online" },
    status: { $in: ["confirmed", "completed"] },
    scheduledAt: { $gte: start, $lt: end },
  }).select("patient patientName scheduledAt status createdAt").populate("patient", "fullName").sort({ scheduledAt: 1, createdAt: 1 }).lean();
  return visits.map((visit, index) => ({
    token: index + 1,
    appointmentId: visit._id,
    patientId: visit.patient?._id ?? visit.patient,
    patientName: visit.patientName || visit.patient?.fullName || "Patient",
    scheduledAt: visit.scheduledAt,
    status: visit.status,
  }));
};

// The "now serving" token for today (yesterday's number does not carry over).
export const currentToken = (doctor, date = istParts().date) => (doctor.queue?.date === date ? doctor.queue.current : 0);

export const setCurrentToken = async (doctor, token) => {
  const date = istParts().date;
  const tokens = await queueFor(doctor._id, date);
  const current = Math.max(0, Math.min(token, tokens.length));
  await DoctorProfile.updateOne({ _id: doctor._id }, { $set: { queue: { date, current } } });
  // Everyone waiting today sees the new number at once.
  emitToUsers(tokens.map((item) => item.patientId), "queue:update", { doctorId: String(doctor._id), current, date });
  // The next person gets a push: "You're next".
  const next = tokens.find((item) => item.token === current + 1 && item.status === "confirmed");
  if (next) {
    inBackground(notify(next.patientId, {
      type: "queue.next",
      title: `You're next at ${doctor.name}'s clinic`,
      body: `Token ${next.token}. Please be ready near the doctor's room.`,
      link: "/my-appointments",
    }));
  }
  return { date, current, tokens };
};

// What a patient sees for one appointment.
export const tokenForAppointment = async (appointment) => {
  const date = istParts(appointment.scheduledAt).date;
  const [tokens, doctor] = await Promise.all([
    queueFor(appointment.doctor, date),
    DoctorProfile.findById(appointment.doctor).select("name queue").lean(),
  ]);
  const mine = tokens.find((item) => String(item.appointmentId) === String(appointment._id));
  if (!mine) return null;
  const current = currentToken(doctor, date);
  return {
    date,
    isToday: date === istParts().date,
    token: mine.token,
    total: tokens.length,
    current,
    // People still to be seen before this patient (the one being seen now counts as one).
    ahead: current === 0 ? mine.token - 1 : Math.max(0, mine.token - current),
    isYourTurn: current === mine.token,
    doctorId: String(appointment.doctor),
  };
};
