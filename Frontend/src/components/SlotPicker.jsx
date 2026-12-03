import { useEffect, useState } from "react";
import { api } from "../api/client";
import LoadingSkeleton from "./ui/LoadingSkeleton.jsx";

const TIME_ZONE = "Asia/Kolkata";
const DAYS_SHOWN = 7;

// "YYYY-MM-DD" for a moment, in Indian time (en-CA formats dates that way).
const istDate = (moment) => moment.toLocaleDateString("en-CA", { timeZone: TIME_ZONE });

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" });

// Lets a patient pick one of the doctor's free slots over the next week.
const SlotPicker = ({ doctorId, value, onChange }) => {
  // Worked out once when the picker opens.
  const [days] = useState(() => Array.from({ length: DAYS_SHOWN }, (_, index) => {
    const moment = new Date(Date.now() + index * 86_400_000);
    return {
      date: istDate(moment),
      weekday: index === 0 ? "Today" : index === 1 ? "Tomorrow" : moment.toLocaleDateString("en-IN", { timeZone: TIME_ZONE, weekday: "short" }),
      label: moment.toLocaleDateString("en-IN", { timeZone: TIME_ZONE, day: "numeric", month: "short" }),
    };
  }));
  const [date, setDate] = useState(days[0].date);
  const [result, setResult] = useState({ key: "", slots: [], hasSchedule: true });
  const [error, setError] = useState("");
  const key = `${doctorId}:${date}`;

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/doctors/${doctorId}/slots?date=${date}`, { signal: controller.signal })
      .then(({ slots, hasSchedule }) => {
        setResult({ key: `${doctorId}:${date}`, slots, hasSchedule });
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      });
    return () => controller.abort();
  }, [doctorId, date]);

  const isLoaded = result.key === key;
  const freeCount = result.slots.filter((slot) => slot.isAvailable).length;

  return (
    <div>
      <p className="text-sm font-semibold text-slate-700">Choose a day</p>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Appointment day">
        {days.map((day) => (
          <button
            key={day.date}
            type="button"
            role="tab"
            aria-selected={date === day.date}
            onClick={() => {
              setDate(day.date);
              onChange("");
            }}
            className={`shrink-0 rounded-xl border px-3 py-2 text-center text-xs ${date === day.date ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}
          >
            <span className="block font-bold">{day.weekday}</span>
            <span>{day.label}</span>
          </button>
        ))}
      </div>

      <p className="mt-4 text-sm font-semibold text-slate-700">Choose a time</p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {!isLoaded ? (
        <LoadingSkeleton label="Loading free slots..." variant="chips" rows={6} />
      ) : !result.hasSchedule ? (
        <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">This doctor has not opened online bookings yet.</p>
      ) : freeCount === 0 ? (
        <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">No free slots on this day. Try another day.</p>
      ) : (
        <div className="mt-2 grid max-h-48 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
          {result.slots.map((slot) => (
            <button
              key={slot.startsAt}
              type="button"
              disabled={!slot.isAvailable}
              aria-pressed={value === slot.startsAt}
              onClick={() => onChange(slot.startsAt)}
              className={`rounded-lg border px-2 py-2 text-sm font-semibold ${
                value === slot.startsAt
                  ? "border-blue-600 bg-blue-600 text-white"
                  : slot.isAvailable
                    ? "border-slate-300 text-slate-800 hover:border-blue-400"
                    : "cursor-not-allowed border-slate-100 text-slate-300 line-through"
              }`}
            >
              {formatTime(slot.startsAt)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default SlotPicker;
