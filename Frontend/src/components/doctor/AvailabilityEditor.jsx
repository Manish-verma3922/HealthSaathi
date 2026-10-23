import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { api } from "../../api/client";

// Monday first, as clinics usually plan their week; values follow JavaScript (Sunday = 0).
const WEEKDAYS = [[1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"], [6, "Saturday"], [0, "Sunday"]];
const SLOT_LENGTHS = [10, 15, 20, 30, 45, 60];

const groupByDay = (weekly = []) =>
  Object.fromEntries(WEEKDAYS.map(([day]) => [day, weekly.filter((range) => range.day === day).map(({ start, end }) => ({ start, end }))]));

const AvailabilityEditor = ({ token }) => {
  const [slotMinutes, setSlotMinutes] = useState(20);
  const [ranges, setRanges] = useState(null);
  const [message, setMessage] = useState({ text: "", isError: false });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/doctor/availability", { token, signal: controller.signal })
      .then(({ availability }) => {
        setSlotMinutes(availability?.slotMinutes || 20);
        setRanges(groupByDay(availability?.weekly));
      })
      .catch((error) => {
        if (error.name !== "AbortError") setMessage({ text: error.message, isError: true });
      });
    return () => controller.abort();
  }, [token]);

  const update = (day, next) => {
    setMessage({ text: "", isError: false });
    setRanges((current) => ({ ...current, [day]: next }));
  };

  const save = async () => {
    setIsSaving(true);
    try {
      const weekly = WEEKDAYS.flatMap(([day]) => ranges[day].map((range) => ({ day, ...range })));
      const result = await api.put("/doctor/availability", { slotMinutes, weekly }, { token });
      setRanges(groupByDay(result.availability.weekly));
      setMessage({ text: weekly.length ? "Consulting hours saved. Patients can book these slots now." : "Saved. Online booking is closed until you add hours.", isError: false });
    } catch (error) {
      setMessage({ text: error.message, isError: true });
    } finally {
      setIsSaving(false);
    }
  };

  if (!ranges) return <p role="status" className="text-sm text-slate-500">{message.text || "Loading your hours..."}</p>;

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950">Consulting hours</h2>
          <p className="mt-1 text-sm text-slate-600">Patients can book only inside these hours (Indian Standard Time).</p>
        </div>
        <label className="text-sm font-medium text-slate-700">
          Slot length
          <select value={slotMinutes} onChange={(event) => setSlotMinutes(Number(event.target.value))} className="ml-2 rounded-lg border border-slate-300 px-2 py-1.5">
            {SLOT_LENGTHS.map((minutes) => <option key={minutes} value={minutes}>{minutes} min</option>)}
          </select>
        </label>
      </div>

      <ul className="mt-5 divide-y divide-slate-100">
        {WEEKDAYS.map(([day, label]) => {
          const dayRanges = ranges[day];
          return (
            <li key={day} className="flex flex-wrap items-start gap-3 py-3">
              <label className="flex w-36 items-center gap-2 pt-1.5 text-sm font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={dayRanges.length > 0}
                  onChange={(event) => update(day, event.target.checked ? [{ start: "10:00", end: "13:00" }] : [])}
                  className="h-4 w-4 accent-blue-600"
                />
                {label}
              </label>
              {dayRanges.length === 0 ? (
                <span className="pt-1.5 text-sm text-slate-400">Closed</span>
              ) : (
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  {dayRanges.map((range, index) => (
                    <span key={index} className="flex items-center gap-1 rounded-xl border border-slate-200 px-2 py-1">
                      <input
                        type="time"
                        aria-label={`${label} range ${index + 1} start`}
                        value={range.start}
                        onChange={(event) => update(day, dayRanges.map((item, i) => (i === index ? { ...item, start: event.target.value } : item)))}
                        className="rounded border-0 text-sm"
                      />
                      <span className="text-slate-400">–</span>
                      <input
                        type="time"
                        aria-label={`${label} range ${index + 1} end`}
                        value={range.end}
                        onChange={(event) => update(day, dayRanges.map((item, i) => (i === index ? { ...item, end: event.target.value } : item)))}
                        className="rounded border-0 text-sm"
                      />
                      <button type="button" aria-label={`Remove ${label} range ${index + 1}`} onClick={() => update(day, dayRanges.filter((_, i) => i !== index))} className="rounded p-1 text-slate-400 hover:text-red-600">
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => update(day, [...dayRanges, { start: "17:00", end: "20:00" }])}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    <Plus size={14} /> Add hours
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={isSaving} className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60">
          {isSaving ? "Saving..." : "Save hours"}
        </button>
        {message.text && (
          <p role={message.isError ? "alert" : "status"} className={`text-sm ${message.isError ? "text-red-700" : "text-green-700"}`}>{message.text}</p>
        )}
      </div>
    </section>
  );
};

export default AvailabilityEditor;
