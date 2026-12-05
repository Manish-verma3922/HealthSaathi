import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Droplet, HeartHandshake, MapPin, Phone, Users } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import WhatsAppShareLink from "../components/share/WhatsAppShareLink";
import { useAuth } from "../context/useAuth";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";
import { usePolling } from "../hooks/usePolling";
import { siteLink } from "../utils/whatsapp";

const GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const input = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm";
const when = (value) => new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const inSixHours = () => {
  const date = new Date(Date.now() + 6 * 3600_000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const STATUS = { open: "bg-amber-100 text-amber-900", fulfilled: "bg-emerald-100 text-emerald-800", cancelled: "bg-slate-100 text-slate-600", expired: "bg-slate-100 text-slate-600" };

const Notice = ({ notice }) => (
  <>
    {notice.message && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice.message}</p>}
    {notice.error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice.error}</p>}
  </>
);

// Become a donor (or update availability / last donation).
const DonorCard = ({ token, donor, onSaved }) => {
  const { location, openLocationPicker } = useLocation();
  const [form, setForm] = useState(() => ({ bloodGroup: donor?.bloodGroup ?? "", city: donor?.city ?? "", lastDonatedOn: donor?.lastDonatedOn ?? "", isAvailable: donor?.isAvailable ?? true }));
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!donor);
  const place = donor && !location ? donor : location;

  const save = async (event) => {
    event.preventDefault();
    if (!place) {
      openLocationPicker();
      return;
    }
    setBusy(true);
    setNotice({ error: "", message: "" });
    try {
      const result = await api.put("/blood/donor", { ...form, latitude: place.latitude, longitude: place.longitude }, { token });
      setNotice({ error: "", message: result.message });
      setEditing(false);
      onSaved(result.donor);
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setBusy(false);
    }
  };
  const leave = async () => {
    try {
      const result = await api.delete("/blood/donor", { token });
      onSaved(null);
      setEditing(true);
      setNotice({ error: "", message: result.message });
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    }
  };

  return (
    <section className="rounded-3xl border border-red-100 bg-white p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><HeartHandshake size={20} className="text-red-600" /> {donor ? "You are a blood donor" : "Become a blood donor"}</h2>
      {donor && !editing ? (
        <div className="mt-3 text-sm text-slate-700">
          <p><strong className="text-2xl text-red-600">{donor.bloodGroup}</strong> · {donor.city} · {donor.donations} donation{donor.donations === 1 ? "" : "s"} through Health Saathi</p>
          <p className="mt-1">{donor.isAvailable ? (donor.canDonateNow ? "Available: you will be told about requests near you." : "Resting: you donated less than 90 days ago.") : "Not available right now."}</p>
          <div className="mt-3 flex gap-3">
            <button type="button" onClick={() => setEditing(true)} className="rounded-xl border border-slate-300 px-4 py-2 font-semibold">Edit</button>
            <button type="button" onClick={leave} className="px-2 font-semibold text-red-700">Stop being a donor</button>
          </div>
        </div>
      ) : (
        <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Blood group
            <select required value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} className={input}>
              <option value="">Choose</option>
              {GROUPS.map((group) => <option key={group}>{group}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">City
            <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={input} placeholder="e.g. Gorakhpur" />
          </label>
          <label className="text-sm font-medium text-slate-700">Last donated (if ever)
            <input type="date" max={new Date().toISOString().slice(0, 10)} value={form.lastDonatedOn} onChange={(e) => setForm({ ...form, lastDonatedOn: e.target.value })} className={input} />
          </label>
          <label className="flex items-center gap-2 pt-6 text-sm text-slate-700">
            <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} className="h-4 w-4 accent-red-600" />
            I am available to donate
          </label>
          <p className="text-xs text-slate-500 sm:col-span-2">
            <MapPin size={12} className="inline" /> Requests within 25 km of {place?.address ?? (place ? "your saved location" : "your location")} reach you.{" "}
            <button type="button" onClick={openLocationPicker} className="font-semibold text-indigo-700">Change location</button>. Your number is shared only with families whose request you answer.
          </p>
          <button type="submit" disabled={busy} className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-60 sm:col-span-2">{place ? "Save" : "Choose location first"}</button>
        </form>
      )}
      <Notice notice={notice} />
    </section>
  );
};

const RequestForm = ({ token, onPosted }) => {
  const { location, openLocationPicker } = useLocation();
  const [form, setForm] = useState({ patientName: "", bloodGroup: "", units: 1, hospital: "", city: "", neededBy: inSixHours(), contactPhone: "", note: "" });
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [busy, setBusy] = useState(false);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  const submit = async (event) => {
    event.preventDefault();
    if (!location) {
      openLocationPicker();
      return;
    }
    setBusy(true);
    setNotice({ error: "", message: "" });
    try {
      const result = await api.post("/blood/requests", { ...form, units: Number(form.units), neededBy: new Date(form.neededBy).toISOString(), latitude: location.latitude, longitude: location.longitude }, { token });
      setNotice({ error: "", message: result.message });
      onPosted();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="rounded-3xl border border-red-200 bg-white p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><Droplet size={20} className="text-red-600" /> Need blood?</h2>
      <p className="mt-1 text-sm text-slate-600">Nearby donors who can give are told at once. Also contact the hospital's blood bank.</p>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Patient's name<input required value={form.patientName} onChange={set("patientName")} className={input} /></label>
        <label className="text-sm font-medium text-slate-700">Blood group needed
          <select required value={form.bloodGroup} onChange={set("bloodGroup")} className={input}>
            <option value="">Choose</option>
            {GROUPS.map((group) => <option key={group}>{group}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Units<input type="number" min="1" max="10" required value={form.units} onChange={set("units")} className={input} /></label>
        <label className="text-sm font-medium text-slate-700">Needed by<input type="datetime-local" required value={form.neededBy} onChange={set("neededBy")} className={input} /></label>
        <label className="text-sm font-medium text-slate-700">Hospital<input required value={form.hospital} onChange={set("hospital")} className={input} placeholder="e.g. BRD Medical College" /></label>
        <label className="text-sm font-medium text-slate-700">City<input required value={form.city} onChange={set("city")} className={input} /></label>
        <label className="text-sm font-medium text-slate-700">Phone donors should call<input required inputMode="tel" value={form.contactPhone} onChange={set("contactPhone")} className={input} /></label>
        <label className="text-sm font-medium text-slate-700">Note (optional)<input maxLength={300} value={form.note} onChange={set("note")} className={input} placeholder="Ward, bed number…" /></label>
        <p className="text-xs text-slate-500 sm:col-span-2"><MapPin size={12} className="inline" /> Hospital location: {location?.address ?? "not chosen"} · <button type="button" onClick={openLocationPicker} className="font-semibold text-indigo-700">Change</button></p>
        <button type="submit" disabled={busy} className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-60 sm:col-span-2">{busy ? "Posting…" : "Ask donors for help"}</button>
      </form>
      <Notice notice={notice} />
    </section>
  );
};

const Blood = () => {
  const { token, user } = useAuth();
  const isPerson = Boolean(token && user && user.role !== "admin");
  const { location } = useLocation();
  const [searchParams] = useSearchParams();
  const highlighted = searchParams.get("request");
  const [counts, setCounts] = useState(null);
  const [notice, setNotice] = useState({ error: "", message: "" });

  const loader = useCallback(async (signal) => {
    const [me, myRequests, near] = await Promise.all([
      api.get("/blood/donor", { token, signal }),
      api.get("/blood/requests/mine", { token, signal }),
      api.get("/blood/requests/nearby", { token, signal }),
    ]);
    return { donor: me.donor, mine: myRequests.requests ?? [], nearby: near.requests ?? [] };
  }, [token]);
  const { data, error: loadError, refresh: load } = usePolling(loader, 60_000, isPerson);
  const donor = data ? data.donor : undefined;
  const mine = data?.mine ?? [];
  const nearby = data?.nearby ?? [];
  useEffect(() => {
    if (!location) return;
    api.get(`/blood/donors/count?latitude=${location.latitude}&longitude=${location.longitude}`).then(setCounts).catch(() => {});
  }, [location]);

  const respond = async (request) => {
    try {
      const result = await api.post(`/blood/requests/${request._id}/respond`, {}, { token });
      setNotice({ error: "", message: `${result.message} Phone: ${result.contactPhone}` });
      await load();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    }
  };
  const close = async (request, status) => {
    try {
      const result = await api.patch(`/blood/requests/${request._id}`, { status }, { token });
      setNotice({ error: "", message: result.message });
      await load();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader icon={Droplet} tone="red" eyebrow="Save a life" title="Blood donors near you" subtitle="Register as a donor, or ask nearby donors for blood in an emergency. Numbers are shared only when a donor agrees to help." />
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900"><strong>Emergency?</strong> Also call the hospital blood bank, or 104 / 1910 (blood helpline in many states).</p>
        <Notice notice={notice} />
        {loadError && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{loadError}</p>}

        {counts && (
          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="flex items-center gap-2 font-semibold text-slate-900"><Users size={18} className="text-red-600" /> {counts.total} donor{counts.total === 1 ? "" : "s"} ready within {counts.radiusKm} km</p>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
              {GROUPS.map((group) => (
                <div key={group} className="rounded-xl bg-red-50 p-2 text-center">
                  <p className="text-sm font-black text-red-700">{group}</p>
                  <p className="text-xs text-slate-600">{counts.byGroup[group] ?? 0}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {!isPerson ? (
          <section className="mt-6 rounded-3xl bg-white p-8 text-center shadow-sm">
            <p className="text-slate-700"><Link to="/login" className="font-bold text-red-700 underline">Sign in</Link> or <Link to="/register" className="font-bold text-red-700 underline">create an account</Link> to become a donor or post a blood request.</p>
          </section>
        ) : (
          <>
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              {donor !== undefined && <DonorCard key={donor ? "donor" : "new"} token={token} donor={donor} onSaved={() => load()} />}
              <RequestForm token={token} onPosted={() => load()} />
            </div>

            {donor && (
              <section className="mt-8">
                <h2 className="text-lg font-bold text-slate-950">Requests you can help with</h2>
                {nearby.length === 0 ? <p className="mt-2 text-sm text-slate-500">No open requests for your blood group near you right now. Thank you for being ready.</p> : (
                  <ul className="mt-3 space-y-3">
                    {nearby.map((request) => (
                      <li key={request._id} className={`rounded-2xl border bg-white p-4 shadow-sm ${highlighted === request._id ? "border-red-400 ring-2 ring-red-200" : "border-slate-200"}`}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-slate-950"><span className="text-red-600">{request.bloodGroup}</span> · {request.units} unit{request.units > 1 ? "s" : ""} for {request.patientName}</p>
                            <p className="text-sm text-slate-600">{request.hospital}, {request.city} · {request.distance} km · needed by {when(request.neededBy)}</p>
                            {request.note && <p className="text-sm text-slate-600">{request.note}</p>}
                          </div>
                          {request.answered ? (
                            <a href={`tel:${request.contactPhone}`} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white"><Phone size={15} /> Call family</a>
                          ) : (
                            <button type="button" onClick={() => respond(request)} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white">I can donate</button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {mine.length > 0 && (
              <section className="mt-8">
                <h2 className="text-lg font-bold text-slate-950">Your requests</h2>
                <ul className="mt-3 space-y-3">
                  {mine.map((request) => (
                    <li key={request._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-slate-950"><span className="text-red-600">{request.bloodGroup}</span> · {request.units} unit{request.units > 1 ? "s" : ""} for {request.patientName}</p>
                          <p className="text-sm text-slate-600">{request.hospital} · needed by {when(request.neededBy)} · {request.notifiedDonors} donor{request.notifiedDonors === 1 ? "" : "s"} told</p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${STATUS[request.status]}`}>{request.status}</span>
                      </div>
                      {request.responses.length > 0 && (
                        <ul className="mt-3 space-y-1 text-sm">
                          {request.responses.map((response) => (
                            <li key={response.phone} className="flex items-center gap-2 text-emerald-900">
                              <Phone size={14} /> {response.name} ({response.bloodGroup}) · <a href={`tel:${response.phone}`} className="font-semibold underline">{response.phone}</a>
                            </li>
                          ))}
                        </ul>
                      )}
                      {request.status === "open" && (
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <button type="button" onClick={() => close(request, "fulfilled")} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white">Blood arranged</button>
                          <button type="button" onClick={() => close(request, "cancelled")} className="text-sm font-semibold text-slate-600">Cancel</button>
                          <WhatsAppShareLink
                            label="Share request"
                            className="py-1.5"
                            text={`URGENT: ${request.bloodGroup} blood (${request.units} unit${request.units > 1 ? "s" : ""}) needed for ${request.patientName} at ${request.hospital}, ${request.city}. Call ${request.contactPhone}. Donors can also help via Health Saathi: ${siteLink("/blood")}`}
                          />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default Blood;
