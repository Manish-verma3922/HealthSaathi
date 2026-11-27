import { AlertTriangle, BadgeCheck, CheckCircle2, Clock, Phone, Radio } from "lucide-react";
import LazyMapView from "../map/LazyMapView";
import { AMBULANCE_TYPES, STATUS_LABELS } from "./ambulanceLabels";

const STEPS = ["searching", "accepted", "arrived", "on_trip", "completed"];

const timeOf = (value) => new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const ago = (value) => {
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return `${seconds} s ago`;
  return `${Math.round(seconds / 60)} min ago`;
};

// Map, ETA, who is coming and the trip progress. Used by the patient's page and the family link.
const AmbulanceTrackingView = ({ tracking, showCallButton = false }) => {
  const markers = [
    tracking.pickup && { id: "pickup", kind: "pickup", ...tracking.pickup, label: `Pickup: ${tracking.pickup.address || "patient"}` },
    tracking.destination?.latitude !== undefined && { id: "hospital", kind: "hospital", ...tracking.destination, label: tracking.destination.name || "Destination" },
    tracking.ambulance && { id: "ambulance", kind: "ambulance", ...tracking.ambulance, label: tracking.crew?.vehicleNumber ?? "Ambulance" },
  ].filter(Boolean);
  const reached = new Map(tracking.timeline.map((entry) => [entry.status, entry.at]));
  const currentStep = STEPS.indexOf(tracking.status);
  const isClosed = ["cancelled", "no_ambulance"].includes(tracking.status);

  return (
    <div className="space-y-4">
      <section className={`rounded-2xl p-5 ${isClosed ? "bg-slate-100" : "bg-slate-950 text-white"}`} aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className={`text-xs font-bold uppercase tracking-wide ${isClosed ? "text-slate-500" : "text-white/60"}`}>
              {tracking.isEmergency ? "🚨 Emergency" : AMBULANCE_TYPES[tracking.ambulanceType]?.label}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold">{STATUS_LABELS[tracking.status] ?? tracking.status}</h2>
          </div>
          {tracking.eta && (
            <div className="rounded-2xl bg-white/10 px-4 py-2 text-right">
              <p className="text-3xl font-black">{tracking.eta.minutes} min</p>
              <p className="text-xs text-white/70">
                to {tracking.eta.to === "pickup" ? "pickup" : "hospital"}
                {tracking.route?.distanceKm !== undefined && <> · {tracking.route.distanceKm} km</>}
              </p>
            </div>
          )}
        </div>
        {tracking.status === "searching" && (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/80">
            <Radio size={16} className="animate-pulse" /> Asking the nearest verified ambulances one by one…
          </p>
        )}
        {tracking.ambulance && !tracking.ambulance.isLive && (
          <p role="alert" className="mt-3 flex items-center gap-2 rounded-xl bg-amber-400/20 px-3 py-2 text-sm text-amber-100">
            <AlertTriangle size={16} /> The ambulance's location stopped updating {ago(tracking.ambulance.updatedAt)}. Call the driver to check.
          </p>
        )}
        {tracking.hasOpenSafetyAlert && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-red-500/30 px-3 py-2 text-sm text-red-50">
            <AlertTriangle size={16} /> A safety alert is open. Health Saathi's team has been told.
          </p>
        )}
      </section>

      {markers.length > 0 && (
        <LazyMapView className="h-80 sm:h-96" markers={markers} route={tracking.route?.coordinates ?? null} />
      )}

      {tracking.crew && (
        <section className="rounded-2xl border border-emerald-200 bg-white p-5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700">
            <BadgeCheck size={14} /> Verified by Health Saathi
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-2xl font-black tracking-wider text-slate-950">{tracking.crew.vehicleNumber}</p>
              <p className="text-sm text-slate-600">
                {AMBULANCE_TYPES[tracking.crew.type]?.label} · {tracking.crew.providerName}
              </p>
              <p className="mt-1 text-sm text-slate-700">
                Driver <strong>{tracking.crew.driverName}</strong>
                {tracking.crew.attendantName && <> · Attendant {tracking.crew.attendantName}</>}
              </p>
            </div>
            {showCallButton && tracking.crew.driverMobile && (
              <a href={`tel:${tracking.crew.driverMobile}`} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700">
                <Phone size={16} /> Call driver
              </a>
            )}
          </div>
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-900">
            Check that the number plate matches before the patient boards. If it does not, do not board. Raise a safety alert.
          </p>
        </section>
      )}

      {!isClosed && (
        <ol className="grid grid-cols-5 gap-1 text-center text-xs" aria-label="Trip progress">
          {STEPS.map((step, index) => {
            const done = index <= currentStep;
            return (
              <li key={step} className={`rounded-xl px-1 py-2 ${done ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>
                {done ? <CheckCircle2 size={16} className="mx-auto" /> : <Clock size={16} className="mx-auto" />}
                <span className="mt-1 block font-semibold">{{ searching: "Requested", accepted: "Accepted", arrived: "Arrived", on_trip: "On trip", completed: "Done" }[step]}</span>
                {reached.get(step) && <span className="block text-[11px]">{timeOf(reached.get(step))}</span>}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};

export default AmbulanceTrackingView;
