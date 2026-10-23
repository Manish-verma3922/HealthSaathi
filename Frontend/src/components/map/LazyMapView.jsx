import { Suspense, lazy } from "react";

// Loads Leaflet only when a map is actually shown, keeping it out of the first page download.
const MapView = lazy(() => import("./MapView"));

const LazyMapView = ({ className = "h-80", ...props }) => (
  <Suspense fallback={<div className={`animate-pulse rounded-2xl bg-slate-200 ${className}`} />}>
    <MapView className={className} {...props} />
  </Suspense>
);

export default LazyMapView;
