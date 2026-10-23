import test from "node:test";
import assert from "node:assert/strict";
import { isScheduledSlot, istDateOf, normaliseAvailability, slotsForDate } from "../utils/slots.js";

const availability = { slotMinutes: 30, weekly: [{ day: 1, start: "10:00", end: "12:00" }] };

test("builds IST slots for the matching weekday only", () => {
  // 2026-10-26 is a Monday; 10:00 IST is 04:30 UTC.
  const slots = slotsForDate(availability, "2026-10-26").map((slot) => slot.toISOString());
  assert.deepEqual(slots, [
    "2026-10-26T04:30:00.000Z",
    "2026-10-26T05:00:00.000Z",
    "2026-10-26T05:30:00.000Z",
    "2026-10-26T06:00:00.000Z",
  ]);
  assert.deepEqual(slotsForDate(availability, "2026-10-27"), [], "Tuesday has no hours");
});

test("recognises exact slot starts and the IST calendar date", () => {
  assert.equal(isScheduledSlot(availability, new Date("2026-10-26T05:00:00.000Z")), true);
  assert.equal(isScheduledSlot(availability, new Date("2026-10-26T05:10:00.000Z")), false, "not on a slot boundary");
  assert.equal(istDateOf(new Date("2026-10-25T20:00:00.000Z")), "2026-10-26", "01:30 IST is already the next day");
});

test("rejects bad or overlapping hours", () => {
  assert.match(normaliseAvailability({ slotMinutes: 7, weekly: [] }).error, /Slot length/);
  assert.match(normaliseAvailability({ slotMinutes: 30, weekly: [{ day: 1, start: "9:00", end: "12:00" }] }).error, /09:30/);
  assert.match(normaliseAvailability({ slotMinutes: 30, weekly: [{ day: 1, start: "10:00", end: "10:15" }] }).error, /at least one/);
  assert.match(normaliseAvailability({
    slotMinutes: 30,
    weekly: [{ day: 1, start: "10:00", end: "12:00" }, { day: 1, start: "11:30", end: "13:00" }],
  }).error, /overlap/);
  assert.deepEqual(normaliseAvailability({ slotMinutes: 30, weekly: [{ day: 1, start: "17:00", end: "18:00" }, { day: 1, start: "10:00", end: "11:00" }] }).availability.weekly.map((range) => range.start), ["10:00", "17:00"]);
});
