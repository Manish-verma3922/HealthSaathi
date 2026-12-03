import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Copy, KeyRound, Link2, Link2Off, MessageCircle, Share2, ShieldAlert, Star } from "lucide-react";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import EmergencyNumbers from "../components/ambulance/EmergencyNumbers";
import AmbulanceTrackingView from "../components/ambulance/AmbulanceTrackingView";
import { isLiveStatus, rupees } from "../components/ambulance/ambulanceLabels";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { useRealtimeRoom } from "../realtime/useRealtime";
import { api } from "../api/client";
import { payAmbulanceFare } from "../utils/razorpayCheckout";
import { confirmDialog, promptDialog } from "../components/ui/dialog.js";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

// While a trip is live the page refreshes every 5 seconds (slower when live updates are connected).
const LIVE_REFRESH_MS = 5_000;

const ShareCard = ({ booking, token, onChange }) => {
  const [notice, setNotice] = useState("");
  const url = booking.sharePath ? `${window.location.origin}${booking.sharePath}` : "";
  const message = `Track the ambulance for ${booking.patientName} live on Health Saathi: ${url}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied. Send it to your family.");
    } catch {
      setNotice(url);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: "Live ambulance tracking", text: message, url });
    } catch {
      // The person closed the share sheet.
    }
  };
  const run = async (action) => {
    try {
      const result = await action();
      setNotice(result.message);
      onChange();
    } catch (error) {
      setNotice(error.message);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="flex items-center gap-2 font-bold text-slate-950"><Share2 size={18} className="text-blue-600" /> Share live tracking with family</h2>
      {url ? (
        <>
          <p className="mt-1 text-sm text-slate-600">
            Anyone with this link can see the ambulance on a map, its number plate and the driver's first name, until 2 hours after the trip. They cannot see your phone number, pickup code or health details.
          </p>
          <p className="mt-3 break-all rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">{url}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700">
              <MessageCircle size={16} /> WhatsApp
            </a>
            <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <Copy size={16} /> Copy link
            </button>
            {typeof navigator !== "undefined" && navigator.share && (
              <button type="button" onClick={share} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                <Share2 size={16} /> Share
              </button>
            )}
            {isLiveStatus(booking.status) && (
              <>
                <button type="button" onClick={() => run(() => api.post(`/ambulance/bookings/${booking._id}/share`, undefined, { token }))} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  <Link2 size={16} /> New link
                </button>
                <button type="button" onClick={() => run(() => api.delete(`/ambulance/bookings/${booking._id}/share`, { token }))} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
                  <Link2Off size={16} /> Stop sharing
                </button>
              </>
            )}
          </div>
        </>
      ) : (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">Sharing is off.</p>
          {isLiveStatus(booking.status) && (
            <button type="button" onClick={() => run(() => api.post(`/ambulance/bookings/${booking._id}/share`, undefined, { token }))} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white">
              <Link2 size={16} /> Create tracking link
            </button>
          )}
        </div>
      )}
      {notice && <p role="status" className="mt-3 text-sm text-slate-700">{notice}</p>}
    </section>
  );
};

const SafetyCard = ({ booking, token, onChange }) => {
  const [notice, setNotice] = useState("");
  const raise = async () => {
    const message = await promptDialog({ title: "Raise a safety alert", message: "What is wrong? (e.g. wrong vehicle number, driver asking for more money, unsafe driving)", confirmLabel: "Send alert", tone: "danger" });
    if (message === null) return;
    try {
      const result = await api.post(`/ambulance/bookings/${booking._id}/safety`, { message: message || "Help needed" }, { token });
      setNotice(result.message);
      onChange();
    } catch (error) {
      setNotice(error.message);
    }
  };
  return (
    <section className="rounded-2xl border border-red-200 bg-white p-5">
      <h2 className="flex items-center gap-2 font-bold text-slate-950"><ShieldAlert size={18} className="text-red-600" /> Something wrong?</h2>
      <p className="mt-1 text-sm text-slate-600">Wrong number plate, extra money demanded or unsafe driving: alert our team. In danger, call 112 first.</p>
      <button type="button" onClick={raise} className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700">Raise safety alert</button>
      {notice && <p role="status" className="mt-3 text-sm text-slate-700">{notice}</p>}
    </section>
  );
};

const AmbulanceTrip = () => {
  const { bookingId } = useParams();
  const { token, user } = useAuth();
  const [notice, setNotice] = useState("");
  const load = useCallback((signal) => api.get(`/ambulance/bookings/${bookingId}`, { token, signal }), [bookingId, token]);
  const { data, error, refresh } = usePolling(load, LIVE_REFRESH_MS, Boolean(token), { events: ["ambulance:update", "notification:new"] });
  useRealtimeRoom("ambulance", token ? bookingId : null);
  const booking = data?.booking;

  if (!token || !user) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <SignInRequired title="Sign in to track your ambulance" message="Your family can also follow it with the link you share." />
      </div>
    );
  }

  const cancel = async () => {
    if (!(await confirmDialog({ title: "Cancel this ambulance request?", message: "The ambulance will be told to stop coming.", confirmLabel: "Cancel request", cancelLabel: "Keep it" }))) return;
    try {
      const result = await api.post(`/ambulance/bookings/${bookingId}/cancel`, { reason: "Cancelled by patient" }, { token });
      setNotice(result.message);
      refresh();
    } catch (requestError) {
      setNotice(requestError.message);
    }
  };
  const rate = async (rating) => {
    try {
      const result = await api.post(`/ambulance/bookings/${bookingId}/rating`, { rating }, { token });
      setNotice(result.message);
      refresh();
    } catch (requestError) {
      setNotice(requestError.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <Link to="/ambulance" className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700"><ArrowLeft size={16} /> Ambulance</Link>
        <EmergencyNumbers compact className="mt-4" />
        {error && !booking && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {!booking && !error && <LoadingSkeleton label="Loading your ambulance…" />}

        {booking && (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
            <div className="space-y-4">
              <AmbulanceTrackingView tracking={booking.tracking} showCallButton />
              {booking.status === "no_ambulance" && (
                <p role="alert" className="rounded-2xl bg-red-600 p-5 text-base font-bold text-white">
                  No verified ambulance accepted in time. Call 108 now. It is free across India.
                </p>
              )}
              {booking.status === "cancelled" && booking.cancelReason && <p className="text-sm text-slate-600">{booking.cancelReason}</p>}
            </div>
            <aside className="space-y-4">
              {booking.pickupCode && (
                <section className="rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50 p-5 text-center">
                  <p className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wide text-blue-800"><KeyRound size={14} /> Pickup code</p>
                  <p className="mt-1 font-mono text-4xl font-black tracking-[0.3em] text-blue-950">{booking.pickupCode}</p>
                  <p className="mt-2 text-xs leading-5 text-blue-900">Tell this code only to the crew of the ambulance shown here, after checking its number plate. The trip cannot start without it.</p>
                </section>
              )}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
                <p className="font-bold text-slate-950">{booking.patientName}</p>
                {booking.tracking.destination?.name && <p className="text-slate-600">To {booking.tracking.destination.name}</p>}
                <p className="mt-2 text-slate-700">
                  Fare <strong>{rupees(booking.fare?.final ?? booking.fare?.estimate)}</strong>
                  {booking.fare?.final === undefined && booking.fare?.distanceKm === null && <> + {rupees(booking.fare.perKm)}/km</>}
                </p>
                <p className="text-xs text-slate-500">Fixed by Health Saathi. Do not pay more.</p>
                {booking.status === "completed" && (
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {booking.paymentStatus === "paid" ? (booking.paymentMethod === "online" ? "Paid online ✓" : "Paid in cash ✓") : "Not paid yet"}
                  </p>
                )}
                {booking.canPayOnline && (
                  <button
                    type="button"
                    onClick={() => payAmbulanceFare({ bookingId: booking._id, token }).then((result) => { setNotice(result.message); refresh(); }).catch((payError) => setNotice(payError.message))}
                    className="mt-3 w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white"
                  >
                    Pay {rupees(booking.fare.final)} online
                  </button>
                )}
                {booking.medicalInfoShared && <p className="mt-2 text-xs text-slate-500">Health details are shared with the crew for this trip.</p>}
              </section>
              <ShareCard booking={booking} token={token} onChange={refresh} />
              {["accepted", "arrived", "on_trip"].includes(booking.status) && <SafetyCard booking={booking} token={token} onChange={refresh} />}
              {["searching", "accepted", "arrived"].includes(booking.status) && (
                <button type="button" onClick={cancel} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel request</button>
              )}
              {booking.status === "completed" && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="font-bold text-slate-950">{booking.rating ? "Thanks for rating" : "Rate this trip"}</p>
                  <div className="mt-2 flex gap-1" role="group" aria-label="Rating">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button key={value} type="button" aria-label={`${value} star${value === 1 ? "" : "s"}`} onClick={() => rate(value)} disabled={Boolean(booking.rating)}>
                        <Star size={26} className={value <= (booking.rating ?? 0) ? "fill-amber-400 text-amber-400" : "text-slate-300"} />
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {notice && <p role="status" className="text-sm text-slate-700">{notice}</p>}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
};

export default AmbulanceTrip;
