import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LocateFixed, MapPin, Search, X } from "lucide-react";
import { api } from "../api/client";
import { useLocation } from "../context/useLocation";

// Dialog for choosing a delivery location: device position or a pincode/area search.
// Rendered into <body> because the sticky, blurred navbar would otherwise clip it.
const LocationPicker = ({ onClose }) => {
  const { location, locationError, isDetectingLocation, detectLocation, chooseLocation } = useLocation();
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const useDeviceLocation = async () => {
    try {
      await detectLocation();
      onClose();
    } catch {
      // detectLocation already exposes a readable message through locationError.
    }
  };

  // Searches only on submit: the free lookup service does not allow search-as-you-type.
  const handleSearch = async (event) => {
    event.preventDefault();
    const text = query.trim();
    if (text.length < 3) {
      setSearchError("Enter at least 3 characters, for example 273001 or Hazratganj.");
      return;
    }
    setIsSearching(true);
    setSearchError("");
    try {
      const result = await api.get(`/location/search?q=${encodeURIComponent(text)}`);
      setPlaces(result.places);
    } catch (error) {
      setPlaces(null);
      setSearchError(error.message);
    } finally {
      setIsSearching(false);
    }
  };

  const pickPlace = (place) => {
    chooseLocation(place);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-950/40 px-4 pt-24"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-picker-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="location-picker-title" className="text-lg font-bold text-slate-950">
            Choose your location
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>
        {location?.address && (
          <p className="mt-1 text-sm text-slate-500">Current: {location.address}</p>
        )}

        <button
          type="button"
          onClick={useDeviceLocation}
          disabled={isDetectingLocation}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-70"
        >
          <LocateFixed size={18} />
          {isDetectingLocation ? "Detecting location..." : "Use my current location"}
        </button>
        {locationError && (
          <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-xs leading-5 text-red-700">
            {locationError}
          </p>
        )}

        <div className="my-4 flex items-center gap-3 text-xs font-medium uppercase text-slate-400">
          <span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <label htmlFor="location-search" className="sr-only">Pincode, area or city</label>
          <input
            id="location-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pincode, area or city"
            maxLength={100}
            className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <Search size={16} />
            {isSearching ? "..." : "Search"}
          </button>
        </form>
        {searchError && <p role="alert" className="mt-2 text-xs text-red-700">{searchError}</p>}

        {places && (
          <ul className="mt-3 max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
            {places.length === 0 ? (
              <li className="p-3 text-sm text-slate-500">No places found. Try a pincode or a nearby city name.</li>
            ) : (
              places.map((place) => (
                <li key={`${place.latitude},${place.longitude}`}>
                  <button
                    type="button"
                    onClick={() => pickPlace(place)}
                    className="flex w-full items-start gap-3 p-3 text-left hover:bg-blue-50"
                  >
                    <MapPin size={17} className="mt-0.5 shrink-0 text-blue-600" />
                    <span>
                      <span className="block text-sm font-semibold text-slate-900">{place.label}</span>
                      <span className="block text-xs text-slate-500">{place.displayName}</span>
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}

        <p className="mt-4 text-[11px] leading-4 text-slate-400">
          Addresses © OpenStreetMap contributors.
        </p>
      </div>
    </div>,
    document.body,
  );
};

export default LocationPicker;
