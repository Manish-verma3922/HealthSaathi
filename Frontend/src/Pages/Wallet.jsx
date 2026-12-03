import { useEffect, useState } from "react";
import { Copy, Gift, Share2, Wallet as WalletIcon } from "lucide-react";
import PatientPage from "../components/account/PatientPage";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const TYPE_LABELS = {
  referral_reward: "Referral reward",
  referral_welcome: "Welcome reward",
  order_payment: "Used on an order",
  order_refund: "Returned from a cancelled order",
  admin_credit: "Added by Health Saathi",
  admin_debit: "Adjusted by Health Saathi",
};

const Wallet = () => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isPatient) return undefined;
    const controller = new AbortController();
    api.get("/wallet", { token, signal: controller.signal }).then(setData).catch((requestError) => requestError.name !== "AbortError" && setError(requestError.message));
    return () => controller.abort();
  }, [isPatient, token]);

  const link = data ? `${window.location.origin}/register?ref=${data.referral.code}` : "";
  const message = data ? `Health Saathi se doctor, dawai aur lab test ghar baithe. Mere code ${data.referral.code} se join karo aur pehle order par ₹${data.referral.rewards.friend} wallet mein pao: ${link}` : "";

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Health Saathi", text: message, url: link });
        return;
      } catch {
        // Cancelled: fall back to copying.
      }
    }
    await navigator.clipboard?.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <PatientPage icon={WalletIcon} tone="amber" title="Wallet & refer" subtitle="Invite friends and family. When they get their first order, you both get money in your wallet.">
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {!data ? <LoadingSkeleton label="Loading…" /> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 p-6 text-white shadow-xl">
            <p className="text-sm font-semibold text-white/80">Wallet balance</p>
            <p className="mt-1 text-4xl font-extrabold">₹{data.balance}</p>
            <p className="mt-2 text-sm text-white/85">Use it at checkout on any medicine order.</p>
          </section>
          <section className="rounded-3xl border border-amber-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><Gift className="text-amber-600" /> Refer & earn ₹{data.referral.rewards.referrer}</h2>
            <p className="mt-1 text-sm text-slate-600">Your friend gets ₹{data.referral.rewards.friend} too, after their first order is delivered.</p>
            <div className="mt-4 flex items-center gap-2">
              <span className="flex-1 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 px-4 py-3 text-center font-mono text-xl font-bold tracking-widest text-amber-900">{data.referral.code}</span>
              <button type="button" aria-label="Copy code" onClick={async () => { await navigator.clipboard?.writeText(data.referral.code); setCopied(true); setTimeout(() => setCopied(false), 2500); }} className="rounded-xl border border-slate-200 p-3 text-slate-600 hover:bg-slate-50"><Copy size={18} /></button>
            </div>
            <button type="button" onClick={share} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-bold text-white hover:bg-amber-700"><Share2 size={16} /> Share invite</button>
            {copied && <p role="status" className="mt-2 text-center text-xs text-emerald-700">Copied!</p>}
            <p className="mt-4 text-sm text-slate-600">{data.referral.friendsJoined} friend{data.referral.friendsJoined === 1 ? "" : "s"} joined · ₹{data.referral.earned} earned</p>
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <h2 className="text-lg font-bold text-slate-950">History</h2>
            {data.transactions.length === 0 ? <p className="mt-3 text-sm text-slate-500">No wallet activity yet.</p> : (
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {data.transactions.map((item) => (
                  <li key={item._id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-semibold text-slate-900">{TYPE_LABELS[item.type] ?? item.type}</p>
                      <p className="text-xs text-slate-500">{item.note} · {new Date(item.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
                    </div>
                    <span className={`font-bold ${item.amount >= 0 ? "text-emerald-700" : "text-slate-700"}`}>{item.amount >= 0 ? "+" : "−"}₹{Math.abs(item.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </PatientPage>
  );
};

export default Wallet;
