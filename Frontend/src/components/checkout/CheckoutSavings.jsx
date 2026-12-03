import { useEffect, useState } from "react";
import { BadgePercent, Wallet, X } from "lucide-react";
import { api } from "../../api/client";

// Coupon code and wallet money for the checkout. Reports { couponCode, discount, useWallet } upwards;
// the server checks everything again when the order is placed.
const CheckoutSavings = ({ token, subtotal, payable, onChange }) => {
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState(null); // { code, discount, message }
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [offers, setOffers] = useState([]);
  const [balance, setBalance] = useState(0);
  const [useWallet, setUseWallet] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => api.get("/coupons", { signal: controller.signal })).then((result) => setOffers(result?.coupons ?? [])).catch(() => {});
    Promise.resolve().then(() => api.get("/wallet", { token, signal: controller.signal })).then((result) => setBalance(result?.balance ?? 0)).catch(() => {});
    return () => controller.abort();
  }, [token]);

  // A changed cart may change (or cancel) the discount, so the coupon is checked again.
  useEffect(() => {
    if (!applied) return;
    let cancelled = false;
    api.post("/coupons/check", { code: applied.code, subtotal }, { token })
      .then((result) => !cancelled && setApplied({ code: applied.code, discount: result.discount, message: result.message }))
      .catch((requestError) => {
        if (cancelled) return;
        setApplied(null);
        setError(requestError.message);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-check only when the subtotal changes
  }, [subtotal]);

  const discount = applied?.discount ?? 0;
  const walletUsed = useWallet ? Math.min(balance, Math.max(0, payable - discount)) : 0;
  useEffect(() => {
    onChange({ couponCode: applied?.code ?? "", discount, useWallet, walletUsed });
  }, [applied, discount, useWallet, walletUsed, onChange]);

  const apply = async (value = code) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setChecking(true);
    setError("");
    try {
      const result = await api.post("/coupons/check", { code: trimmed, subtotal }, { token });
      setApplied({ code: result.coupon.code, discount: result.discount, message: result.message });
      setCode("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-3 border-t border-slate-100 px-5 py-4 text-sm">
      {applied ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900">
          <span className="flex items-center gap-2 font-semibold"><BadgePercent size={16} /> {applied.code}: −₹{applied.discount}</span>
          <button type="button" aria-label="Remove coupon" onClick={() => setApplied(null)} className="text-emerald-800"><X size={16} /></button>
        </div>
      ) : (
        <div>
          <label htmlFor="coupon-code" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Coupon code</label>
          <div className="mt-1 flex gap-2">
            <input
              id="coupon-code"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="e.g. PEHLA50"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 font-mono uppercase"
            />
            <button type="button" disabled={checking || !code.trim()} onClick={() => apply()} className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white disabled:opacity-50">
              {checking ? "…" : "Apply"}
            </button>
          </div>
          {offers.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {offers.slice(0, 3).map((offer) => (
                <button key={offer.code} type="button" onClick={() => apply(offer.code)} className="rounded-full border border-dashed border-emerald-400 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50" title={offer.description}>
                  {offer.code}{offer.description ? ` · ${offer.description}` : ""}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {balance > 0 && (
        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2">
          <span className="flex items-center gap-2 text-indigo-900"><Wallet size={16} /> Use wallet balance (₹{balance})</span>
          <input type="checkbox" checked={useWallet} onChange={(event) => setUseWallet(event.target.checked)} aria-label="Use wallet balance" />
        </label>
      )}
    </div>
  );
};

export default CheckoutSavings;
