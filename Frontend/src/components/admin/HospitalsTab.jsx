import { useState } from "react";
import { api } from "../../api/client";
import { EmptyState, Intro, Notice } from "./shared";
import { useAdminData } from "./adminData";
import { confirmDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const EMPTY = { name: "", type: "government", address: "", city: "", state: "", pincode: "", phone: "", latitude: "", longitude: "", specialties: "", acceptsAyushman: true, emergency24x7: false };
const input = "rounded-xl border border-slate-300 px-3 py-1.5 text-sm";

// Hospitals for the "Ayushman card hospitals" page. Check PM-JAY empanelment on hospitals.pmjay.gov.in before marking it.
const HospitalsTab = ({ token }) => {
  const { data, error, refresh } = useAdminData("/admin/hospitals", token);
  const [form, setForm] = useState(EMPTY);
  const [notice, setNotice] = useState({ error: "", message: "" });
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.type === "checkbox" ? event.target.checked : event.target.value });
  const run = async (action, after) => {
    try {
      const result = await action();
      setNotice({ error: "", message: result.message });
      after?.();
      refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };
  const submit = (event) => {
    event.preventDefault();
    const body = { ...form };
    if (body.latitude === "" || body.longitude === "") {
      delete body.latitude;
      delete body.longitude;
    } else {
      body.latitude = Number(body.latitude);
      body.longitude = Number(body.longitude);
    }
    run(() => api.post("/admin/hospitals", body, { token }), () => setForm(EMPTY));
  };

  return (
    <div>
      <Intro>
        Hospitals shown on the public “Ayushman card hospitals” page. Before ticking “Accepts Ayushman”, confirm the hospital on{" "}
        <a href="https://hospitals.pmjay.gov.in/" target="_blank" rel="noreferrer" className="font-semibold text-violet-700 underline">hospitals.pmjay.gov.in</a>.
        Latitude/longitude (from Google Maps) let patients see the nearest first.
      </Intro>
      <form onSubmit={submit} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          <input required value={form.name} onChange={set("name")} placeholder="Hospital name" aria-label="Hospital name" className={`${input} min-w-56 flex-1`} />
          <select value={form.type} onChange={set("type")} aria-label="Type" className={input}>
            <option value="government">Government</option>
            <option value="private">Private</option>
          </select>
          <input value={form.phone} onChange={set("phone")} placeholder="Phone" aria-label="Phone" className={`${input} w-36`} />
        </div>
        <div className="flex flex-wrap gap-2">
          <input required value={form.address} onChange={set("address")} placeholder="Address" aria-label="Address" className={`${input} min-w-56 flex-1`} />
          <input required value={form.city} onChange={set("city")} placeholder="City" aria-label="City" className={`${input} w-32`} />
          <input value={form.state} onChange={set("state")} placeholder="State" aria-label="State" className={`${input} w-32`} />
          <input value={form.pincode} onChange={set("pincode")} placeholder="Pincode" aria-label="Pincode" className={`${input} w-24`} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input value={form.latitude} onChange={set("latitude")} placeholder="Latitude" aria-label="Latitude" className={`${input} w-28`} />
          <input value={form.longitude} onChange={set("longitude")} placeholder="Longitude" aria-label="Longitude" className={`${input} w-28`} />
          <input value={form.specialties} onChange={set("specialties")} placeholder="Specialties, comma separated" aria-label="Specialties" className={`${input} min-w-56 flex-1`} />
          <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={form.acceptsAyushman} onChange={set("acceptsAyushman")} /> Accepts Ayushman</label>
          <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={form.emergency24x7} onChange={set("emergency24x7")} /> 24×7 emergency</label>
          <button type="submit" className="rounded-xl bg-violet-600 px-4 py-1.5 text-sm font-semibold text-white">Add hospital</button>
        </div>
      </form>
      <Notice error={notice.error || error} message={notice.message} />
      {!data ? <LoadingSkeleton label="Loading hospitals..." /> : data.hospitals.length === 0 ? <EmptyState>No hospitals yet. Add the ones in your service areas.</EmptyState> : (
        <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {data.hospitals.map((hospital) => (
            <li key={hospital._id} className={`flex flex-wrap items-center justify-between gap-3 p-3 text-sm ${hospital.isActive ? "" : "opacity-60"}`}>
              <div>
                <p className="font-semibold text-slate-950">{hospital.name} <span className="text-xs capitalize text-slate-500">({hospital.type})</span></p>
                <p className="text-slate-600">{hospital.address}, {hospital.city} {hospital.phone && `· ${hospital.phone}`}{Number.isFinite(hospital.latitude) ? "" : " · no map pin"}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <label className="flex items-center gap-1"><input type="checkbox" checked={hospital.acceptsAyushman} onChange={(e) => run(() => api.patch(`/admin/hospitals/${hospital._id}`, { acceptsAyushman: e.target.checked }, { token }))} /> Ayushman</label>
                <label className="flex items-center gap-1"><input type="checkbox" checked={hospital.emergency24x7} onChange={(e) => run(() => api.patch(`/admin/hospitals/${hospital._id}`, { emergency24x7: e.target.checked }, { token }))} /> 24×7</label>
                <button type="button" onClick={() => run(() => api.patch(`/admin/hospitals/${hospital._id}`, { isActive: !hospital.isActive }, { token }))} className="text-violet-700">{hospital.isActive ? "Hide" : "Show"}</button>
                <button type="button" onClick={async () => (await confirmDialog({ title: "Remove this hospital?", message: hospital.name, confirmLabel: "Remove" })) && run(() => api.delete(`/admin/hospitals/${hospital._id}`, { token }))} className="text-red-700">Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default HospitalsTab;
