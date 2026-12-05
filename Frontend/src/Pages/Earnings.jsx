import { useCallback, useState } from "react";
import { Banknote, Percent, ReceiptIndianRupee, Wallet } from "lucide-react";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import { PERIODS, formatMoney } from "../components/earnings/earningsText";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { api } from "../api/client";
import PageHeader from "../components/PageHeader";
import { Wallet as HeaderIcon } from "lucide-react";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const PARTNER_ROLES = ["doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider"];
const formatDate = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const Stat = ({ icon: Icon, label, value, hint, tone = "blue" }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone === "green" ? "bg-green-50 text-green-700" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}>
      <Icon size={20} />
    </span>
    <p className="mt-4 text-sm text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-black tracking-tight text-slate-950">{value}</p>
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </div>
);

// How the partner's money works, in one sentence per role.
const explainer = (role, rates) => ({
  doctor: `You keep ${100 - rates.doctorCommissionPercent}% of each consultation fee. Fees paid online are collected by Health Saathi and paid out to you; for fees patients paid you directly, only the ${rates.doctorCommissionPercent}% commission is settled.`,
  medical_store: `You keep ${100 - rates.storeCommissionPercent}% of every delivered order. Health Saathi collects online and cash payments and pays out your share.`,
  delivery_boy: `You earn ${formatMoney(rates.riderPayPerDelivery)} for every completed delivery. Cash you collect on delivery is handed over to Health Saathi.`,
  lab_partner: `You keep ${100 - rates.labCommissionPercent}% of each booking once its report is released. Online payments are collected by Health Saathi and paid out to you; for cash you collect, only the ${rates.labCommissionPercent}% commission is settled.`,
  ambulance_provider: `You keep ${100 - rates.ambulanceCommissionPercent}% of each trip's fixed fare. Fares paid online are paid out to you; for cash fares, only the ${rates.ambulanceCommissionPercent}% commission is settled.`,
  home_care_provider: `You keep ${100 - (rates.homeCareCommissionPercent ?? 0)}% of every completed home visit. Patients pay you directly after the visit, so only the ${rates.homeCareCommissionPercent ?? 0}% commission is settled with Health Saathi.`,
}[role]);

const commissionFor = (role, rates) => ({
  doctor: [rates.doctorCommissionPercent, "consultation"],
  medical_store: [rates.storeCommissionPercent, "order"],
  lab_partner: [rates.labCommissionPercent, "booking"],
  ambulance_provider: [rates.ambulanceCommissionPercent, "trip"],
  home_care_provider: [rates.homeCareCommissionPercent, "visit"],
}[role] ?? [0, "item"]);

// Summary cards, line items and payouts for one partner.
const EarningsStatement = ({ data, role }) => {
  const { summary, balance, rates, rows, payouts, cash, deposits = [] } = data;
  const isRider = role === "delivery_boy";
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={ReceiptIndianRupee} label={isRider ? "Deliveries" : "Earned (before commission)"} value={isRider ? summary.count : formatMoney(summary.gross)} hint={isRider ? "" : `${summary.count} ${commissionFor(role, rates)[1]}${summary.count === 1 ? "" : "s"}`} />
        {!isRider && <Stat icon={Percent} label="Platform commission" value={formatMoney(summary.commission)} hint={`${commissionFor(role, rates)[0]}% per ${commissionFor(role, rates)[1]}`} tone="amber" />}
        <Stat icon={Wallet} label="Your earnings" value={formatMoney(summary.net)} tone="green" />
        {isRider && cash && (
          <Stat
            icon={Banknote}
            label="Cash with you"
            value={formatMoney(cash.inHand)}
            hint={`Collected ${formatMoney(cash.collected)} · handed over ${formatMoney(cash.deposited)}`}
            tone="amber"
          />
        )}
        <Stat
          icon={Banknote}
          label={balance.due >= 0 ? "Payout due to you" : "You owe Health Saathi"}
          value={formatMoney(Math.abs(balance.due))}
          hint={`${formatMoney(balance.paidOut)} paid out so far`}
          tone={balance.due >= 0 ? "green" : "amber"}
        />
      </div>
      <p className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-950">{explainer(role, rates)}</p>
      {cash?.overLimit && (
        <p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          You are holding {formatMoney(cash.inHand)} in collected cash (limit {formatMoney(cash.limit)}). Hand it over to Health Saathi to get cash orders again; prepaid orders still come to you.
        </p>
      )}

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-100 px-5 py-4 font-bold text-slate-950">Earnings</h2>
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">Nothing in this period yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Details</th>
                  {!isRider && <th className="px-5 py-3 text-right">Amount</th>}
                  {!isRider && <th className="px-5 py-3 text-right">Commission</th>}
                  <th className="px-5 py-3 text-right">You earn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">{formatDate(row.date)}</td>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{row.label}</p>
                      <p className="text-xs text-slate-500">{row.detail}{row.collectedBy === "you" ? " · paid to you directly" : ""}</p>
                    </td>
                    {!isRider && <td className="px-5 py-3 text-right text-slate-700">{formatMoney(row.gross)}</td>}
                    {!isRider && <td className="px-5 py-3 text-right text-amber-700">−{formatMoney(row.commission)}</td>}
                    <td className="px-5 py-3 text-right font-semibold text-slate-950">{formatMoney(row.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {isRider && deposits.length > 0 && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-950">Cash handed over</h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {deposits.map((deposit) => (
              <li key={deposit._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="text-slate-600">{formatDate(deposit.receivedAt)}{deposit.reference && ` · Ref ${deposit.reference}`}{deposit.note && ` · ${deposit.note}`}</span>
                <span className="font-bold text-slate-900">{formatMoney(deposit.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-950">Payouts</h2>
        {payouts.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No payouts yet. Health Saathi transfers your balance to your bank account regularly.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {payouts.map((payout) => (
              <li key={payout._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="text-slate-600">{formatDate(payout.paidAt)}{payout.reference && ` · Ref ${payout.reference}`}{payout.note && ` · ${payout.note}`}</span>
                <span className="font-bold text-green-700">{formatMoney(payout.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
};

const Earnings = () => {
  const { token, user } = useAuth();
  const isPartner = Boolean(token && PARTNER_ROLES.includes(user?.role));
  const [period, setPeriod] = useState("30d");
  const load = useCallback((signal) => api.get(`/earnings/me?period=${period}`, { token, signal }), [period, token]);
  const { data, error } = usePolling(load, 120_000, isPartner);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {!isPartner ? (
          <SignInRequired title="Sign in to see your earnings" message="Earnings are available to doctors, medical stores and delivery partners." />
        ) : (
          <>
            <PageHeader
              icon={HeaderIcon}
              tone="emerald"
              eyebrow="Partner dashboard"
              title="Earnings & payouts"
              subtitle="What you earned, the platform commission and your next payout."
              actions={(
                <label className="text-sm">
                  <span className="sr-only">Period</span>
                  <select value={period} onChange={(event) => setPeriod(event.target.value)} className="rounded-xl border-0 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 shadow-lg">
                    {PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              )}
            />
            {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div className="mt-6">
              {data?.period === period ? <EarningsStatement data={data} role={user.role} /> : !error && <LoadingSkeleton label="Loading earnings…" />}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default Earnings;
