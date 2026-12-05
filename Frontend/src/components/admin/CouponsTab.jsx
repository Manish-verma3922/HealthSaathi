import { useState } from "react";
import { api } from "../../api/client";
import { EmptyState, Notice } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const emptyForm = { code: "", description: "", type: "flat", value: "", maxDiscount: "", minOrder: "", usageLimit: "", perUserLimit: "1", validUntil: "", firstOrderOnly: false };
const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm";

// Offer codes for medicine orders: create, see usage, switch off.
const CouponsTab = ({ token }) => {
  const { data, error, refresh } = useAdminData("/admin/coupons", token);
  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState({ error: "", message: "" });
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const create = async (event) => {
    event.preventDefault();
    try {
      const result = await api.post("/admin/coupons", {
        ...form,
        value: Number(form.value),
        validUntil: form.validUntil ? new Date(`${form.validUntil}T23:59:59+05:30`).toISOString() : null,
      }, { token });
      setNotice({ error: "", message: result.message });
      setForm(emptyForm);
      refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };

  const toggle = async (coupon) => {
    try {
      await api.patch(`/admin/coupons/${coupon._id}`, { isActive: !coupon.isActive }, { token });
      refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };

  return (
    <div>
      <form onSubmit={create} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-950">New coupon</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className="text-sm font-medium text-slate-700">Code<input required value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} placeholder="PEHLA50" className={`${inputClass} font-mono uppercase`} /></label>
          <label className="text-sm font-medium text-slate-700">Type
            <select value={form.type} onChange={(e) => set("type", e.target.value)} className={inputClass}><option value="flat">₹ off</option><option value="percent">% off</option></select>
          </label>
          <label className="text-sm font-medium text-slate-700">{form.type === "flat" ? "Rupees off" : "Percent off"}<input required type="number" min="1" value={form.value} onChange={(e) => set("value", e.target.value)} className={inputClass} /></label>
          {form.type === "percent" && <label className="text-sm font-medium text-slate-700">Max discount (₹)<input type="number" min="0" value={form.maxDiscount} onChange={(e) => set("maxDiscount", e.target.value)} className={inputClass} /></label>}
          <label className="text-sm font-medium text-slate-700">Min order (₹)<input type="number" min="0" value={form.minOrder} onChange={(e) => set("minOrder", e.target.value)} className={inputClass} /></label>
          <label className="text-sm font-medium text-slate-700">Total uses (0 = no limit)<input type="number" min="0" value={form.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} className={inputClass} /></label>
          <label className="text-sm font-medium text-slate-700">Uses per customer<input type="number" min="1" value={form.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} className={inputClass} /></label>
          <label className="text-sm font-medium text-slate-700">Valid until<input type="date" value={form.validUntil} onChange={(e) => set("validUntil", e.target.value)} className={inputClass} /></label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-3">Description (shown to customers)<input value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={200} placeholder="₹50 off your first order" className={inputClass} /></label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={form.firstOrderOnly} onChange={(e) => set("firstOrderOnly", e.target.checked)} /> First order only</label>
        </div>
        <button type="submit" className="mt-4 rounded-xl bg-violet-600 px-5 py-2 text-sm font-bold text-white">Create coupon</button>
      </form>
      <Notice error={notice.error || error} message={notice.message} />
      {!data ? <LoadingSkeleton label="Loading coupons..." /> : data.coupons.length === 0 ? <EmptyState>No coupons yet.</EmptyState> : (
        <ul className="mt-4 space-y-2">
          {data.coupons.map((coupon) => (
            <li key={coupon._id} className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 ${coupon.isActive ? "border-slate-200" : "border-dashed border-slate-300 opacity-70"}`}>
              <div>
                <p className="font-mono font-bold text-slate-950">{coupon.code} <span className="font-sans text-sm font-normal text-slate-600">· {coupon.type === "flat" ? `₹${coupon.value} off` : `${coupon.value}% off${coupon.maxDiscount ? ` up to ₹${coupon.maxDiscount}` : ""}`}{coupon.minOrder ? ` · min ₹${coupon.minOrder}` : ""}{coupon.firstOrderOnly ? " · first order" : ""}</span></p>
                <p className="text-xs text-slate-500">{coupon.description} · used {coupon.usedCount}{coupon.usageLimit ? `/${coupon.usageLimit}` : ""} times · ₹{coupon.totalDiscount} given{coupon.validUntil ? ` · until ${formatDate(coupon.validUntil)}` : ""}</p>
              </div>
              <button type="button" onClick={() => toggle(coupon)} className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${coupon.isActive ? "border border-red-200 text-red-700" : "bg-emerald-600 text-white"}`}>{coupon.isActive ? "Switch off" : "Switch on"}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default CouponsTab;
