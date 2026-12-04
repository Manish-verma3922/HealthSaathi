import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Copy, Gift, TicketPercent, Wallet } from "lucide-react";
import { api } from "../../api/client";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const rupees = (value) => `₹${Number(value).toLocaleString("en-IN")}`;

const offerTitle = (coupon) =>
  coupon.type === "percent" ? `${coupon.value}% off` : `${rupees(coupon.value)} off`;

const offerTerms = (coupon) => {
  const terms = [];
  if (coupon.type === "percent" && coupon.maxDiscount > 0) terms.push(`up to ${rupees(coupon.maxDiscount)}`);
  if (coupon.minOrder > 0) terms.push(`on orders above ${rupees(coupon.minOrder)}`);
  if (coupon.firstOrderOnly) terms.push("first order only");
  if (coupon.validUntil) {
    terms.push(`valid till ${new Date(coupon.validUntil).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`);
  }
  return terms.join(" · ");
};

const tones = [
  "from-indigo-600 via-blue-600 to-cyan-500",
  "from-rose-500 via-pink-500 to-orange-400",
  "from-emerald-500 via-teal-500 to-cyan-500",
  "from-violet-600 via-purple-600 to-fuchsia-500",
];

const CouponCard = ({ coupon, index }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked; the code is visible to type by hand.
    }
  };

  return (
    <li className={`relative flex w-[17rem] shrink-0 snap-start flex-col overflow-hidden rounded-3xl bg-gradient-to-br ${tones[index % tones.length]} p-5 text-white shadow-lg sm:w-auto`}>
      <span className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/15" aria-hidden="true" />
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20"><TicketPercent size={20} /></span>
      <p className="mt-4 text-2xl font-extrabold">{offerTitle(coupon)}</p>
      {coupon.description && <p className="mt-1 text-sm leading-6 text-white/90">{coupon.description}</p>}
      {offerTerms(coupon) && <p className="mt-1 text-xs text-white/75">{offerTerms(coupon)}</p>}
      <div className="mt-auto flex items-center justify-between gap-2 pt-5">
        <span className="rounded-xl border border-dashed border-white/70 bg-white/10 px-3 py-1.5 font-mono text-sm font-black tracking-wider">{coupon.code}</span>
        <button
          type="button"
          onClick={copy}
          aria-label={`Copy coupon code ${coupon.code}`}
          className="keep-light inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-white/90"
        >
          {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
        </button>
      </div>
    </li>
  );
};

// Live offer coupons from the admin panel, plus the wallet and refer-a-friend card.
const OffersSection = () => {
  const [coupons, setCoupons] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve(api.get("/coupons", { signal: controller.signal }))
      .then((data) => setCoupons(Array.isArray(data?.coupons) ? data.coupons.slice(0, 6) : []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <section aria-label="Offers and rewards" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Offers & rewards"
            title="Save more on"
            highlight="every order."
            subtitle={coupons.length
              ? "Copy a code and apply it at checkout on your medicine order."
              : "Offer coupons appear here when they are live. Your wallet and referral rewards are always on."}
          />
        </Reveal>

        <div className={`mt-10 grid gap-5 ${coupons.length ? "lg:grid-cols-[1fr_22rem]" : ""}`}>
          {coupons.length > 0 && (
            <ul className={`-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:pb-0 ${coupons.length === 1 ? "sm:grid-cols-1" : coupons.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-3"}`} aria-label="Offer coupons">
              {coupons.map((coupon, index) => <CouponCard key={coupon.code} coupon={coupon} index={index} />)}
            </ul>
          )}

          <Reveal className={`relative isolate overflow-hidden rounded-3xl bg-slate-950 p-6 text-white sm:p-8 ${coupons.length ? "" : "mx-auto w-full max-w-3xl"}`}>
            <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
            <div className="absolute -right-16 -top-16 -z-10 h-56 w-56 rounded-full bg-indigo-600/40 blur-3xl animate-blob" aria-hidden="true" />
            <div className={coupons.length ? "" : "sm:flex sm:items-center sm:justify-between sm:gap-8"}>
              <div>
                <div className="flex gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-cyan-300"><Wallet size={21} /></span>
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-pink-300"><Gift size={21} /></span>
                </div>
                <h3 className="mt-5 text-xl font-extrabold sm:text-2xl">Wallet & refer a friend</h3>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
                  <li className="flex gap-2"><Check size={16} className="mt-1 shrink-0 text-emerald-400" /> Refunds and rewards land in your wallet.</li>
                  <li className="flex gap-2"><Check size={16} className="mt-1 shrink-0 text-emerald-400" /> Use the balance to pay for medicine orders.</li>
                  <li className="flex gap-2"><Check size={16} className="mt-1 shrink-0 text-emerald-400" /> Share your code: you and your friend both get credit after their first order is delivered.</li>
                </ul>
              </div>
              <Link to="/wallet" className="keep-light group mt-6 inline-flex shrink-0 items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-950 transition hover:-translate-y-0.5">
                Open wallet <ArrowRight size={16} className="transition group-hover:translate-x-1" />
              </Link>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
};

export default OffersSection;
