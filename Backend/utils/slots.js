// Appointment slots from a doctor's weekly hours. Hours are entered in Indian
// Standard Time (UTC+05:30, no daylight saving), whatever the server's timezone.
const IST_OFFSET_MS = 330 * 60 * 1000;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const SLOT_LENGTHS = [10, 15, 20, 30, 45, 60];
export const BOOKING_WINDOW_DAYS = 30;

const toMinutes = (time) => {
  const [, hours, minutes] = TIME_PATTERN.exec(time);
  return Number(hours) * 60 + Number(minutes);
};

// Checks { slotMinutes, weekly: [{ day: 0-6 (Sunday = 0), start: "HH:mm", end: "HH:mm" }] }.
// Returns the cleaned schedule or { error }.
export const normaliseAvailability = (input) => {
  const slotMinutes = Number(input?.slotMinutes);
  if (!SLOT_LENGTHS.includes(slotMinutes)) {
    return { error: `Slot length must be one of ${SLOT_LENGTHS.join(", ")} minutes.` };
  }
  if (!Array.isArray(input.weekly) || input.weekly.length > 28) {
    return { error: "Weekly hours must be a list of at most 28 time ranges." };
  }
  const weekly = [];
  for (const range of input.weekly) {
    const day = Number(range?.day);
    if (!Number.isInteger(day) || day < 0 || day > 6) return { error: "Each range needs a day from 0 (Sunday) to 6 (Saturday)." };
    if (!TIME_PATTERN.test(range.start ?? "") || !TIME_PATTERN.test(range.end ?? "")) {
      return { error: "Times must look like 09:30." };
    }
    if (toMinutes(range.end) - toMinutes(range.start) < slotMinutes) {
      return { error: `Each range must be at least one ${slotMinutes}-minute slot long.` };
    }
    weekly.push({ day, start: range.start, end: range.end });
  }
  weekly.sort((first, second) => first.day - second.day || toMinutes(first.start) - toMinutes(second.start));
  for (let index = 1; index < weekly.length; index += 1) {
    const previous = weekly[index - 1];
    if (previous.day === weekly[index].day && toMinutes(weekly[index].start) < toMinutes(previous.end)) {
      return { error: "Time ranges on the same day must not overlap." };
    }
  }
  return { availability: { slotMinutes, weekly } };
};

// "YYYY-MM-DD" in IST for a moment in time.
export const istDateOf = (moment) => new Date(moment.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

// Every slot start (as a Date) on an IST calendar date, ignoring bookings.
export const slotsForDate = (availability, dateText) => {
  const match = DATE_PATTERN.exec(dateText ?? "");
  if (!match || !availability?.weekly?.length) return [];
  const [, year, month, day] = match.map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const midnightIst = Date.UTC(year, month - 1, day) - IST_OFFSET_MS;
  return availability.weekly
    .filter((range) => range.day === weekday)
    .flatMap((range) => {
      const starts = [];
      for (let minute = toMinutes(range.start); minute + availability.slotMinutes <= toMinutes(range.end); minute += availability.slotMinutes) {
        starts.push(new Date(midnightIst + minute * 60 * 1000));
      }
      return starts;
    });
};

// True when `moment` is exactly the start of one of the doctor's slots.
export const isScheduledSlot = (availability, moment) =>
  slotsForDate(availability, istDateOf(moment)).some((slot) => slot.getTime() === moment.getTime());
