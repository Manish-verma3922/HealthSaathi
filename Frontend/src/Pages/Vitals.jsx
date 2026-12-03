import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Trash2 } from "lucide-react";
import PatientPage from "../components/account/PatientPage";
import PersonSelect from "../components/family/PersonSelect";
import { useFamily } from "../components/family/useFamily";
import TrendChart from "../components/health/TrendChart";
import { FLAG_STYLE, SUGAR_CONTEXT, VITAL_TABS, readingText } from "../components/health/vitalsText";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";

const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm";

const Vitals = () => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const { members } = useFamily(token, isPatient);
  const [memberId, setMemberId] = useState("");
  const [tab, setTab] = useState("bp");
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ systolic: "", diastolic: "", value: "", context: "fasting", note: "" });
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [saving, setSaving] = useState(false);
  const current = VITAL_TABS.find((item) => item.type === tab);

  const load = useCallback(() => {
    const query = new URLSearchParams({ days: "180", ...(memberId && { member: memberId }) });
    return api.get(`/vitals?${query}`, { token }).then(setData).catch((error) => setNotice({ error: error.message, message: "" }));
  }, [token, memberId]);
  useEffect(() => {
    if (isPatient) load();
  }, [isPatient, load]);

  const readings = useMemo(() => (data?.readings ?? []).filter((reading) => reading.type === tab), [data, tab]);
  const points = useMemo(() => [...readings].reverse().map((reading) => ({ at: reading.takenAt, values: reading.type === "bp" ? { systolic: reading.systolic, diastolic: reading.diastolic } : { value: reading.value } })), [readings]);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setNotice({ error: "", message: "" });
    try {
      const body = tab === "bp"
        ? { type: tab, systolic: Number(form.systolic), diastolic: Number(form.diastolic) }
        : { type: tab, value: Number(form.value), ...(tab === "sugar" && { context: form.context }) };
      const result = await api.post("/vitals", { ...body, note: form.note, ...(memberId && { memberId }) }, { token });
      setNotice({ error: "", message: result.message });
      setForm((value) => ({ ...value, systolic: "", diastolic: "", value: "", note: "" }));
      await load();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/vitals/${id}`, { token });
      await load();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    }
  };

  return (
    <PatientPage icon={Activity} tone="pink" title="BP & sugar tracker" subtitle="Note your readings at home, see the trend, and your doctor sees it during consultations." wide>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PersonSelect id="vitals-person" label="Readings of" members={members} value={memberId} onChange={setMemberId} />
        {data?.latest && (
          <div className="flex flex-wrap gap-2">
            {VITAL_TABS.filter((item) => data.latest[item.type]).map((item) => {
              const latest = data.latest[item.type];
              return (
                <span key={item.type} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${FLAG_STYLE[latest.flag]?.className}`}>
                  {item.label}: {readingText(latest)} {item.unit}
                </span>
              );
            })}
          </div>
        )}
      </div>

      <div role="tablist" className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {VITAL_TABS.map((item) => (
          <button key={item.type} type="button" role="tab" aria-selected={tab === item.type} onClick={() => setTab(item.type)}
            className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold ${tab === item.type ? "bg-pink-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-950">{current.label} trend <span className="text-sm font-normal text-slate-500">({current.unit}, last 6 months)</span></h2>
          <div className="mt-4"><TrendChart points={points} series={current.series} band={current.band} unit={current.unit} /></div>
          <ul className="mt-5 divide-y divide-slate-100 text-sm">
            {readings.slice(0, 15).map((reading) => (
              <li key={reading._id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-slate-500">{new Date(reading.takenAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                <span className="font-bold text-slate-900">{readingText(reading)} {current.unit}{reading.context ? ` · ${SUGAR_CONTEXT[reading.context]}` : ""}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${FLAG_STYLE[reading.flag]?.className}`}>{FLAG_STYLE[reading.flag]?.label}</span>
                <button type="button" aria-label="Delete reading" onClick={() => remove(reading._id)} className="text-slate-300 hover:text-red-600"><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        </section>

        <form onSubmit={save} className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-950">Add a reading</h2>
          {tab === "bp" ? (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold text-slate-700">Upper (systolic)<input required type="number" value={form.systolic} onChange={(e) => setForm({ ...form, systolic: e.target.value })} placeholder="120" className={inputClass} /></label>
              <label className="text-sm font-semibold text-slate-700">Lower (diastolic)<input required type="number" value={form.diastolic} onChange={(e) => setForm({ ...form, diastolic: e.target.value })} placeholder="80" className={inputClass} /></label>
            </div>
          ) : (
            <label className="mt-4 block text-sm font-semibold text-slate-700">{current.label} ({current.unit})
              <input required type="number" step="0.1" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className={inputClass} />
            </label>
          )}
          {tab === "sugar" && (
            <label className="mt-3 block text-sm font-semibold text-slate-700">When
              <select value={form.context} onChange={(e) => setForm({ ...form, context: e.target.value })} className={inputClass}>
                {Object.entries(SUGAR_CONTEXT).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          )}
          <label className="mt-3 block text-sm font-semibold text-slate-700">Note <span className="font-normal text-slate-500">(optional)</span>
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. after walk" className={inputClass} />
          </label>
          {notice.message && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice.message}</p>}
          {notice.error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice.error}</p>}
          <button type="submit" disabled={saving} className="mt-4 w-full rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-pink-700 disabled:opacity-50">{saving ? "Saving…" : "Save reading"}</button>
          <p className="mt-3 text-xs text-slate-500">Ranges are general guides for adults. Your doctor will tell you what is right for you.</p>
        </form>
      </div>
    </PatientPage>
  );
};

export default Vitals;
