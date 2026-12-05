import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, CheckCircle2, HeartPulse, ShieldCheck } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import PersonSelect from "../components/family/PersonSelect";
import { useFamily } from "../components/family/useFamily";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { api } from "../api/client";

const CONDITION = { diabetes: "Diabetes", blood_pressure: "Blood pressure", heart: "Heart", thyroid: "Thyroid", general: "General health" };
const STATUS = {
  requested: ["Waiting for our call", "bg-amber-100 text-amber-900"],
  active: ["Active", "bg-emerald-100 text-emerald-800"],
  expired: ["Ended", "bg-slate-100 text-slate-600"],
  cancelled: ["Cancelled", "bg-slate-100 text-slate-600"],
};
const formatDay = (value) => (value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

// Monthly programmes for long-term conditions: follow-ups, tests and medicine discounts.
const CarePlans = () => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const { members } = useFamily(token, isPatient);
  const [plans, setPlans] = useState([]);
  const [months, setMonths] = useState([1, 3, 6, 12]);
  const [chosen, setChosen] = useState(null);
  const [form, setForm] = useState({ months: 3, memberId: "", notes: "" });
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/care-plans").then((result) => {
      setPlans(result.plans ?? []);
      if (result.months) setMonths(result.months);
    }).catch(() => {});
  }, []);
  const loadMine = useCallback((signal) => api.get("/care-plans/mine", { token, signal }), [token]);
  const { data: mine, refresh } = usePolling(loadMine, 120_000, isPatient);

  const enroll = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice({ error: "", message: "" });
    try {
      const result = await api.post("/care-plans/enroll", { planId: chosen._id, months: Number(form.months), notes: form.notes, ...(form.memberId && { memberId: form.memberId }) }, { token });
      setNotice({ error: "", message: result.message });
      setChosen(null);
      await refresh();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setBusy(false);
    }
  };
  const cancel = async (enrollment) => {
    try {
      const result = await api.patch(`/care-plans/mine/${enrollment._id}/cancel`, undefined, { token });
      setNotice({ error: "", message: result.message });
      await refresh();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader icon={HeartPulse} tone="emerald" eyebrow="Long-term care" title="Diabetes & BP care plans" subtitle="Regular doctor follow-ups, tests and medicine discounts for one fixed monthly price. Our care team calls you before anything is charged." />
        {notice.message && <p role="status" className="mt-6 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice.message}</p>}
        {notice.error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice.error}</p>}

        {isPatient && mine?.enrollments?.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-bold text-slate-950">My plans</h2>
            <ul className="mt-3 space-y-3">
              {mine.enrollments.map((enrollment) => {
                const [label, className] = STATUS[enrollment.status];
                return (
                  <li key={enrollment._id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div>
                      <p className="font-bold text-slate-950">{enrollment.planName} · {enrollment.personName}</p>
                      <p className="text-sm text-slate-600">
                        {enrollment.months} month{enrollment.months > 1 ? "s" : ""} · ₹{enrollment.total}
                        {enrollment.status === "active" && ` · until ${formatDay(enrollment.endsOn)}`}
                      </p>
                      {enrollment.adminNote && <p className="text-sm text-slate-500">{enrollment.adminNote}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${className}`}>{label}</span>
                      {enrollment.status === "requested" && <button type="button" onClick={() => cancel(enrollment)} className="text-sm font-semibold text-red-700">Cancel</button>}
                      {enrollment.status === "active" && <Link to="/doctors" className="text-sm font-semibold text-emerald-700">Book follow-up →</Link>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <ul className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <li key={plan._id} className={`flex flex-col rounded-3xl border bg-white p-6 shadow-sm ${chosen?._id === plan._id ? "border-emerald-400 ring-2 ring-emerald-200" : "border-slate-200"}`}>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"><Activity size={13} /> {CONDITION[plan.condition]}</span>
              <h2 className="mt-3 text-xl font-extrabold text-slate-950">{plan.name}</h2>
              <p className="mt-1 text-sm text-slate-600">{plan.description}</p>
              <ul className="mt-4 flex-1 space-y-2">
                {plan.benefits.map((benefit) => (
                  <li key={benefit} className="flex gap-2 text-sm text-slate-700"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" /> {benefit}</li>
                ))}
              </ul>
              <div className="mt-5 flex items-center justify-between">
                <p className="text-2xl font-black text-slate-950">₹{plan.monthlyPrice}<span className="text-sm font-normal text-slate-500"> / month</span></p>
                <button type="button" onClick={() => setChosen(plan)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700">Join</button>
              </div>
            </li>
          ))}
          {plans.length === 0 && <li className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500 md:col-span-2 lg:col-span-3">Care plans will appear here soon.</li>}
        </ul>

        {chosen && (
          !isPatient ? (
            <p className="mt-6 rounded-2xl bg-amber-50 p-5 text-sm text-amber-900"><Link to="/login" className="font-bold underline">Sign in</Link> with a patient account to join {chosen.name}.</p>
          ) : (
            <form onSubmit={enroll} className="mt-6 grid gap-4 rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm sm:grid-cols-3">
              <h2 className="text-lg font-bold text-slate-950 sm:col-span-3">Join {chosen.name}</h2>
              <PersonSelect id="careplan-person" label="For" members={members} value={form.memberId} onChange={(value) => setForm({ ...form, memberId: value })} />
              <label className="text-sm font-semibold text-slate-700">For how long
                <select value={form.months} onChange={(e) => setForm({ ...form, months: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm">
                  {months.map((count) => <option key={count} value={count}>{count} month{count > 1 ? "s" : ""} · ₹{chosen.monthlyPrice * count}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">Anything we should know?
                <input value={form.notes} maxLength={500} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g. on insulin, last HbA1c 8.2" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm" />
              </label>
              <p className="flex items-center gap-2 text-xs text-slate-500 sm:col-span-3"><ShieldCheck size={14} /> Nothing is charged now. Our care team calls you to explain the plan and take payment.</p>
              <div className="flex gap-3 sm:col-span-3">
                <button type="submit" disabled={busy} className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? "Sending…" : "Send request"}</button>
                <button type="button" onClick={() => setChosen(null)} className="text-sm font-semibold text-slate-600">Cancel</button>
              </div>
            </form>
          )
        )}
      </main>
    </div>
  );
};

export default CarePlans;
