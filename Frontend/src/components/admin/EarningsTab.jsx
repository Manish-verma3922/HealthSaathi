import { useState } from "react";
import { api } from "../../api/client";
import { PERIODS, formatMoney } from "../earnings/earningsText";
import { useAdminData } from "./adminData";
import { Notice, Toolbar } from "./shared";
import { btn } from "./styles";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const ROLE_NAMES = { doctor: "Doctor", medical_store: "Medical store", delivery_boy: "Delivery partner", lab_partner: "Diagnostic lab", ambulance_provider: "Ambulance provider", home_care_provider: "Home care partner" };

const Card = ({ label, value, hint, highlight = false }) => (
  <div className={`rounded-2xl p-5 shadow-sm ${highlight ? "bg-gradient-to-br from-violet-600 to-indigo-600 text-white" : "border border-slate-200 bg-white"}`}>
    <p className={`text-sm ${highlight ? "text-white/80" : "text-slate-500"}`}>{label}</p>
    <p className={`mt-1 text-2xl font-black ${highlight ? "text-white" : "text-slate-950"}`}>{value}</p>
    {hint && <p className={`mt-1 text-xs ${highlight ? "text-white/75" : "text-slate-500"}`}>{hint}</p>}
  </div>
);

// Platform income, every partner's balance, and recording payouts.
const EarningsTab = ({ token }) => {
  const [period, setPeriod] = useState("30d");
  const { data, error, refresh } = useAdminData(`/admin/earnings?period=${period}`, token);
  const [payingId, setPayingId] = useState("");
  // "payout" (money to the partner) or "cash" (cash a rider handed over).
  const [formKind, setFormKind] = useState("payout");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");

  const startPayout = (partner) => {
    setPayingId(partner.user._id);
    setFormKind("payout");
    setAmount(partner.due > 0 ? String(partner.due) : "");
    setReference("");
    setFormError("");
  };

  const startCash = (partner) => {
    setPayingId(partner.user._id);
    setFormKind("cash");
    setAmount(String(partner.cashInHand));
    setReference("");
    setFormError("");
  };

  const recordPayout = async (event) => {
    event.preventDefault();
    setFormError("");
    try {
      const path = formKind === "cash" ? "/admin/cash-deposits" : "/admin/payouts";
      const result = await api.post(path, { userId: payingId, amount: Number(amount), reference }, { token });
      setMessage(result.message);
      setPayingId("");
      await refresh();
    } catch (requestError) {
      setFormError(requestError.message);
    }
  };

  return (
    <div>
      <Toolbar>
        <p className="text-sm text-slate-600">Platform income for the period, and what each partner is owed.</p>
        <select aria-label="Period" value={period} onChange={(event) => setPeriod(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold shadow-sm">
          {PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Toolbar>
      <Notice error={error} message={message} />
      {!data && !error && <LoadingSkeleton label="Loading earnings..." variant="cards" rows={4} />}
      {data && (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card label="Consultation fees" value={formatMoney(data.consultations.gross)} hint={`${data.consultations.count} completed · ${formatMoney(data.consultations.commission)} commission`} />
            <Card label="Medicine sales" value={formatMoney(data.orders.gross)} hint={`${data.orders.count} delivered · ${formatMoney(data.orders.commission)} commission`} />
            <Card label="Delivery payouts" value={formatMoney(data.deliveries.cost)} hint={`${data.deliveries.count} deliveries × ${formatMoney(data.rates.riderPayPerDelivery)}`} />
            {data.labBookings && <Card label="Lab tests" value={formatMoney(data.labBookings.gross)} hint={`${data.labBookings.count} reports · ${formatMoney(data.labBookings.commission)} commission`} />}
            {data.ambulanceTrips && <Card label="Ambulance fares" value={formatMoney(data.ambulanceTrips.gross)} hint={`${data.ambulanceTrips.count} trips · ${formatMoney(data.ambulanceTrips.commission)} commission`} />}
            {data.homeCareVisits && <Card label="Home care visits" value={formatMoney(data.homeCareVisits.gross)} hint={`${data.homeCareVisits.count} visits · ${formatMoney(data.homeCareVisits.commission)} commission`} />}
            <Card highlight label="Platform net income" value={formatMoney(data.platformNet)} hint="All commissions and delivery fees minus delivery pay" />
            {data.cashWithRiders > 0 && <Card label="Cash with riders" value={formatMoney(data.cashWithRiders)} hint="Collected on cash orders, not handed over yet" />}
          </div>

          <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <h3 className="border-b border-slate-100 px-5 py-4 font-bold text-slate-950">Partner balances (all time)</h3>
            {data.partners.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">No partner has earned anything yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.partners.map((partner) => (
                  <li key={partner.user._id} className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                        <p className="font-semibold text-slate-900">{partner.user.fullName}</p>
                        <p className="break-words text-xs text-slate-500">{ROLE_NAMES[partner.user.role]} · {partner.user.email} · paid out {formatMoney(partner.paidOut)}</p>
                        {partner.cashInHand > 0 && (
                          <p className="mt-0.5 text-xs font-semibold text-amber-700">Holding {formatMoney(partner.cashInHand)} collected cash</p>
                        )}
                      </div>
                      <p className={`text-sm font-bold ${partner.due >= 0 ? "text-green-700" : "text-amber-700"}`}>
                        {partner.due >= 0 ? `Due ${formatMoney(partner.due)}` : `Owes ${formatMoney(-partner.due)}`}
                      </p>
                      {payingId !== partner.user._id && partner.cashInHand > 0 && (
                        <button type="button" onClick={() => startCash(partner)} className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-900 hover:bg-amber-100">Record cash received</button>
                      )}
                      {payingId !== partner.user._id && (
                        <button type="button" onClick={() => startPayout(partner)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50">Record payout</button>
                      )}
                    </div>
                    {payingId === partner.user._id && (
                      <form onSubmit={recordPayout} className="mt-3 flex flex-wrap items-end gap-2 rounded-xl bg-slate-50 p-3">
                        <label className="text-sm font-semibold text-slate-700">
                          Amount (₹)
                          <input type="number" min={1} step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 block w-32 rounded-lg border border-slate-300 px-3 py-2 font-normal" />
                        </label>
                        <label className="text-sm font-semibold text-slate-700">
                          UTR / reference
                          <input maxLength={100} value={reference} onChange={(event) => setReference(event.target.value)} className="mt-1 block w-48 rounded-lg border border-slate-300 px-3 py-2 font-normal" />
                        </label>
                        <button type="submit" className={btn.primary}>{formKind === "cash" ? "Save cash received" : "Save payout"}</button>
                        <button type="button" onClick={() => setPayingId("")} className={btn.secondary}>Cancel</button>
                        {formError && <p role="alert" className="w-full text-sm text-red-700">{formError}</p>}
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="mt-3 text-xs text-slate-500">
            Commission: doctors {data.rates.doctorCommissionPercent}%, stores {data.rates.storeCommissionPercent}%. Change with DOCTOR_COMMISSION_PERCENT, STORE_COMMISSION_PERCENT and RIDER_PAY_PER_DELIVERY in the API settings.
            {" "}Riders holding RIDER_CASH_LIMIT or more in collected cash get no new cash orders until you record the handover.
          </p>
        </>
      )}
    </div>
  );
};

export default EarningsTab;
