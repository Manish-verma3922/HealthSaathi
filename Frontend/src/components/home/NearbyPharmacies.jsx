import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, Navigation, Star, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { useLocation } from "../../context/useLocation";
import MapView from "../map/LazyMapView";
import ServiceUnavailable from "../ServiceUnavailable";

// Medical stores near the chosen location, nearest first, inside our service areas only.
const NearbyPharmacies = () => {
  const { location, serviceStatus, serviceArea, openLocationPicker } = useLocation();
  const [result, setResult] = useState({ key: "", pharmacies: [], available: null });
  const [loadError, setLoadError] = useState("");
  const carouselRef = useRef(null);
  const locationKey = location ? `${location.latitude},${location.longitude}` : "";

  useEffect(() => {
    if (!locationKey) return undefined;
    const [latitude, longitude] = locationKey.split(",");
    const controller = new AbortController();
    api.get(`/pharmacies?latitude=${latitude}&longitude=${longitude}`, { signal: controller.signal })
      .then(({ pharmacies, available }) => {
        setResult({ key: locationKey, pharmacies, available });
        setLoadError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setLoadError(error.message);
      });
    return () => controller.abort();
  }, [locationKey]);

  const isLoaded = result.key === locationKey;
  const pharmacies = isLoaded ? result.pharmacies : [];
  const isUnavailable = serviceStatus === "unavailable" || (isLoaded && result.available === false);

  const scroll = (direction) => {
    carouselRef.current?.scrollBy({
      left: direction * carouselRef.current.clientWidth * 0.8,
      behavior: "smooth",
    });
  };

  return (
    <section className="bg-[#f4f8ff] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
              Medical stores near you
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              {serviceArea ? `Pharmacies in ${serviceArea.name}` : "Pharmacy options around you"}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              {location?.address
                ? <>Sorted by distance from <strong>{location.address}</strong>.</>
                : "Set your location to see the nearest medical stores that deliver to you."}
            </p>
          </div>
          <button
            type="button"
            onClick={openLocationPicker}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800 md:self-auto"
          >
            <Navigation size={16} />
            {location ? "Change location" : "Set my location"}
          </button>
        </div>

        {loadError && (
          <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            Pharmacy API error: {loadError}
          </p>
        )}

        {!location ? (
          <div className="mt-7 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-800">
              <MapPin size={23} />
            </span>
            <h3 className="mt-4 font-bold text-slate-950">Where should we deliver?</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
              Use your current location or search a pincode to find medical stores that deliver to you.
            </p>
          </div>
        ) : isUnavailable ? (
          <ServiceUnavailable className="mt-7" />
        ) : !isLoaded ? (
          <p role="status" className="mt-7 text-center text-sm text-slate-600">Finding medical stores near you...</p>
        ) : pharmacies.length === 0 ? (
          <p className="mt-7 rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center text-sm text-slate-600">
            No medical stores are listed in this area yet.
          </p>
        ) : (
          <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-700">
                  {pharmacies.length} {pharmacies.length === 1 ? "store" : "stores"} deliver here
                </p>
                <div className="hidden gap-2 sm:flex">
                  <button
                    type="button"
                    aria-label="Previous pharmacies"
                    onClick={() => scroll(-1)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-800"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next pharmacies"
                    onClick={() => scroll(1)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-800"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
              <div
                ref={carouselRef}
                aria-label="Nearby pharmacies"
                className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-4"
              >
                {pharmacies.map((pharmacy, index) => (
                  <article
                    key={pharmacy._id}
                    className="w-[82%] min-w-[240px] max-w-[300px] shrink-0 snap-start rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:w-[46%]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                        <Store size={22} />
                      </span>
                      {index === 0 && (
                        <span className="rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-bold text-green-800">
                          Nearest
                        </span>
                      )}
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-slate-950">{pharmacy.name}</h3>
                    <p className="mt-1 text-sm text-slate-600">{pharmacy.address}</p>
                    <div className="mt-4 flex items-center justify-between text-sm text-slate-700">
                      <span className="flex items-center gap-1.5">
                        <MapPin size={15} className="text-blue-700" />
                        {pharmacy.distance === null ? "Distance unavailable" : `${pharmacy.distance} km away`}
                      </span>
                      {pharmacy.rating > 0 && (
                        <span className="flex items-center gap-1 font-semibold">
                          <Star size={14} className="fill-amber-400 text-amber-400" />
                          {pharmacy.rating}
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/medicines?store=${encodeURIComponent(pharmacy._id)}`}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 px-4 py-2.5 text-sm font-bold text-blue-800 transition hover:bg-blue-50"
                    >
                      Browse medicines <ArrowRight size={16} />
                    </Link>
                  </article>
                ))}
              </div>
            </div>
            <MapView
              className="h-80 lg:h-full lg:min-h-80"
              markers={[
                { id: "you", kind: "you", latitude: location.latitude, longitude: location.longitude, label: "You" },
                ...pharmacies.map((pharmacy) => ({
                  id: pharmacy._id,
                  kind: "store",
                  latitude: pharmacy.latitude,
                  longitude: pharmacy.longitude,
                  label: `${pharmacy.name} · ${pharmacy.distance} km`,
                })),
              ]}
            />
          </div>
        )}
      </div>
    </section>
  );
};

export default NearbyPharmacies;
