import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CalendarClock, Pause, Play, Repeat, SkipForward, Trash2 } from "lucide-react";
import { api } from "../../api/client";
import { useCart } from "../../context/useCart";
import { toCartItem } from "../../utils/cartItem";
import { confirmDialog } from "../ui/dialog.js";

const EVERY = [15, 30, 45, 60, 90];
const formatDay = (value) => new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

// "Repeat every month" for a delivered order (BP, sugar, thyroid medicines…).
export const RepeatOrderButton = ({ order, token, onCreated }) => {
  const [open, setOpen] = useState(false);
  const [everyDays, setEveryDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ error: "", message: "" });
  const save = async () => {
    setBusy(true);
    setNotice({ error: "", message: "" });
    try {
      const result = await api.post("/repeat-orders", { orderId: order._id, everyDays }, { token });
      setNotice({ error: "", message: result.message });
      setOpen(false);
      onCreated?.();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-100">
          <Repeat size={15} /> Repeat this order regularly
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm">
          <span className="font-semibold text-indigo-950">Remind me to reorder every</span>
          <select value={everyDays} onChange={(event) => setEveryDays(Number(event.target.value))} aria-label="Repeat every" className="rounded-lg border border-indigo-200 bg-white px-2 py-1.5">
            {EVERY.map((days) => <option key={days} value={days}>{days} days</option>)}
          </select>
          <button type="button" disabled={busy} onClick={save} className="rounded-lg bg-indigo-700 px-3 py-1.5 font-bold text-white disabled:opacity-60">Save</button>
          <button type="button" onClick={() => setOpen(false)} className="px-2 py-1.5 font-semibold text-slate-600">Cancel</button>
        </div>
      )}
      {notice.message && <p role="status" className="mt-2 text-sm text-emerald-800">{notice.message}</p>}
      {notice.error && <p role="alert" className="mt-2 text-sm text-red-700">{notice.error}</p>}
    </div>
  );
};

// The patient's monthly refills, with one-tap "Reorder now".
const MonthlyRefills = ({ token, version }) => {
  const [plans, setPlans] = useState(null);
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [busy, setBusy] = useState("");
  const { replaceItems } = useCart();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const highlighted = searchParams.get("refill");

  const load = useCallback(() => api.get("/repeat-orders", { token }).then((result) => setPlans(result.plans ?? [])).catch(() => setPlans([])), [token]);
  useEffect(() => {
    load();
  }, [load, version]);

  const run = async (plan, action) => {
    setBusy(plan._id);
    setNotice({ error: "", message: "" });
    try {
      const result = await action();
      if (result?.message) setNotice({ error: "", message: result.message });
      await load();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setBusy("");
    }
  };

  const reorder = async (plan) => {
    setBusy(plan._id);
    setNotice({ error: "", message: "" });
    try {
      const { available, missing } = await api.post(`/repeat-orders/${plan._id}/reorder`, {}, { token });
      if (!available.length) {
        setNotice({ error: "None of these medicines is in stock at the pharmacy right now. Search for them on the Medicines page.", message: "" });
        return;
      }
      replaceItems(available.map(({ medicine, quantity }) => toCartItem(medicine, medicine.pharmacy, quantity)));
      navigate(`/checkout${missing.length ? `?missing=${encodeURIComponent(missing.join(", "))}` : ""}`);
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setBusy("");
    }
  };

  if (!plans?.length) return null;
  return (
    <section className="mt-8 rounded-3xl border border-indigo-200 bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><Repeat size={19} className="text-indigo-600" /> Monthly refills</h2>
      <p className="mt-1 text-sm text-slate-600">We remind you 2 days before each refill. Tap “Reorder now” to fill your cart and check out.</p>
      {notice.message && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice.message}</p>}
      {notice.error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice.error}</p>}
      <ul className="mt-4 space-y-3">
        {plans.map((plan) => (
          <li key={plan._id} className={`rounded-2xl border p-4 ${highlighted === plan._id ? "border-indigo-400 ring-2 ring-indigo-200" : "border-slate-200"} ${plan.isActive ? "" : "opacity-70"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-950">{plan.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                  <CalendarClock size={14} /> Every {plan.everyDays} days · {plan.pharmacyName}
                  {plan.isActive ? <> · next on <strong className="text-slate-900">{formatDay(plan.nextDueOn)}</strong></> : " · paused"}
                </p>
              </div>
              {plan.isActive && (
                <button type="button" disabled={busy === plan._id} onClick={() => reorder(plan)} className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
                  Reorder now
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
              {plan.isActive && (
                <button type="button" disabled={busy === plan._id} onClick={() => run(plan, () => api.patch(`/repeat-orders/${plan._id}`, { skip: true }, { token }))} className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900">
                  <SkipForward size={13} /> Skip this time
                </button>
              )}
              <button type="button" disabled={busy === plan._id} onClick={() => run(plan, () => api.patch(`/repeat-orders/${plan._id}`, { isActive: !plan.isActive }, { token }))} className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900">
                {plan.isActive ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Resume</>}
              </button>
              <label className="inline-flex items-center gap-1 text-slate-600">
                Every
                <select value={plan.everyDays} onChange={(event) => run(plan, () => api.patch(`/repeat-orders/${plan._id}`, { everyDays: Number(event.target.value) }, { token }))} aria-label="Repeat every" className="rounded-md border border-slate-200 px-1 py-0.5">
                  {EVERY.map((days) => <option key={days} value={days}>{days} days</option>)}
                </select>
              </label>
              <button
                type="button"
                disabled={busy === plan._id}
                onClick={async () => (await confirmDialog({ title: "Remove this monthly refill?", message: "You will stop getting reminders for it.", confirmLabel: "Remove" })) && run(plan, () => api.delete(`/repeat-orders/${plan._id}`, { token }))}
                className="inline-flex items-center gap-1 text-red-700 hover:text-red-900"
              >
                <Trash2 size={13} /> Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default MonthlyRefills;
