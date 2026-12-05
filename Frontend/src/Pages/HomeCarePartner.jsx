import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, CheckCircle2, HeartHandshake, MapPin, Phone, ShieldAlert } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import SignInRequired from "../components/account/SignInRequired";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { api } from "../api/client";

const TABS = [
  ["assigned", "Upcoming"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
];
const when = (value) => new Date(value).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const mapLink = (booking) => booking.location?.latitude
  ? `https://www.google.com/maps/dir/?api=1&destination=${booking.location.latitude},${booking.location.longitude}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.address)}`;

// A nurse / physiotherapist / caregiver sees the home visits our team assigned to them and marks them done.
const HomeCarePartner = () => {
  const { token, user } = useAuth();
  const isPartner = Boolean(token && user?.role === "home_care_provider");
  const [tab, setTab] = useState("assigned");
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [busy, setBusy] = useState("");

  const load = useCallback(async (signal) => {
    const [me, list] = await Promise.all([
      api.get("/home-care/partner/me", { token, signal }),
      api.get(`/home-care/partner/bookings?status=${tab}`, { token, signal }),
    ]);
    return { ...me, tab, bookings: list.bookings ?? [] };
  }, [tab, token]);
  const { data, error, refresh } = usePolling(load, 60_000, isPartner);
  const profile = data?.profile;

  const run = async (key, action) => {
    setBusy(key);
    setNotice({ error: "", message: "" });
    try {
      const result = await action();
      setNotice({ error: "", message: result.message });
      await refresh();
    } catch (failure) {
      setNotice({ error: failure.message, message: "" });
    } finally {
      setBusy("");
    }
  };

  const toggleAvailability = () => run("availability", () => api.patch("/home-care/partner/availability", { isAvailable: !profile.isAvailable }, { token }));
  const complete = (booking) => run(booking._id, () => api.patch(`/home-care/partner/bookings/${booking._id}/complete`, undefined, { token }));

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        {!isPartner ? (
          <SignInRequired title="Sign in as a home care partner" message="Nurses, physiotherapists, caregivers and home care agencies see their home visits here." />
        ) : (
          <>
            <PageHeader
              icon={HeartHandshake}
              tone="pink"
              eyebrow="Home care partner"
              title="Your home visits"
              subtitle="Visits our care team assigned to you. Call the patient before you leave and mark each visit done after it."
              actions={profile?.isApproved && (
                <button
                  type="button"
                  onClick={toggleAvailability}
                  disabled={busy === "availability"}
                  className={`rounded-xl px-4 py-2.5 text-sm font-bold shadow-lg disabled:opacity-60 ${profile.isAvailable ? "bg-emerald-500 text-white" : "bg-white text-slate-900"}`}
                >
                  {profile.isAvailable ? "Available for new visits" : "Not taking new visits"}
                </button>
              )}
            />

            {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {notice.message && <p role="status" className="mt-6 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice.message}</p>}
            {notice.error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice.error}</p>}

            {!data && !error && <div className="mt-6"><LoadingSkeleton label="Loading your visits…" /></div>}

            {profile && !profile.isApproved && (
              <section className="mt-6 flex gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                <ShieldAlert className="shrink-0" size={22} />
                <div>
                  <p className="font-bold">Your account is waiting for verification</p>
                  <p className="mt-1">Our team checks your certificate, usually in 1–2 working days. Make sure it is uploaded on your <Link to="/profile" className="font-semibold underline">profile page</Link>. We will email you once you are approved.</p>
                </div>
              </section>
            )}

            {profile && (
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm text-slate-500">Upcoming visits</p>
                  <p className="mt-1 text-2xl font-black text-slate-950">{data.counts?.upcoming ?? 0}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm text-slate-500">Completed visits</p>
                  <p className="mt-1 text-2xl font-black text-slate-950">{data.counts?.completed ?? 0}</p>
                </div>
                <Link to="/earnings" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-pink-300">
                  <p className="text-sm text-slate-500">Earnings</p>
                  <p className="mt-1 text-sm font-bold text-pink-700">See earnings & payouts →</p>
                </Link>
              </div>
            )}

            {profile && (
              <>
                <div className="mt-8 flex flex-wrap gap-2" role="tablist">
                  {TABS.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="tab"
                      aria-selected={tab === value}
                      onClick={() => setTab(value)}
                      className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === value ? "bg-pink-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <ul className="mt-4 space-y-4">
                  {data.tab === tab && data.bookings.map((booking) => (
                    <li key={booking._id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-slate-500">#{booking._id.slice(-6).toUpperCase()}</p>
                          <h2 className="mt-1 text-lg font-bold text-slate-950">{booking.serviceName} × {booking.sessions}</h2>
                          <p className="text-sm text-slate-600">For {booking.patientName || "the patient"} · ₹{booking.total} (paid to you after the visit)</p>
                        </div>
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-pink-50 px-3 py-1 text-sm font-semibold text-pink-800">
                          <CalendarClock size={15} /> {when(booking.scheduledAt)}
                        </p>
                      </div>
                      <p className="mt-3 flex gap-2 text-sm text-slate-700"><MapPin size={16} className="mt-0.5 shrink-0 text-slate-400" /> {booking.address}</p>
                      {booking.notes && <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">Patient's note: {booking.notes}</p>}
                      {booking.status === "assigned" && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {booking.patientMobile && (
                            <a href={`tel:${booking.patientMobile}`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800">
                              <Phone size={15} /> Call patient
                            </a>
                          )}
                          <a href={mapLink(booking)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800">
                            <MapPin size={15} /> Directions
                          </a>
                          <button
                            type="button"
                            onClick={() => complete(booking)}
                            disabled={busy === booking._id}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                          >
                            <CheckCircle2 size={15} /> Mark visit done
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                  {data.tab === tab && data.bookings.length === 0 && (
                    <li className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
                      {tab === "assigned" ? "No upcoming visits. Our team will assign visits near you and notify you." : "Nothing here yet."}
                    </li>
                  )}
                </ul>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default HomeCarePartner;
