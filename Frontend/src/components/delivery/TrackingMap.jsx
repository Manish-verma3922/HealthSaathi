import { Clock3, Route } from "lucide-react";
import MapView from "../map/LazyMapView";

// Map of an order's store, destination, rider and remaining road route.
const TrackingMap = ({ tracking, className = "h-80" }) => {
  if (!tracking) return null;
  const { store, destination, rider, route } = tracking;
  const markers = [
    store && { id: "store", kind: "store", ...store, label: store.name },
    destination && {
      id: "destination",
      kind: destination.label?.startsWith("Station") ? "station" : "home",
      ...destination,
      label: destination.label,
    },
    rider?.location && { id: "rider", kind: "rider", ...rider.location, label: rider.name },
  ].filter(Boolean);

  return (
    <div>
      <MapView markers={markers} route={route?.coordinates} className={className} />
      {route && (
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
          <span className="flex items-center gap-1.5"><Route size={15} /> {route.distanceKm} km to go</span>
          <span className="flex items-center gap-1.5"><Clock3 size={15} /> about {route.durationMinutes} min</span>
          {route.isApproximate && <span className="text-xs text-slate-500">(approximate, road route unavailable)</span>}
          {rider && !rider.isLive && rider.location && (
            <span className="text-xs text-amber-700">Rider location last updated a few minutes ago</span>
          )}
        </p>
      )}
    </div>
  );
};

export default TrackingMap;
