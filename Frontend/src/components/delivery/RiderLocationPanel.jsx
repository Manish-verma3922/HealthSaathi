import { useState } from "react";
import { Crosshair, MapPin } from "lucide-react";
import PinPicker from "../map/PinPicker";
import { MANUAL_LOCATION_ALLOWED } from "./manualLocation";

const minutesAgo = (date) => {
  if (!date) return "";
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60_000);
  return minutes < 1 ? "just now" : `${minutes} min ago`;
};

// Shows where Health Saathi thinks the rider is, and (when allowed) lets them pin it on a map.
const RiderLocationPanel = ({ status, manualLocation, onManualChange }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(manualLocation ?? status?.profile?.currentLocation ?? null);
  const shared = status?.profile?.currentLocation;
  const area = status?.serviceArea;

  return (
    <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-bold text-slate-900">
            <MapPin size={16} className="text-orange-600" /> Your location
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${manualLocation ? "bg-amber-100 text-amber-900" : "bg-green-100 text-green-800"}`}>
              {manualLocation ? "Set on map (testing)" : "Device GPS"}
            </span>
          </p>
          {shared ? (
            <p className="mt-1 text-slate-600">
              {shared.latitude.toFixed(5)}, {shared.longitude.toFixed(5)} · updated {minutesAgo(shared.updatedAt)} ·{" "}
              {area ? <span className="font-semibold text-green-700">inside {area.name}</span> : <span className="font-semibold text-red-700">outside every service area</span>}
            </p>
          ) : (
            <p className="mt-1 text-slate-600">No location shared yet.</p>
          )}
          <p className="mt-1 text-xs text-slate-500">Orders are assigned only when you are online and near the store.</p>
        </div>
        {MANUAL_LOCATION_ALLOWED && !editing && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEditing(true)} className="rounded-xl border border-slate-300 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
              Set location on map
            </button>
            {manualLocation && (
              <button type="button" onClick={() => onManualChange(null)} className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
                <Crosshair size={14} /> Use device GPS
              </button>
            )}
          </div>
        )}
      </div>

      {editing && (
        <div className="mt-4">
          <PinPicker value={draft} onChange={setDraft} kind="rider" initialQuery="Basti" className="h-72" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!draft}
              onClick={() => {
                onManualChange(draft);
                setEditing(false);
              }}
              className="rounded-xl bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              Use this location
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700">
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default RiderLocationPanel;
