import { useCallback, useEffect, useRef, useState } from "react";
import { Ambulance as AmbulanceIcon, FileUp, MapPin, Navigation, Phone, Plus, Power, ShieldAlert, Siren } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import SignInRequired from "../components/account/SignInRequired";
import LazyMapView from "../components/map/LazyMapView";
import PinPicker from "../components/map/PinPicker";
import { MANUAL_LOCATION_ALLOWED } from "../components/delivery/manualLocation";
import {
  AMBULANCE_TYPES,
  DOCUMENT_LABELS,
  EQUIPMENT_LABELS,
  VEHICLE_STATUS_LABELS,
  rupees,
} from "../components/ambulance/ambulanceLabels";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { readFileForUpload } from "../utils/readFileForUpload";
import { api } from "../api/client";
import { alertDialog, confirmDialog, promptDialog } from "../components/ui/dialog.js";

const LOCATION_SEND_MS = 10_000;
const inputClass = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm";
const directionsUrl = (place) => `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}&travelmode=driving`;
const statusTone = { approved: "bg-emerald-100 text-emerald-800", pending: "bg-amber-100 text-amber-900", rejected: "bg-red-100 text-red-800", suspended: "bg-red-100 text-red-800" };

// Sends the online ambulance's position every 10 seconds (device GPS, or a test pin on a laptop).
const useVehicleLocation = (vehicleId, token, pinned) => {
  const [locationError, setLocationError] = useState("");
  const lastSent = useRef(0);

  useEffect(() => {
    if (!vehicleId || !pinned) return undefined;
    const send = () => api.post(`/ambulance-partner/vehicles/${vehicleId}/location`, pinned, { token }).catch((error) => setLocationError(error.message));
    send();
    const timer = setInterval(send, 30_000);
    return () => clearInterval(timer);
  }, [vehicleId, token, pinned]);

  useEffect(() => {
    if (!vehicleId || pinned || !navigator.geolocation) return undefined;
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setLocationError("");
        if (Date.now() - lastSent.current < LOCATION_SEND_MS) return;
        lastSent.current = Date.now();
        api.post(`/ambulance-partner/vehicles/${vehicleId}/location`, { latitude: coords.latitude, longitude: coords.longitude }, { token })
          .catch((error) => setLocationError(error.message));
      },
      (error) => setLocationError(error.code === 1
        ? "Location permission is blocked. Allow location so patients can find and track you."
        : "Could not read your location. Turn on device location."),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [vehicleId, token, pinned]);

  return locationError;
};

// Keeps the phone screen on while the ambulance is online, so location keeps flowing.
const useScreenOn = (enabled) => {
  useEffect(() => {
    if (!enabled || !navigator.wakeLock) return undefined;
    let lock = null;
    let released = false;
    const request = () => navigator.wakeLock.request("screen").then((value) => {
      if (released) value.release();
      else lock = value;
    }).catch(() => {});
    request();
    const onVisible = () => document.visibilityState === "visible" && request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      released = true;
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, [enabled]);
};

const Countdown = ({ until }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.round((new Date(until).getTime() - now) / 1000));
  return <span className="font-mono font-black">{seconds}s</span>;
};

const OfferCard = ({ offer, token, onDone }) => {
  const [busy, setBusy] = useState(false);
  const act = async (action) => {
    setBusy(true);
    try {
      await api.post(`/ambulance-partner/offers/${offer._id}/${action}`, { vehicleId: offer.offeredVehicle }, { token });
    } catch (error) {
      await alertDialog({ title: "Couldn't update the offer", message: error.message });
    }
    setBusy(false);
    onDone();
  };
  return (
    <section role="alert" className={`rounded-3xl p-5 text-white shadow-xl ${offer.isEmergency ? "bg-red-600" : "bg-slate-950"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-lg font-extrabold">
          {offer.isEmergency && <Siren size={22} className="animate-pulse" />}
          {offer.isEmergency ? "Emergency request" : "New request"} · {AMBULANCE_TYPES[offer.ambulanceType]?.short}
        </p>
        <p className="rounded-xl bg-white/15 px-3 py-1 text-sm">Answer in <Countdown until={offer.offerExpiresAt} /></p>
      </div>
      <p className="mt-2 text-sm text-white/85">Pickup: {offer.pickup?.address || `${offer.pickup.latitude.toFixed(4)}, ${offer.pickup.longitude.toFixed(4)}`}</p>
      {offer.destination?.name && <p className="text-sm text-white/85">To: {offer.destination.name}</p>}
      <p className="mt-1 text-sm text-white/85">Fare {rupees(offer.fare?.estimate)}{offer.fare?.distanceKm === null && " + per km"}</p>
      <div className="mt-4 flex gap-3">
        <button type="button" disabled={busy} onClick={() => act("accept")} className="flex-1 rounded-xl bg-white px-4 py-3 text-base font-black text-slate-950 disabled:opacity-60">Accept</button>
        <button type="button" disabled={busy} onClick={() => act("decline")} className="rounded-xl border border-white/40 px-4 py-3 text-sm font-bold text-white disabled:opacity-60">Decline</button>
      </div>
    </section>
  );
};

const ActiveTrip = ({ trip, vehicle, token, onDone }) => {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const act = async (path, body) => {
    try {
      const result = await (path.endsWith("/safety")
        ? api.post(`/ambulance-partner/trips/${trip._id}${path}`, body, { token })
        : api.patch(`/ambulance-partner/trips/${trip._id}${path}`, body, { token }));
      setMessage(result.message);
      onDone();
    } catch (error) {
      setMessage(error.message);
    }
  };
  const target = trip.status === "on_trip" ? trip.destination : trip.pickup;
  const markers = [
    { id: "pickup", kind: "pickup", ...trip.pickup, label: "Pickup" },
    trip.destination?.latitude !== undefined && { id: "hospital", kind: "hospital", ...trip.destination, label: trip.destination.name },
    vehicle?.currentLocation?.latitude !== undefined && { id: "me", kind: "ambulance", ...vehicle.currentLocation, label: "You" },
  ].filter(Boolean);

  return (
    <section className="rounded-3xl border-2 border-red-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-red-700">{trip.isEmergency ? "🚨 Emergency trip" : "Current trip"} · {vehicle?.vehicleNumber}</p>
          <h2 className="mt-1 text-xl font-extrabold text-slate-950">{trip.patientName}</h2>
          <p className="text-sm text-slate-600">{trip.pickup.address}</p>
          {trip.note && <p className="mt-1 text-sm font-medium text-amber-800">Note: {trip.note}</p>}
        </div>
        <a href={`tel:${trip.contactMobile}`} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white"><Phone size={16} /> Call patient</a>
      </div>

      {trip.medicalInfo && (
        <div className="mt-4 rounded-2xl bg-blue-50 p-4 text-sm text-blue-950">
          <p className="font-bold">Health details shared by the patient</p>
          {trip.medicalInfo.bloodGroup && <p>Blood group: {trip.medicalInfo.bloodGroup}</p>}
          <p>Allergies: {trip.medicalInfo.allergies?.join(", ") || "none listed"}</p>
          <p>Conditions: {trip.medicalInfo.chronicConditions?.join(", ") || "none listed"}</p>
          <p>Medicines: {trip.medicalInfo.currentMedications?.join(", ") || "none listed"}</p>
        </div>
      )}

      <LazyMapView className="mt-4 h-64" markers={markers} />
      {target?.latitude !== undefined && (
        <a href={directionsUrl(target)} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white">
          <Navigation size={16} /> Navigate to {trip.status === "on_trip" ? "hospital" : "pickup"}
        </a>
      )}

      <div className="mt-4 space-y-3">
        {trip.status === "accepted" && (
          <button type="button" onClick={() => act("/arrived")} className="w-full rounded-xl bg-slate-950 px-4 py-3 font-bold text-white">I have arrived at pickup</button>
        )}
        {["accepted", "arrived"].includes(trip.status) && (
          <form onSubmit={(event) => { event.preventDefault(); act("/start", { code }); }} className="flex gap-2">
            <label className="flex-1 text-sm font-semibold text-slate-800">
              Pickup code from the patient
              <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="4 digits" className={inputClass} />
            </label>
            <button type="submit" disabled={code.length !== 4} className="self-end rounded-xl bg-emerald-600 px-4 py-2.5 font-bold text-white disabled:opacity-50">Start trip</button>
          </form>
        )}
        {trip.status === "on_trip" && (
          <button type="button" onClick={() => act("/complete")} className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white">Patient reached · Complete trip</button>
        )}
        <div className="flex flex-wrap gap-2">
          {["accepted", "arrived"].includes(trip.status) && (
            <button type="button" onClick={async () => (await confirmDialog({ title: "Release this trip?", message: "It will go to another ambulance. This is recorded.", confirmLabel: "Release trip" })) && act("/cancel")} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">I can't make it</button>
          )}
          <button type="button" onClick={async () => { const text = await promptDialog({ title: "Safety alert", message: "What is the problem?", confirmLabel: "Send alert", tone: "danger" }); if (text !== null) act("/safety", { message: text || "Crew needs help" }); }} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700">
            <ShieldAlert size={15} /> Safety alert
          </button>
        </div>
        {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
      </div>
    </section>
  );
};

const blankVehicle = { vehicleNumber: "", type: "bls", model: "", attendantName: "", equipment: ["oxygen", "stretcher", "first_aid"], driver: { name: "", mobile: "", licenseNumber: "" } };

const VehicleForm = ({ token, onDone, onCancel }) => {
  const [form, setForm] = useState(blankVehicle);
  const [error, setError] = useState("");
  const setDriver = (key, value) => setForm((current) => ({ ...current, driver: { ...current.driver, [key]: value } }));
  const toggle = (item) => setForm((current) => ({
    ...current,
    equipment: current.equipment.includes(item) ? current.equipment.filter((value) => value !== item) : [...current.equipment, item],
  }));
  const submit = async (event) => {
    event.preventDefault();
    try {
      await api.post("/ambulance-partner/vehicles", form, { token });
      onDone("Ambulance added. Now upload its documents.");
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  return (
    <form onSubmit={submit} className="rounded-3xl border border-slate-200 bg-white p-5" aria-label="Add ambulance">
      <h3 className="font-bold text-slate-950">Add an ambulance</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Vehicle number (as on RC)<input required value={form.vehicleNumber} onChange={(event) => setForm({ ...form, vehicleNumber: event.target.value })} placeholder="UP53AB1234" className={inputClass} /></label>
        <label className="text-sm font-medium text-slate-700">Type
          <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className={inputClass}>
            {["bls", "als", "neonatal", "patient_transport"].map((type) => <option key={type} value={type}>{AMBULANCE_TYPES[type].label}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Driver's full name<input required value={form.driver.name} onChange={(event) => setDriver("name", event.target.value)} className={inputClass} /></label>
        <label className="text-sm font-medium text-slate-700">Driver's mobile<input required inputMode="numeric" value={form.driver.mobile} onChange={(event) => setDriver("mobile", event.target.value.replace(/\D/g, "").slice(0, 10))} className={inputClass} /></label>
        <label className="text-sm font-medium text-slate-700">Driver's licence number<input required value={form.driver.licenseNumber} onChange={(event) => setDriver("licenseNumber", event.target.value)} className={inputClass} /></label>
        <label className="text-sm font-medium text-slate-700">Attendant / paramedic (optional)<input value={form.attendantName} onChange={(event) => setForm({ ...form, attendantName: event.target.value })} className={inputClass} /></label>
      </div>
      <fieldset className="mt-3">
        <legend className="text-sm font-medium text-slate-700">Equipment on board</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(EQUIPMENT_LABELS).map(([id, label]) => (
            <label key={id} className={`cursor-pointer rounded-full px-3 py-1 text-sm ${form.equipment.includes(id) ? "bg-red-600 text-white" : "bg-slate-100 text-slate-700"}`}>
              <input type="checkbox" className="sr-only" checked={form.equipment.includes(id)} onChange={() => toggle(id)} />{label}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">Cancel</button>
        <button type="submit" className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white">Add ambulance</button>
      </div>
    </form>
  );
};

const VehicleCard = ({ vehicle, token, requiredDocuments, providerApproved, onChange }) => {
  const [message, setMessage] = useState("");
  const upload = async (kind, file) => {
    if (!file) return;
    try {
      const { fileName, data } = await readFileForUpload(file);
      const result = await api.post(`/ambulance-partner/vehicles/${vehicle._id}/documents`, { kind, fileName, data }, { token });
      setMessage(result.message);
      onChange();
    } catch (error) {
      setMessage(error.message);
    }
  };
  const toggleOnline = async () => {
    try {
      const result = await api.patch(`/ambulance-partner/vehicles/${vehicle._id}/online`, { isOnline: !vehicle.isOnline }, { token });
      setMessage(result.message);
      onChange();
    } catch (error) {
      setMessage(error.message);
    }
  };
  const uploaded = new Map(vehicle.documents.map((doc) => [doc.kind, doc]));
  const canGoOnline = providerApproved && vehicle.status === "approved" && !vehicle.missingDocuments.length;

  return (
    <li className="rounded-3xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xl font-black text-slate-950">{vehicle.vehicleNumber}</p>
          <p className="text-sm text-slate-600">{AMBULANCE_TYPES[vehicle.type]?.label} · Driver {vehicle.driver.name}</p>
          <span className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${statusTone[vehicle.status]}`}>{VEHICLE_STATUS_LABELS[vehicle.status]}</span>
          {vehicle.reviewNote && vehicle.status !== "approved" && <p className="mt-1 text-sm text-red-700">{vehicle.reviewNote}</p>}
        </div>
        <button
          type="button"
          onClick={toggleOnline}
          disabled={!vehicle.isOnline && !canGoOnline}
          aria-pressed={vehicle.isOnline}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-40 ${vehicle.isOnline ? "bg-emerald-600 text-white" : "border border-slate-300 text-slate-700"}`}
        >
          <Power size={16} /> {vehicle.isOnline ? "Online" : "Go online"}
        </button>
      </div>
      <div className="mt-4">
        <p className="text-sm font-semibold text-slate-800">Documents</p>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {[...requiredDocuments, "permit"].map((kind) => (
            <li key={kind} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
              <span className={uploaded.has(kind) ? "text-slate-800" : "text-red-700"}>
                {uploaded.has(kind) ? "✓" : "•"} {DOCUMENT_LABELS[kind]}{kind === "permit" && " (optional)"}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-700">
                <FileUp size={14} /> {uploaded.has(kind) ? "Replace" : "Upload"}
                <input type="file" accept="image/*,application/pdf" className="sr-only" aria-label={`Upload ${DOCUMENT_LABELS[kind]}`} onChange={(event) => upload(kind, event.target.files?.[0])} />
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-500">Replacing a document or changing the driver sends the ambulance back for a fresh check.</p>
      </div>
      {message && <p role="status" className="mt-3 text-sm text-slate-700">{message}</p>}
    </li>
  );
};

const AmbulancePartner = () => {
  const { token, user } = useAuth();
  const isProvider = user?.role === "ambulance_provider";
  const load = useCallback((signal) => api.get("/ambulance-partner/status", { token, signal }), [token]);
  const { data, error, refresh } = usePolling(load, 5_000, Boolean(token && isProvider), { events: ["ambulance:offer", "ambulance:update", "notification:new"] });
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [testPin, setTestPin] = useState(null);
  const [pickingPin, setPickingPin] = useState(false);

  const onlineVehicle = data?.vehicles.find((vehicle) => vehicle.isOnline);
  const locationError = useVehicleLocation(onlineVehicle?._id, token, testPin);
  useScreenOn(Boolean(onlineVehicle));
  const recordCash = async (trip) => {
    if (!(await confirmDialog({ title: "Cash received?", message: `Did ${trip.patientName} pay ${rupees(trip.fare?.final)} in cash?`, confirmLabel: "Yes, received", tone: "default" }))) return;
    try {
      const result = await api.patch(`/ambulance-partner/trips/${trip._id}/cash`, undefined, { token });
      setNotice(result.message);
      refresh();
    } catch (error) {
      setNotice(error.message);
    }
  };

  if (!token || !isProvider) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <SignInRequired title="Ambulance partner dashboard" message="Sign in with your ambulance provider account to receive requests." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader tone="pink" icon={AmbulanceIcon} eyebrow="Ambulance partner" title={data?.profile?.providerName ?? "Your ambulances"} subtitle="Go online with a verified ambulance, accept the nearest requests and keep this page open during trips." />
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {data && !data.profile?.isApproved && (
          <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Your provider account is waiting for verification. Add your ambulances and upload their documents meanwhile,
            and upload your agency / registration certificate from your <a href="/profile" className="font-semibold underline">Profile</a> page.
          </p>
        )}

        {data && (
          <div className="mt-6 space-y-6">
            {data.offers.map((offer) => <OfferCard key={offer._id} offer={offer} token={token} onDone={refresh} />)}
            {data.activeTrips.map((trip) => (
              <ActiveTrip key={trip._id} trip={trip} vehicle={data.vehicles.find((vehicle) => vehicle._id === trip.vehicle)} token={token} onDone={refresh} />
            ))}

            {onlineVehicle && (
              <section className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
                <p className="flex items-center gap-2 font-bold text-slate-900"><MapPin size={16} className="text-red-600" /> Sharing location for {onlineVehicle.vehicleNumber}</p>
                <p className="mt-1 text-slate-600">
                  {onlineVehicle.currentLocation?.updatedAt
                    ? `Last sent ${new Date(onlineVehicle.currentLocation.updatedAt).toLocaleTimeString("en-IN")}`
                    : "Waiting for your first location…"}
                  {testPin && " · test pin"}
                </p>
                {locationError && <p role="alert" className="mt-1 text-red-700">{locationError}</p>}
                <p className="mt-1 text-xs text-slate-500">Keep this page open while online. The screen stays on so your location keeps updating.</p>
                {MANUAL_LOCATION_ALLOWED && (
                  pickingPin ? (
                    <div className="mt-3">
                      <PinPicker value={testPin} onChange={setTestPin} kind="ambulance" className="h-60" />
                      <button type="button" onClick={() => setPickingPin(false)} className="mt-2 rounded-xl border border-slate-300 px-3 py-1.5 font-semibold">Done</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setPickingPin(true)} className="mt-2 rounded-xl border border-slate-300 px-3 py-1.5 font-semibold text-slate-700">Set location on map (testing)</button>
                  )
                )}
              </section>
            )}

            <section>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-950">Your ambulances</h2>
                {!adding && (
                  <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white"><Plus size={16} /> Add ambulance</button>
                )}
              </div>
              {notice && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
              {adding && (
                <div className="mt-3">
                  <VehicleForm token={token} onCancel={() => setAdding(false)} onDone={(message) => { setAdding(false); setNotice(message); refresh(); }} />
                </div>
              )}
              {data.vehicles.length === 0 && !adding ? (
                <p className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">Add your first ambulance to get started.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {data.vehicles.map((vehicle) => (
                    <VehicleCard key={vehicle._id} vehicle={vehicle} token={token} requiredDocuments={data.requiredDocuments} providerApproved={Boolean(data.profile?.isApproved)} onChange={refresh} />
                  ))}
                </ul>
              )}
            </section>

            {data.recentTrips.length > 0 && (
              <section className="rounded-3xl border border-slate-200 bg-white p-5">
                <h2 className="font-bold text-slate-950">Recent trips</h2>
                <ul className="mt-3 divide-y divide-slate-100 text-sm">
                  {data.recentTrips.map((trip) => (
                    <li key={trip._id} className="flex justify-between gap-3 py-2">
                      <span>{trip.patientName} · {trip.destination?.name || "SOS"}</span>
                      <span className="flex items-center gap-2 text-slate-600">
                        {trip.status === "completed" ? rupees(trip.fare?.final) : "Cancelled"}
                        {trip.status === "completed" && (trip.paymentStatus === "paid"
                          ? <span className="text-xs font-semibold text-emerald-700">{trip.paymentMethod === "online" ? "Paid online" : "Cash received"}</span>
                          : <button type="button" onClick={() => recordCash(trip)} className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700">Cash received</button>)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default AmbulancePartner;
