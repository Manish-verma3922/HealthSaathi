import { useState } from "react";
import { Plus } from "lucide-react";
import { api } from "../../api/client";
import PinPicker from "../map/PinPicker";
import { EmptyState, Notice } from "./shared";
import { useAdminData } from "./adminData";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const AreaForm = ({ area, token, onSaved, onCancel }) => {
  const [name, setName] = useState(area?.name ?? "");
  const [state, setState] = useState(area?.state ?? "");
  const [radiusKm, setRadiusKm] = useState(area?.radiusKm ?? 15);
  const [centre, setCentre] = useState(area ? { latitude: area.latitude, longitude: area.longitude } : null);
  const [error, setError] = useState("");

  const save = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const body = { name, state, radiusKm: Number(radiusKm), ...centre };
      const result = area
        ? await api.patch(`/admin/service-areas/${area.areaId}`, body, { token })
        : await api.post("/admin/service-areas", body, { token });
      onSaved(result.message);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <form onSubmit={save} className="mt-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
      <h3 className="font-bold text-slate-950">{area ? `Edit ${area.name}` : "New service area"}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium text-slate-700">City / area name
          <input required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </label>
        <label className="text-sm font-medium text-slate-700">State
          <input value={state} onChange={(event) => setState(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </label>
        <label className="text-sm font-medium text-slate-700">Delivery radius: {radiusKm} km
          <input type="range" min="1" max="50" value={radiusKm} onChange={(event) => setRadiusKm(event.target.value)} className="mt-3 w-full accent-blue-600" />
        </label>
      </div>
      <p className="mt-3 text-sm font-medium text-slate-700">Centre point</p>
      <PinPicker value={centre} onChange={setCentre} radiusKm={Number(radiusKm)} kind="you" initialQuery={name} className="h-80" />
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex gap-3">
        <button type="submit" disabled={!centre} className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50">Save area</button>
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-300 px-5 py-2 text-sm font-semibold">Cancel</button>
      </div>
    </form>
  );
};

const AreasTab = ({ token }) => {
  const { data, error, refresh } = useAdminData("/admin/service-areas", token);
  const [editing, setEditing] = useState(undefined); // undefined: closed, null: new, object: edit
  const [notice, setNotice] = useState({ error: "", message: "" });

  const toggle = async (area) => {
    try {
      const result = await api.patch(`/admin/service-areas/${area.areaId}`, { isActive: !area.isActive }, { token });
      setNotice({ error: "", message: result.message });
      refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Customers outside every active area see “We are not available at your location”.</p>
        <button type="button" onClick={() => setEditing(null)} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800">
          <Plus size={16} /> Add area
        </button>
      </div>
      <Notice error={notice.error || error} message={notice.message} />
      {editing !== undefined && (
        <AreaForm
          key={editing?.areaId ?? "new"}
          area={editing}
          token={token}
          onCancel={() => setEditing(undefined)}
          onSaved={(message) => {
            setEditing(undefined);
            setNotice({ error: "", message });
            refresh();
          }}
        />
      )}
      {!data ? <LoadingSkeleton label="Loading service areas..." /> : data.serviceAreas.length === 0 ? (
        <EmptyState>No service areas yet. Add your first city.</EmptyState>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {data.serviceAreas.map((area) => (
            <li key={area.areaId} className={`flex flex-wrap items-center gap-3 p-4 ${area.isActive ? "" : "opacity-60"}`}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-950">
                  {area.name}{area.state && `, ${area.state}`}
                  {!area.isActive && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">Paused</span>}
                </p>
                <p className="text-sm text-slate-500">{area.radiusKm} km around {area.latitude.toFixed(3)}, {area.longitude.toFixed(3)}</p>
              </div>
              <button type="button" onClick={() => setEditing(area)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50">Edit</button>
              <button type="button" onClick={() => toggle(area)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50">
                {area.isActive ? "Pause" : "Resume"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AreasTab;
