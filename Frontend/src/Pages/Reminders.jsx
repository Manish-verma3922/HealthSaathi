import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlarmClock, BellRing, Check, Pill, Plus, Trash2, X } from "lucide-react";
import PatientPage from "../components/account/PatientPage";
import PersonSelect from "../components/family/PersonSelect";
import { useFamily } from "../components/family/useFamily";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import { promptDialog } from "../components/ui/dialog.js";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PRESETS = [["Morning", "08:00"], ["Afternoon", "14:00"], ["Evening", "18:00"], ["Night", "21:00"]];
const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm";
const timeLabel = (time) => new Date(`2000-01-01T${time}:00`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const emptyForm = { medicineName: "", dose: "1 tablet", instructions: "after food", times: ["08:00"], daysOfWeek: [], endDate: "", pillsLeft: "", memberId: "" };

const ReminderForm = ({ token, members, onSaved, onCancel }) => {
  const [form, setForm] = useState(emptyForm);
  const [newTime, setNewTime] = useState("13:00");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const toggleTime = (time) => set("times", form.times.includes(time) ? form.times.filter((item) => item !== time) : [...form.times, time].sort());
  const toggleDay = (day) => set("daysOfWeek", form.daysOfWeek.includes(day) ? form.daysOfWeek.filter((item) => item !== day) : [...form.daysOfWeek, day]);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await api.post("/medicine-reminders", {
        ...form,
        pillsLeft: form.pillsLeft === "" ? null : Number(form.pillsLeft),
        ...(form.memberId ? {} : { memberId: undefined }),
      }, { token });
      onSaved(result.message);
    } catch (requestError) {
      setError(requestError.message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-slate-950">New reminder</h2>
        <button type="button" onClick={onCancel} aria-label="Close"><X size={20} className="text-slate-400" /></button>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Medicine name
          <input required minLength={2} value={form.medicineName} onChange={(e) => set("medicineName", e.target.value)} placeholder="e.g. Metformin 500" className={inputClass} />
        </label>
        <label className="text-sm font-semibold text-slate-700">Dose
          <input value={form.dose} onChange={(e) => set("dose", e.target.value)} placeholder="1 tablet / 5 ml" className={inputClass} />
        </label>
        <label className="text-sm font-semibold text-slate-700">How to take
          <input value={form.instructions} onChange={(e) => set("instructions", e.target.value)} placeholder="after food" className={inputClass} />
        </label>
      </div>
      <fieldset className="mt-4">
        <legend className="text-sm font-semibold text-slate-700">Times</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESETS.map(([label, time]) => (
            <button key={time} type="button" aria-pressed={form.times.includes(time)} onClick={() => toggleTime(time)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${form.times.includes(time) ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"}`}>
              {label} · {timeLabel(time)}
            </button>
          ))}
          {form.times.filter((time) => !PRESETS.some(([, preset]) => preset === time)).map((time) => (
            <button key={time} type="button" onClick={() => toggleTime(time)} className="rounded-full bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white">{timeLabel(time)} ✕</button>
          ))}
          <span className="inline-flex items-center gap-1">
            <input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} aria-label="Other time" className="rounded-lg border border-slate-300 px-2 py-1 text-sm" />
            <button type="button" onClick={() => newTime && !form.times.includes(newTime) && toggleTime(newTime)} className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white">Add</button>
          </span>
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="text-sm font-semibold text-slate-700">Days <span className="font-normal text-slate-500">(none selected = every day)</span></legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DAYS.map((label, day) => (
            <button key={label} type="button" aria-pressed={form.daysOfWeek.includes(day)} onClick={() => toggleDay(day)}
              className={`h-9 w-12 rounded-lg text-sm font-semibold ${form.daysOfWeek.includes(day) ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"}`}>{label}</button>
          ))}
        </div>
      </fieldset>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-semibold text-slate-700">Pills / doses left <span className="font-normal text-slate-500">(optional)</span>
          <input type="number" min="0" value={form.pillsLeft} onChange={(e) => set("pillsLeft", e.target.value)} placeholder="e.g. 30" className={inputClass} />
        </label>
        <label className="text-sm font-semibold text-slate-700">Until <span className="font-normal text-slate-500">(optional)</span>
          <input type="date" value={form.endDate} onChange={(e) => set("endDate", e.target.value)} className={inputClass} />
        </label>
        <PersonSelect id="reminder-person" label="For" members={members} value={form.memberId} onChange={(value) => set("memberId", value)} />
      </div>
      <p className="mt-3 text-xs text-slate-500">We send a notification at each time. With pills counted, we remind you to reorder when 5 are left.</p>
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={saving || !form.times.length} className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50">
        {saving ? "Saving…" : "Save reminder"}
      </button>
    </form>
  );
};

const STATUS_STYLE = { taken: "bg-emerald-100 text-emerald-800", skipped: "bg-slate-200 text-slate-600", due: "bg-amber-100 text-amber-900", upcoming: "bg-indigo-50 text-indigo-700" };

const Reminders = () => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const { members } = useFamily(token, isPatient);
  const [data, setData] = useState(null);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => api.get("/medicine-reminders", { token }).then(setData).catch((requestError) => setError(requestError.message)), [token]);
  useEffect(() => {
    if (isPatient) load();
  }, [isPatient, load]);

  const run = async (request) => {
    setError("");
    try {
      const result = await request();
      setNotice(result.message);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <PatientPage icon={AlarmClock} tone="violet" title="Medicine reminders" subtitle="Never miss a dose. We notify you on time and remind you to reorder before you run out."
      actions={!adding && <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg"><Plus size={16} /> Add reminder</button>}>
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {adding && <div className="mb-6"><ReminderForm token={token} members={members} onCancel={() => setAdding(false)} onSaved={(message) => { setAdding(false); setNotice(message); load(); }} /></div>}

      {!data ? <LoadingSkeleton label="Loading…" /> : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><BellRing size={20} className="text-violet-600" /> Today</h2>
            {data.today.length === 0 ? <p className="mt-3 text-sm text-slate-500">No doses today.</p> : (
              <ul className="mt-4 space-y-3">
                {data.today.map((dose) => (
                  <li key={`${dose.reminderId}-${dose.time}`} className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3">
                    <span className="w-20 shrink-0 text-sm font-bold text-slate-900">{timeLabel(dose.time)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">{dose.medicineName}</p>
                      <p className="text-xs text-slate-500">{[dose.dose, dose.personName && `for ${dose.personName}`].filter(Boolean).join(" · ")}</p>
                    </div>
                    {dose.status === "taken" || dose.status === "skipped" ? (
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLE[dose.status]}`}>{dose.status === "taken" ? "Taken" : "Skipped"}</span>
                    ) : (
                      <span className="flex gap-1.5">
                        <button type="button" aria-label={`Mark ${dose.medicineName} at ${dose.time} as taken`} onClick={() => run(() => api.post(`/medicine-reminders/${dose.reminderId}/log`, { time: dose.time, status: "taken" }, { token }))} className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white"><Check size={14} className="inline" /> Taken</button>
                        <button type="button" aria-label={`Skip ${dose.medicineName} at ${dose.time}`} onClick={() => run(() => api.post(`/medicine-reminders/${dose.reminderId}/log`, { time: dose.time, status: "skipped" }, { token }))} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700">Skip</button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><Pill size={20} className="text-violet-600" /> All reminders</h2>
            {data.reminders.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No reminders yet. Add your daily medicines and we will remind you.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {data.reminders.map((reminder) => {
                  const low = reminder.pillsLeft !== null && reminder.pillsLeft <= reminder.refillAlertAt;
                  return (
                    <li key={reminder._id} className={`rounded-2xl border p-4 ${reminder.isActive ? "border-slate-200" : "border-dashed border-slate-300 opacity-70"}`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-950">{reminder.medicineName}</p>
                          <p className="text-sm text-slate-600">
                            {reminder.times.map(timeLabel).join(", ")} · {reminder.daysOfWeek.length ? reminder.daysOfWeek.map((day) => DAYS[day]).join(", ") : "Every day"}
                          </p>
                          <p className="text-xs text-slate-500">{[reminder.dose, reminder.instructions, reminder.personName && `for ${reminder.personName}`, reminder.endDate && `until ${reminder.endDate}`].filter(Boolean).join(" · ")}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                            <input type="checkbox" checked={reminder.isActive} onChange={(e) => run(() => api.patch(`/medicine-reminders/${reminder._id}`, { isActive: e.target.checked }, { token }))} /> On
                          </label>
                          <button type="button" aria-label={`Delete ${reminder.medicineName} reminder`} onClick={() => run(() => api.delete(`/medicine-reminders/${reminder._id}`, { token }))} className="text-slate-400 hover:text-red-600"><Trash2 size={16} /></button>
                        </div>
                      </div>
                      {reminder.pillsLeft !== null && (
                        <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm ${low ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700"}`}>
                          <span>{Math.floor(reminder.pillsLeft)} left{low ? " — running low" : ""}</span>
                          <span className="flex gap-2">
                            {low && <Link to={reminder.medicine ? `/medicines/${reminder.medicine}` : `/medicines?search=${encodeURIComponent(reminder.medicineName)}`} className="font-bold text-amber-900 underline">Reorder</Link>}
                            <button type="button" className="font-semibold text-indigo-700" onClick={async () => {
                              const value = await promptDialog({ title: "Refilled", message: "How many pills / doses do you have now?", defaultValue: String(Math.floor(reminder.pillsLeft)), confirmLabel: "Save", tone: "default" });
                              if (value !== null && value.trim() !== "") run(() => api.patch(`/medicine-reminders/${reminder._id}`, { pillsLeft: Number(value) }, { token }));
                            }}>Refilled</button>
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </PatientPage>
  );
};

export default Reminders;
