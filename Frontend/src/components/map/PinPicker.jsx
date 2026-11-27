import { useEffect, useId, useState } from "react";
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { Search } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { api } from "../../api/client";
import { iconFor } from "./markerIcons";

const INDIA_CENTRE = [22.5, 79];

const ClickToPlace = ({ onPick }) => {
  useMapEvents({
    click: (event) => onPick({ latitude: event.latlng.lat, longitude: event.latlng.lng }),
  });
  return null;
};

const FlyTo = ({ target }) => {
  const map = useMap();
  useEffect(() => {
    if (target) map.setView([target.latitude, target.longitude], 15);
  }, [map, target]);
  return null;
};

// Lets an admin place a pin by searching a place, clicking the map or dragging the marker.
// `radiusKm` draws a circle around the pin (used for service areas).
const PinPicker = ({ value, onChange, initialQuery = "", radiusKm, kind = "store", className = "h-72" }) => {
  const searchId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState("");
  const [flyTarget, setFlyTarget] = useState(value);

  const search = async (event) => {
    event?.preventDefault();
    if (query.trim().length < 3) {
      setMessage("Type at least 3 characters.");
      return;
    }
    setMessage("Searching...");
    try {
      const { places } = await api.get(`/location/search?q=${encodeURIComponent(query.trim())}`);
      setResults(places);
      setMessage(places.length ? "" : "No places found. Click on the map instead.");
    } catch (error) {
      setMessage(error.message);
    }
  };

  const pick = (point) => {
    onChange(point);
    setResults([]);
  };

  return (
    <div>
      <div className="flex gap-2">
        <label htmlFor={searchId} className="sr-only">Search a place</label>
        <input
          id={searchId}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") search(event);
          }}
          placeholder="Search area, landmark or pincode"
          className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <button type="button" onClick={search} className="flex items-center gap-1 rounded-xl border border-slate-300 px-3 text-sm font-semibold hover:bg-slate-50">
          <Search size={15} /> Search
        </button>
      </div>
      {message && <p className="mt-1 text-xs text-slate-500">{message}</p>}
      {results.length > 0 && (
        <ul className="mt-2 max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 text-sm">
          {results.map((place) => (
            <li key={`${place.latitude},${place.longitude}`}>
              <button
                type="button"
                onClick={() => {
                  pick({ latitude: place.latitude, longitude: place.longitude });
                  setFlyTarget({ latitude: place.latitude, longitude: place.longitude });
                }}
                className="w-full px-3 py-2 text-left hover:bg-blue-50"
              >
                {place.displayName}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={`relative z-0 mt-2 overflow-hidden rounded-xl border border-slate-200 ${className}`}>
        <MapContainer
          center={value ? [value.latitude, value.longitude] : INDIA_CENTRE}
          zoom={value ? 15 : 5}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToPlace onPick={pick} />
          <FlyTo target={flyTarget} />
          {value && (
            <>
              <Marker
                position={[value.latitude, value.longitude]}
                icon={iconFor(kind)}
                draggable
                eventHandlers={{
                  dragend: (event) => {
                    const { lat, lng } = event.target.getLatLng();
                    pick({ latitude: lat, longitude: lng });
                  },
                }}
              />
              {radiusKm > 0 && (
                <Circle center={[value.latitude, value.longitude]} radius={radiusKm * 1000} pathOptions={{ color: "#2563eb", fillOpacity: 0.08 }} />
              )}
            </>
          )}
        </MapContainer>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {value
          ? `Pin: ${value.latitude.toFixed(5)}, ${value.longitude.toFixed(5)} · click the map or drag the pin to adjust`
          : "Search a place or click on the map to drop a pin."}
      </p>
    </div>
  );
};

export default PinPicker;
