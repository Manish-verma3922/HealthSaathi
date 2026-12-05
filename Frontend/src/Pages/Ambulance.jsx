import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Ambulance as AmbulanceIcon, ArrowRight, Crosshair, MapPin, ShieldCheck, Siren } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import PinPicker from "../components/map/PinPicker";
import EmergencyNumbers from "../components/ambulance/EmergencyNumbers";
import { AMBULANCE_TYPES, STATUS_LABELS, isLiveStatus, rupees } from "../components/ambulance/ambulanceLabels";
import { useAuth } from "../context/useAuth";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";
import { confirmDialog } from "../components/ui/dialog.js";

const BOOKABLE_TYPES = ["bls", "als", "neonatal", "patient_transport"];
const inputClass = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100";
const asPoint = (place) => (Number.isFinite(place?.latitude) && Number.isFinite(place?.longitude) ? { latitude: place.latitude, longitude: place.longitude } : null);

const SosButton = ({ token, onBooked }) => {
  const { detectLocation } = useLocation();
  const [state, setState] = useState({ busy: false, error: "" });

  const send = async () => {
    if (!(await confirmDialog({ title: "Send an ambulance?", message: "The nearest ambulance will be sent to where you are now.", confirmLabel: "Yes, send ambulance", tone: "danger" }))) return;
    setState({ busy: true, error: "" });
    try {
      const here = await detectLocation();
      const result = await api.post("/ambulance/bookings", {
        isEmergency: true,
        pickup: { latitude: here.latitude, longitude: here.longitude, address: here.address },
        shareMedicalInfo: true,
      }, { token });
      onBooked(result.booking._id);
    } catch (error) {
      if (error.data?.bookingId) return onBooked(error.data.bookingId);
      setState({ busy: false, error: `${error.message} Call 108 now.` });
    }
    return undefined;
  };

  return (
    <div>
      <button
        type="button"
        onClick={send}
        disabled={state.busy}
        className="flex w-full items-center justify-center gap-3 rounded-3xl bg-gradient-to-br from-red-600 to-rose-700 px-6 py-6 text-xl font-black text-white shadow-xl shadow-red-600/30 transition hover:scale-[1.01] disabled:opacity-70"
      >
        <Siren size={28} className={state.busy ? "animate-pulse" : ""} />
        {state.busy ? "Sending SOS…" : "SOS · Send nearest ambulance"}
      </button>
      <p className="mt-2 text-center text-xs text-slate-500">
        Uses your current location and shares your saved allergies and conditions with the crew.
      </p>
      {state.error && <p role="alert" className="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
    </div>
  );
};

const BookingForm = ({ token, user, onBooked }) => {
  const { location } = useLocation();
  const [info, setInfo] = useState(null);
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({
    memberId: "",
    ambulanceType: "bls",
    pickupAddress: location?.address ?? "",
    hospitalName: "",
    contactMobile: String(user.mobile ?? "").replace(/^\+91/, ""),
    note: "",
    shareMedicalInfo: true,
  });
  // Until the patient moves the pin, follow GPS (it often arrives after the page opens).
  const [pickedPickup, setPickup] = useState(null);
  const gpsPoint = useMemo(() => asPoint(location), [location]);
  const pickup = pickedPickup ?? gpsPoint;
  const [hospital, setHospital] = useState(null);
  const [fare, setFare] = useState(null);
  const [hospitals, setHospitals] = useState(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    const controller = new AbortController();
    api.get("/ambulance/info", { signal: controller.signal }).then(setInfo).catch(() => {});
    api.get("/family", { token, signal: controller.signal }).then((data) => setMembers(data.members ?? [])).catch(() => {});
    return () => controller.abort();
  }, [token]);

  // Hospitals near the pickup point, to pick as the destination in one tap.
  useEffect(() => {
    if (!pickup) return undefined;
    const controller = new AbortController();
    api.get(`/ambulance/hospitals?latitude=${pickup.latitude}&longitude=${pickup.longitude}`, { signal: controller.signal })
      .then((data) => setHospitals(data.hospitals ?? []))
      .catch(() => setHospitals([]));
    return () => controller.abort();
  }, [pickup]);

  const chooseHospital = (place) => {
    setHospital({ latitude: place.latitude, longitude: place.longitude });
    set("hospitalName", place.name);
  };

  useEffect(() => {
    if (!pickup || !hospital) return undefined;
    const controller = new AbortController();
    api.post("/ambulance/estimate", { ambulanceType: form.ambulanceType, pickup, destination: hospital }, { token, signal: controller.signal })
      .then((data) => setFare(data.fare))
      .catch(() => setFare(null));
    return () => controller.abort();
  }, [pickup, hospital, form.ambulanceType, token]);

  const submit = async (event) => {
    event.preventDefault();
    if (!pickup) return setError("Set the pickup point on the map.");
    if (!hospital) return setError("Set the hospital on the map.");
    setError("");
    setIsSaving(true);
    try {
      const result = await api.post("/ambulance/bookings", {
        ambulanceType: form.ambulanceType,
        memberId: form.memberId || undefined,
        pickup: { ...pickup, address: form.pickupAddress },
        destination: { ...hospital, name: form.hospitalName },
        contactMobile: form.contactMobile,
        note: form.note,
        shareMedicalInfo: form.shareMedicalInfo,
      }, { token });
      onBooked(result.booking._id);
    } catch (requestError) {
      if (requestError.data?.bookingId) return onBooked(requestError.data.bookingId);
      setError(requestError.message);
      setIsSaving(false);
    }
    return undefined;
  };

  return (
    <form onSubmit={submit} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-label="Book an ambulance">
      <h2 className="text-xl font-bold text-slate-950">Book an ambulance</h2>

      <fieldset>
        <legend className="text-sm font-semibold text-slate-800">Ambulance type</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {BOOKABLE_TYPES.map((type) => (
            <label key={type} className={`cursor-pointer rounded-2xl border p-4 ${form.ambulanceType === type ? "border-red-400 bg-red-50 ring-2 ring-red-100" : "border-slate-200 hover:border-red-200"}`}>
              <input type="radio" name="ambulanceType" value={type} checked={form.ambulanceType === type} onChange={() => set("ambulanceType", type)} className="sr-only" />
              <span className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-950">{AMBULANCE_TYPES[type].label}</span>
                {info?.fares?.[type] && <span className="shrink-0 text-xs font-semibold text-slate-600">from {rupees(info.fares[type].baseFare)}</span>}
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-600">{AMBULANCE_TYPES[type].description}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {members.length > 0 && (
        <label className="block text-sm font-semibold text-slate-800">
          Patient
          <select value={form.memberId} onChange={(event) => set("memberId", event.target.value)} className={inputClass}>
            <option value="">Myself ({user.fullName})</option>
            {members.map((member) => <option key={member._id} value={member._id}>{member.fullName} ({member.relation})</option>)}
          </select>
        </label>
      )}

      <div>
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-800"><MapPin size={16} className="text-blue-600" /> Pickup point</p>
        <div className="mt-2">
          <PinPicker value={pickup} onChange={setPickup} kind="pickup" initialQuery={location?.address ?? ""} className="h-60" />
        </div>
        <label className="mt-2 block text-sm text-slate-700">
          Pickup address and landmark
          <input value={form.pickupAddress} onChange={(event) => set("pickupAddress", event.target.value)} placeholder="House no., street, landmark" className={inputClass} />
        </label>
      </div>

      <div>
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-800"><MapPin size={16} className="text-emerald-600" /> Hospital / destination</p>
        {hospitals?.length > 0 && (
          <div className="mt-2">
            <p className="text-xs text-slate-500">Hospitals near the pickup point (emergency departments first)</p>
            <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto rounded-2xl border border-slate-200 p-2" aria-label="Nearby hospitals">
              {hospitals.map((place) => (
                <li key={place.id} className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm ${form.hospitalName === place.name ? "bg-emerald-50 ring-1 ring-emerald-300" : "hover:bg-slate-50"}`}>
                  <button type="button" onClick={() => chooseHospital(place)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate font-semibold text-slate-900">{place.name}</span>
                    <span className="text-xs text-slate-500">{place.distance} km{place.emergency && " · Emergency"}{place.address && ` · ${place.address}`}</span>
                  </button>
                  {place.phone && <a href={`tel:${place.phone}`} className="shrink-0 text-xs font-semibold text-blue-700">Call</a>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-2">
          <PinPicker value={hospital} onChange={setHospital} kind="hospital" className="h-60" />
        </div>
        <label className="mt-2 block text-sm text-slate-700">
          Hospital name
          <input required value={form.hospitalName} onChange={(event) => set("hospitalName", event.target.value)} placeholder="e.g. District Hospital" className={inputClass} />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-800">
          Mobile number for the crew
          <input required inputMode="numeric" pattern="[6-9][0-9]{9}" value={form.contactMobile} onChange={(event) => set("contactMobile", event.target.value.replace(/\D/g, "").slice(0, 10))} className={inputClass} />
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          Note for the crew (optional)
          <input value={form.note} onChange={(event) => set("note", event.target.value)} placeholder="e.g. 2nd floor, patient cannot walk" className={inputClass} />
        </label>
      </div>

      <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
        <input type="checkbox" checked={form.shareMedicalInfo} onChange={(event) => set("shareMedicalInfo", event.target.checked)} className="mt-1" />
        <span>
          Share the patient's blood group, allergies, conditions and medicines (from Health Records) with this ambulance crew.
          They see it only during this trip.
        </span>
      </label>

      {fare && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <div>
            <p className="text-sm font-semibold text-emerald-900">Fixed fare · {fare.distanceKm} km</p>
            <p className="text-xs text-emerald-800">{rupees(fare.baseFare)} base + {rupees(fare.perKm)}/km. The crew cannot charge more than this.</p>
          </div>
          <p className="text-3xl font-black text-emerald-900">{rupees(fare.estimate)}</p>
        </div>
      )}

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={isSaving} className="w-full rounded-2xl bg-slate-950 px-6 py-4 text-base font-bold text-white hover:bg-slate-800 disabled:opacity-60">
        {isSaving ? "Booking…" : "Book ambulance"}
      </button>
    </form>
  );
};

const SafetyPromises = () => (
  <section className="rounded-3xl border border-slate-200 bg-white p-5">
    <h2 className="flex items-center gap-2 font-bold text-slate-950"><ShieldCheck size={18} className="text-emerald-600" /> How we keep you safe</h2>
    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
      <li>Every private ambulance's RC, insurance and fitness, and the driver's licence, police verification and photo are checked by our team.</li>
      <li>You see the number plate and driver's name before they arrive. The trip starts only when you give them your 4-digit pickup code.</li>
      <li>Family can follow the ambulance live with a link, and anyone can raise a safety alert.</li>
      <li>The fare is fixed before you book. Never pay more than the amount shown.</li>
    </ul>
  </section>
);

const Ambulance = () => {
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const [bookings, setBookings] = useState(null);
  const isPatient = user?.role === "patient";

  useEffect(() => {
    if (!token || !isPatient) return undefined;
    const controller = new AbortController();
    api.get("/ambulance/bookings", { token, signal: controller.signal }).then((data) => setBookings(data.bookings)).catch(() => setBookings([]));
    return () => controller.abort();
  }, [token, isPatient]);

  const live = bookings?.find((booking) => isLiveStatus(booking.status));
  const openBooking = (id) => navigate(`/ambulance/${id}`);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          tone="pink"
          icon={AmbulanceIcon}
          eyebrow="Ambulance"
          title="Ambulance, tracked live"
          subtitle="Verified private ambulances near you, a fixed fare and a live link your family can follow."
        />
        <EmergencyNumbers className="mt-6" />

        {!token && (
          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 text-center">
            <p className="font-semibold text-slate-900">Sign in as a patient to book an ambulance in the app.</p>
            <div className="mt-4 flex justify-center gap-3">
              <Link to="/login" className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white">Sign in</Link>
              <Link to="/register" className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700">Create account</Link>
            </div>
          </section>
        )}
        {token && !isPatient && (
          <p className="mt-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">Ambulance booking is for patient accounts.</p>
        )}

        {token && isPatient && (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
            <div className="space-y-6">
              {live ? (
                <Link to={`/ambulance/${live._id}`} className="flex items-center justify-between gap-3 rounded-3xl bg-slate-950 p-5 text-white">
                  <span>
                    <span className="block text-xs font-bold uppercase tracking-wide text-white/60">Request in progress</span>
                    <span className="mt-1 block text-lg font-bold">{STATUS_LABELS[live.status]}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold">Track <ArrowRight size={18} /></span>
                </Link>
              ) : (
                <>
                  <SosButton token={token} onBooked={openBooking} />
                  <BookingForm token={token} user={user} onBooked={openBooking} />
                </>
              )}
            </div>
            <aside className="space-y-6">
              <SafetyPromises />
              {bookings?.length > 0 && (
                <section className="rounded-3xl border border-slate-200 bg-white p-5">
                  <h2 className="font-bold text-slate-950">Your trips</h2>
                  <ul className="mt-3 space-y-2">
                    {bookings.slice(0, 8).map((booking) => (
                      <li key={booking._id}>
                        <Link to={`/ambulance/${booking._id}`} className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-50">
                          <span className="font-semibold text-slate-900">{booking.destination?.name || (booking.isEmergency ? "SOS" : "Ambulance")}</span>
                          <span className="block text-xs text-slate-500">
                            {STATUS_LABELS[booking.status]} · {new Date(booking.createdAt).toLocaleDateString("en-IN")}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <p className="flex items-start gap-2 text-xs leading-5 text-slate-500">
                <Crosshair size={14} className="mt-0.5 shrink-0" /> Allow location access so the nearest ambulance can find you quickly.
              </p>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
};

export default Ambulance;
