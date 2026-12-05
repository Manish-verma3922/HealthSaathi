import { useState } from "react";
import { Phone } from "lucide-react";
import { api } from "../../api/client";
import { EmptyState, Intro, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import { promptDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const CONDITIONS = { diabetes: "Diabetes", blood_pressure: "Blood pressure", heart: "Heart", thyroid: "Thyroid", general: "General" };
const EMPTY = { name: "", condition: "diabetes", monthlyPrice: "", consultsPerMonth: "1", medicineDiscountPercent: "10", description: "", benefits: "" };
const input = "rounded-xl border border-slate-300 px-3 py-1.5 text-sm";

const PlanForm = ({ token, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const result = await api.post("/admin/care-plans", { ...form, monthlyPrice: Number(form.monthlyPrice), consultsPerMonth: Number(form.consultsPerMonth), medicineDiscountPercent: Number(form.medicineDiscountPercent) }, { token });
      setForm(EMPTY);
      onSaved(result.message);
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  return (
    <form onSubmit={submit} className="mt-3 space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-semibold text-slate-900">Add a plan</p>
      <div className="flex flex-wrap gap-2">
        <input required value={form.name} onChange={set("name")} placeholder="Plan name" aria-label="Plan name" className={`${input} min-w-48 flex-1`} />
        <select value={form.condition} onChange={set("condition")} aria-label="Condition" className={input}>
          {Object.entries(CONDITIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <input required type="number" min="0" value={form.monthlyPrice} onChange={set("monthlyPrice")} placeholder="₹ / month" aria-label="Monthly price" className={`${input} w-28`} />
        <input type="number" min="0" max="30" value={form.consultsPerMonth} onChange={set("consultsPerMonth")} aria-label="Consultations per month" title="Consultations per month" className={`${input} w-20`} />
        <input type="number" min="0" max="50" value={form.medicineDiscountPercent} onChange={set("medicineDiscountPercent")} aria-label="Medicine discount percent" title="Medicine discount %" className={`${input} w-20`} />
      </div>
      <textarea value={form.description} onChange={set("description")} rows={2} placeholder="Who it is for" aria-label="Description" className={`${input} w-full`} />
      <textarea value={form.benefits} onChange={set("benefits")} rows={3} placeholder="Benefits, one per line" aria-label="Benefits" className={`${input} w-full`} />
      <div className="flex items-center gap-3">
        <button type="submit" className="rounded-xl bg-violet-600 px-4 py-1.5 text-sm font-semibold text-white">Add plan</button>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </form>
  );
};

// Diabetes / BP / heart / thyroid plans and the patients who asked to join.
const CarePlansTab = ({ token }) => {
  const [status, setStatus] = useState("requested");
  const enrollments = useAdminData(`/admin/care-plan-enrollments?status=${status}`, token);
  const plans = useAdminData("/admin/care-plans", token);
  const [notice, setNotice] = useState({ error: "", message: "" });
  const run = async (action) => {
    try {
      const result = await action();
      setNotice({ error: "", message: result.message });
      enrollments.refresh();
      plans.refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };
  const update = async (enrollment, nextStatus) => {
    const adminNote = await promptDialog({
      title: nextStatus === "active" ? "Activate this plan" : "Cancel this plan",
      message: nextStatus === "active" ? "Payment received? Add a note for the patient (optional):" : "Reason for the patient:",
      defaultValue: nextStatus === "active" ? "Payment received. Welcome!" : "",
      confirmLabel: nextStatus === "active" ? "Activate" : "Cancel plan",
    });
    if (adminNote === null) return;
    run(() => api.patch(`/admin/care-plan-enrollments/${enrollment._id}`, { status: nextStatus, adminNote }, { token }));
  };

  return (
    <div className="space-y-8">
      <section>
        <Intro>Call each patient who asks to join, explain the plan, take payment, then activate it. Patients are reminded 5 days before it ends.</Intro>
        <StatusFilter value={status} onChange={setStatus} options={[["requested", "New requests"], ["active", "Active"], ["expired", "Ended"], ["cancelled", "Cancelled"]]} />
        <Notice error={notice.error || enrollments.error} message={notice.message} />
        {!enrollments.data ? <LoadingSkeleton label="Loading requests..." /> : enrollments.data.enrollments.length === 0 ? <EmptyState>Nothing here.</EmptyState> : (
          <ul className="mt-4 space-y-3">
            {enrollments.data.enrollments.map((enrollment) => (
              <li key={enrollment._id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-sm">
                  <p className="font-bold text-slate-950">{enrollment.planName} · {enrollment.months} month{enrollment.months > 1 ? "s" : ""} · ₹{enrollment.total}</p>
                  <p className="text-slate-600">For {enrollment.personName} · asked {formatDate(enrollment.createdAt)}{enrollment.endsOn && ` · until ${enrollment.endsOn}`}</p>
                  {enrollment.notes && <p className="text-slate-700">“{enrollment.notes}”</p>}
                  <a href={`tel:${enrollment.user?.mobile}`} className="mt-1 inline-flex items-center gap-1 text-violet-700"><Phone size={13} /> {enrollment.user?.fullName} · {enrollment.user?.mobile}</a>
                </div>
                <div className="flex gap-2">
                  {enrollment.status === "requested" && <button type="button" onClick={() => update(enrollment, "active")} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white">Activate</button>}
                  {["requested", "active"].includes(enrollment.status) && <button type="button" onClick={() => update(enrollment, "cancelled")} className="rounded-xl border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-700">Cancel</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-slate-950">Plans & prices</h2>
          <button type="button" onClick={() => run(() => api.post("/admin/care-plans/import-starter", {}, { token }))} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700">Add starter plans</button>
        </div>
        <PlanForm token={token} onSaved={(message) => { setNotice({ error: "", message }); plans.refresh(); }} />
        {plans.data?.plans.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {plans.data.plans.map((plan) => (
              <li key={plan._id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                <span className={plan.isActive ? "text-slate-900" : "text-slate-400 line-through"}>{plan.name} <span className="text-xs text-slate-500">({CONDITIONS[plan.condition]})</span></span>
                <span className="flex items-center gap-2">
                  ₹<input type="number" min="0" defaultValue={plan.monthlyPrice} aria-label={`Monthly price of ${plan.name}`} onBlur={(e) => Number(e.target.value) !== plan.monthlyPrice && run(() => api.patch(`/admin/care-plans/${plan._id}`, { monthlyPrice: Number(e.target.value) }, { token }))} className="w-24 rounded-lg border border-slate-300 px-2 py-1" />/mo
                  <button type="button" onClick={() => run(() => api.patch(`/admin/care-plans/${plan._id}`, { isActive: !plan.isActive }, { token }))} className="text-xs font-semibold text-violet-700">{plan.isActive ? "Hide" : "Show"}</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default CarePlansTab;
