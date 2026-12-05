import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, MapPin } from "lucide-react";
import { api } from "../../api/client";
import PinPicker from "../map/PinPicker";
import { distanceInKm } from "../../utils/geo";

const areaFor = (pin, areas) =>
  pin &&
  areas
    .map((area) => ({ area, distance: distanceInKm(pin, area) }))
    .filter(({ area, distance }) => distance <= area.radiusKm)
    .sort((first, second) => first.distance - second.distance)[0]?.area;

const nearestArea = (pin, areas) =>
  pin &&
  areas
    .map((area) => ({ area, distance: distanceInKm(pin, area) - area.radiusKm }))
    .sort((first, second) => first.distance - second.distance)[0];

// Shared "verify, pin and approve" dialog for partners that patients find on the map
// (labs, medical stores). It shows the service areas, checks the pin live and only
// lets the admin approve once the pin is inside one.
const LocationApproveDialog = ({
  title,
  checklist,
  addressLabel,
  address,
  onAddressChange,
  initialPin,
  searchQuery,
  kind,
  token,
  approveLabel,
  onApprove,
  onClose,
}) => {
  const [pin, setPin] = useState(initialPin);
  const [areas, setAreas] = useState(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get("/admin/service-areas", { token })
      .then((result) => active && setAreas((result?.serviceAreas ?? []).filter((area) => area.isActive !== false)))
      .catch(() => active && setAreas([]));
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const knownAreas = areas ?? [];
  const insideArea = areaFor(pin, knownAreas);
  const nearest = !insideArea && nearestArea(pin, knownAreas);
  // Only block when we know the areas; the server checks again anyway.
  const blocked = Boolean(pin && knownAreas.length && !insideArea);

  const approve = async () => {
    setIsSaving(true);
    setError("");
    try {
      await onApprove(pin);
    } catch (requestError) {
      setError(requestError.message);
      setIsSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/40 px-4 py-8" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="approve-location-title" onClick={(event) => event.stopPropagation()} className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="approve-location-title" className="text-lg font-bold text-slate-950">{title}</h2>

        <ol className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <li className="rounded-xl bg-slate-50 p-3">
            <span className="font-semibold text-slate-900">1. Verify</span>
            <p className="mt-0.5 text-slate-600">{checklist}</p>
          </li>
          <li className="rounded-xl bg-slate-50 p-3">
            <span className="font-semibold text-slate-900">2. Place pin</span>
            <p className="mt-0.5 text-slate-600">Search, use your location or click the map, then drag the pin onto the building.</p>
          </li>
          <li className="rounded-xl bg-slate-50 p-3">
            <span className="font-semibold text-slate-900">3. Approve</span>
            <p className="mt-0.5 text-slate-600">Allowed only inside a service area (green circles).</p>
          </li>
        </ol>

        <label className="mt-4 block text-sm font-medium text-slate-700">
          {addressLabel}
          <input value={address} onChange={(event) => onAddressChange(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </label>

        <div className="mt-4">
          {areas === null ? (
            <div className="flex h-80 items-center justify-center rounded-xl border border-slate-200 text-sm text-slate-500">Loading map...</div>
          ) : (
            <PinPicker value={pin} onChange={setPin} initialQuery={searchQuery} areas={knownAreas} autoSearch kind={kind} className="h-80" />
          )}
        </div>

        {areas !== null && knownAreas.length === 0 && (
          <p className="mt-3 flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle size={18} className="shrink-0" />
            No active service area yet. Add one in the <strong>Service areas</strong> tab first, or approval will fail.
          </p>
        )}
        {pin && insideArea && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-800">
            <CheckCircle2 size={18} className="shrink-0" /> Inside <strong>{insideArea.name}</strong> service area. Ready to approve.
          </p>
        )}
        {blocked && (
          <p className="mt-3 flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            <MapPin size={18} className="shrink-0" />
            <span>
              This pin is outside every service area
              {nearest && <> (about {Math.max(1, Math.round(nearest.distance))} km outside {nearest.area.name})</>}.
              Move the pin, or add a service area for this city in the <strong>Service areas</strong> tab.
            </span>
          </p>
        )}
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

        <div className="mt-5 flex items-center justify-end gap-3">
          {!pin && <span className="mr-auto text-xs text-slate-500">Place the pin to enable approval.</span>}
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold">Cancel</button>
          <button type="button" disabled={!pin || blocked || isSaving} onClick={approve} className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
            {isSaving ? "Saving..." : approveLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default LocationApproveDialog;
