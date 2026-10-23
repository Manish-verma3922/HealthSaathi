import { MapPinOff } from "lucide-react";
import { useLocation } from "../context/useLocation";

// Shown wherever stores or medicines would appear when the chosen location is outside every service area.
const ServiceUnavailable = ({ className = "" }) => {
  const { location, serviceAreas, openLocationPicker } = useLocation();
  const cities = serviceAreas.map((area) => area.name).join(", ");

  return (
    <section
      role="status"
      className={`rounded-3xl border border-amber-200 bg-amber-50 px-6 py-10 text-center ${className}`}
    >
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-amber-700 shadow-sm">
        <MapPinOff size={26} />
      </span>
      <h2 className="mt-4 text-xl font-bold text-slate-950">We are not available at your location yet</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-700">
        {location?.address && <>Health Saathi does not deliver to <strong>{location.address}</strong> right now. </>}
        {cities ? <>We currently serve <strong>{cities}</strong>.</> : "We are expanding to new cities soon."}
      </p>
      <button
        type="button"
        onClick={openLocationPicker}
        className="mt-5 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
      >
        Change location
      </button>
    </section>
  );
};

export default ServiceUnavailable;
