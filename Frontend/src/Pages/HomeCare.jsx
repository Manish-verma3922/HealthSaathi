import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Baby, HeartHandshake, MapPin, Phone, Stethoscope, Users } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import PersonSelect from "../components/family/PersonSelect";
import { useFamily } from "../components/family/useFamily";
import { useAuth } from "../context/useAuth";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";
import StarRating from "../components/reviews/StarRating";
import ReviewForm from "../components/reviews/ReviewForm";
import ReceiptButton from "../components/receipts/ReceiptButton";
import { homeCareHasReceipt } from "../utils/receipts";

const CATEGORY = {
  nursing: ["Nursing", Stethoscope],
  physiotherapy: ["Physiotherapy", HeartHandshake],
  elder_care: ["Elder care", Users],
  mother_baby: ["Mother & baby", Baby],
  other: ["Other", HeartHandshake],
};
const STATUS = {
  requested: ["Request received", "bg-amber-100 text-amber-900"],
  confirmed: ["Confirmed", "bg-indigo-100 text-indigo-800"],
  assigned: ["Caregiver assigned", "bg-emerald-100 text-emerald-800"],
  completed: ["Completed", "bg-slate-100 text-slate-700"],
  cancelled: ["Cancelled", "bg-red-100 text-red-800"],
};
const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm";
const tomorrowAt10 = () => {
  const date = new Date(Date.now() + 86_400_000);
  date.setHours(10, 0, 0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

// Nurse, injection, dressing, physiotherapy and elder care at home, booked with our care team.
const HomeCare = () => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const { members } = useFamily(token, isPatient);
  const { location, openLocationPicker } = useLocation();
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [chosen, setChosen] = useState(null);
  const [form, setForm] = useState({ sessions: 1, scheduledAt: tomorrowAt10(), address: null, notes: "", memberId: "" });
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/home-care/services").then((result) => setServices(result.services ?? [])).catch(() => {});
  }, []);
  const loadBookings = useCallback(() => api.get("/home-care/bookings", { token }).then((result) => setBookings(result.bookings ?? [])).catch(() => {}), [token]);
  useEffect(() => {
    if (isPatient) loadBookings();
  }, [isPatient, loadBookings]);
  // The visit address starts as the chosen location's address until the person edits it.
  const address = form.address ?? location?.address ?? "";

  const book = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice({ error: "", message: "" });
    try {
      const result = await api.post("/home-care/bookings", {
        serviceId: chosen._id,
        sessions: Number(form.sessions),
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        address,
        notes: form.notes,
        latitude: location.latitude,
        longitude: location.longitude,
        ...(form.memberId && { memberId: form.memberId }),
      }, { token });
      setNotice({ error: "", message: result.message });
      setChosen(null);
      await loadBookings();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (booking) => {
    try {
      await api.patch(`/home-care/bookings/${booking._id}/cancel`, undefined, { token });
      await loadBookings();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader icon={HeartHandshake} tone="pink" eyebrow="Care at home" title="Home nursing & physiotherapy" subtitle="Trained nurses, physiotherapists and attendants at your home. Pay after the visit." />
        {notice.message && <p role="status" className="mt-6 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice.message}</p>}
        {notice.error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice.error}</p>}

        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => {
            const [label, Icon] = CATEGORY[service.category] ?? CATEGORY.other;
            return (
              <li key={service._id} className={`flex flex-col rounded-3xl border bg-white p-5 shadow-sm ${chosen?._id === service._id ? "border-pink-400 ring-2 ring-pink-200" : "border-slate-200"}`}>
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-pink-50 px-2.5 py-1 text-xs font-semibold text-pink-700"><Icon size={13} /> {label}</span>
                <h2 className="mt-3 font-bold text-slate-950">{service.name}</h2>
                {service.reviews > 0 && <StarRating value={service.rating} count={service.reviews} className="mt-1" />}
                <p className="mt-1 flex-1 text-sm text-slate-600">{service.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-lg font-extrabold text-slate-950">₹{service.price}<span className="text-xs font-normal text-slate-500"> / visit</span></p>
                  <button type="button" onClick={() => setChosen(service)} className="rounded-xl bg-pink-600 px-4 py-2 text-sm font-bold text-white hover:bg-pink-700">Book</button>
                </div>
              </li>
            );
          })}
          {services.length === 0 && <li className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500 sm:col-span-2 lg:col-span-3">Home care services will appear here soon.</li>}
        </ul>

        {chosen && (
          !isPatient ? (
            <p className="mt-6 rounded-2xl bg-amber-50 p-5 text-sm text-amber-900"><Link to="/login" className="font-bold underline">Sign in</Link> with a patient account to book {chosen.name}.</p>
          ) : (
            <form onSubmit={book} className="mt-6 rounded-3xl border border-pink-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-950">Book: {chosen.name}</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <label className="text-sm font-semibold text-slate-700">First visit<input required type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} className={inputClass} /></label>
                <label className="text-sm font-semibold text-slate-700">Number of visits<input type="number" min="1" max="30" value={form.sessions} onChange={(e) => setForm({ ...form, sessions: e.target.value })} className={inputClass} /></label>
                <PersonSelect id="homecare-person" label="For" members={members} value={form.memberId} onChange={(value) => setForm({ ...form, memberId: value })} />
                <label className="text-sm font-semibold text-slate-700 sm:col-span-3">Address
                  {location ? (
                    <input required minLength={8} value={address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} />
                  ) : (
                    <button type="button" onClick={openLocationPicker} className="mt-1 flex w-full items-center gap-2 rounded-xl border border-slate-300 px-3 py-2.5 text-left text-sm text-slate-600"><MapPin size={16} /> Set your location first</button>
                  )}
                </label>
                <label className="text-sm font-semibold text-slate-700 sm:col-span-3">What does the patient need? <span className="font-normal text-slate-500">(optional)</span>
                  <textarea rows={2} maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g. knee replacement 2 weeks ago, needs walking exercises" className={inputClass} />
                </label>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-700">Total: <strong>₹{chosen.price * (Number(form.sessions) || 1)}</strong> · pay the caregiver after each visit</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setChosen(null)} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700">Cancel</button>
                  <button type="submit" disabled={busy || !location} className="rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy ? "Booking…" : "Request booking"}</button>
                </div>
              </div>
            </form>
          )
        )}

        {isPatient && bookings.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-bold text-slate-950">My home care bookings</h2>
            <ul className="mt-3 space-y-3">
              {bookings.map((booking) => {
                const [label, className] = STATUS[booking.status];
                return (
                  <li key={booking._id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div>
                      <p className="font-bold text-slate-950">{booking.serviceName} × {booking.sessions}</p>
                      <p className="text-sm text-slate-600">{new Date(booking.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · ₹{booking.total}{booking.patientName ? ` · for ${booking.patientName}` : ""}</p>
                      {booking.caregiver?.name && <p className="mt-1 flex items-center gap-1.5 text-sm text-emerald-800"><Phone size={14} /> {booking.caregiver.name} · <a href={`tel:${booking.caregiver.phone}`} className="font-semibold underline">{booking.caregiver.phone}</a></p>}
                      {booking.status === "completed" && <ReviewForm targetType="home_care" target={booking.service} token={token} compact title={`How was your ${booking.serviceName}?`} />}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${className}`}>{label}</span>
                      {["requested", "confirmed", "assigned"].includes(booking.status) && <button type="button" onClick={() => cancel(booking)} className="text-sm font-semibold text-red-700">Cancel</button>}
                      {homeCareHasReceipt(booking) && <ReceiptButton path={`/home-care/bookings/${booking._id}/receipt`} token={token} onError={(error) => setNotice({ error, message: "" })} />}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
};

export default HomeCare;
