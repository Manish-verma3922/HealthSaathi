// Sends dose reminders (job every minute, see server.js) and "running low" alerts.
import MedicineReminder from "../models/MedicineReminder.js";
import { notify } from "./notify.js";
import { istParts } from "./istTime.js";

// Reminders due in the last few minutes, so a slow or restarted job still sends them (once).
const CATCH_UP_MINUTES = 5;

const dueToday = (reminder, { date, day }) =>
  reminder.startDate <= date
  && (!reminder.endDate || reminder.endDate >= date)
  && (!reminder.daysOfWeek?.length || reminder.daysOfWeek.includes(day));

export const sendMedicineReminders = async (now = new Date()) => {
  const slots = Array.from({ length: CATCH_UP_MINUTES }, (_, index) => istParts(new Date(now.getTime() - index * 60_000)));
  const times = [...new Set(slots.map((slot) => slot.time))];
  const reminders = await MedicineReminder.find({ isActive: true, times: { $in: times } }).limit(5000).lean();
  let sent = 0;
  for (const reminder of reminders) {
    const slot = slots.find((item) => reminder.times.includes(item.time) && dueToday(reminder, item));
    if (!slot) continue;
    const key = `${slot.date} ${slot.time}`;
    if (reminder.lastSentSlot >= key) continue;
    const claimed = await MedicineReminder.updateOne({ _id: reminder._id, lastSentSlot: reminder.lastSentSlot }, { $set: { lastSentSlot: key } });
    if (!claimed.modifiedCount) continue;
    const who = reminder.personName ? ` for ${reminder.personName}` : "";
    await notify(reminder.user, {
      type: "medicine.reminder",
      title: `💊 Time for ${reminder.medicineName}${who}`,
      body: [reminder.dose, reminder.instructions].filter(Boolean).join(" · ") || "Open the app to mark it as taken.",
      link: "/reminders",
    });
    sent += 1;
  }
  return sent;
};

// After a dose is taken: warns once when the pills are about to run out.
export const checkRefill = async (reminder) => {
  if (reminder.pillsLeft === null || reminder.pillsLeft === undefined) return false;
  if (reminder.pillsLeft > reminder.refillAlertAt || reminder.refillAlertSent) return false;
  const claimed = await MedicineReminder.updateOne({ _id: reminder._id, refillAlertSent: false }, { $set: { refillAlertSent: true } });
  if (!claimed.modifiedCount) return false;
  const left = Math.max(0, Math.floor(reminder.pillsLeft));
  await notify(reminder.user, {
    type: "medicine.refill",
    title: `${reminder.medicineName} is running low`,
    body: `Only ${left} left${reminder.personName ? ` for ${reminder.personName}` : ""}. Reorder now so you don't miss a dose.`,
    link: reminder.medicine ? `/medicines/${reminder.medicine}` : `/medicines?search=${encodeURIComponent(reminder.medicineName)}`,
    email: true,
  });
  return true;
};
