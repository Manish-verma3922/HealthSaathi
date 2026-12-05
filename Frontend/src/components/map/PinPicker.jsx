import { useEffect, useId, useRef, useState } from "react";
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { Crosshair, Search } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { api } from "../../api/client";
import { iconFor } from "./markerIcons";
import { FollowPoint, KeepSized, TILE_ATTRIBUTION, TILE_URL } from "./MapHelpers";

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
    if (target) map.setView([target.latitude, target.longitude], target.zoom ?? 16);
  }, [map, target]);
  return null;
};

// Lets someone place a pin by searching a place, clicking the map, dragging the marker
// or using their own GPS position.
// - `radiusKm` draws a circle around the pin (used for service areas).
// - `areas` draws existing service areas so an admin can see where pins are allowed.
// - `autoSearch` runs `initialQuery` on open and drops the pin on the best match
//   when there is no pin yet, so the admin only has to fine-tune it.
const PinPicker = ({
  value,
  onChange,
  initialQuery = "",
  radiusKm,
  areas = [],
  autoSearch = false,
  kind = "store",
  className = "h-72",
}) => {
  const searchId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [flyTarget, setFlyTarget] = useState(value);
  const didAutoSearch = useRef(false);

  const pick = (point, { fly = false, zoom } = {}) => {
    onChange({ latitude: point.latitude, longitude: point.longitude });
    if (fly) setFlyTarget({ latitude: point.latitude, longitude: point.longitude, zoom });
  };

  const search = async (event, { dropFirst = false } = {}) => {
    event?.preventDefault?.();
    const text = query.trim();
    if (text.length < 3) {
      setMessage("Type at least 3 characters.");
      return;
    }
    setIsBusy(true);
    setMessage("Searching...");
    try {
      const { places } = await api.get(`/location/search?q=${encodeURIComponent(text.slice(0, 100))}`);
      setResults(places);
      if (!places.length) {
        setMessage("No places found. Try just the pincode or area name, or click on the map.");
      } else if (dropFirst) {
        pick(places[0], { fly: true, zoom: 15 });
        setMessage("Pin dropped on the closest match. Zoom in and drag it onto the exact building.");
      } else {
        setFlyTarget({ latitude: places[0].latitude, longitude: places[0].longitude, zoom: 14 });
        setMessage("Pick the right place below, then drag the pin onto the exact building.");
      }
    } catch (error) {
      setMessage(`${error.message} You can still click on the map to drop the pin.`);
    } finally {
      setIsBusy(false);
    }
  };

  useEffect(() => {
    if (!autoSearch || didAutoSearch.current || value || initialQuery.trim().length < 3) return;
    didAutoSearch.current = true;
    search(undefined, { dropFirst: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSearch]);

  const locateMe = () => {
    if (!navigator.geolocation) {
      setMessage("This browser cannot share its location.");
      return;
    }
    setMessage("Finding your location...");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        pick({ latitude: coords.latitude, longitude: coords.longitude }, { fly: true, zoom: 17 });
        setResults([]);
        setMessage(`Pin set to your location (±${Math.round(coords.accuracy)} m). Drag it if needed.`);
      },
      () => setMessage("Location permission denied. Search or click on the map instead."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const firstArea = areas.find((area) => Number.isFinite(area.latitude));
  const start = value
    ? { centre: [value.latitude, value.longitude], zoom: 16 }
    : firstArea
      ? { centre: [firstArea.latitude, firstArea.longitude], zoom: 10 }
      : { centre: INDIA_CENTRE, zoom: 5 };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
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
        <button type="button" onClick={search} disabled={isBusy} className="flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">
          <Search size={15} /> Search
        </button>
        <button type="button" onClick={locateMe} title="Use my current location" className="flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">
          <Crosshair size={15} /> <span className="hidden sm:inline">My location</span>
        </button>
      </div>
      {message && <p role="status" className="mt-1 text-xs text-slate-600">{message}</p>}
      {results.length > 0 && (
        <ul className="mt-2 max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 text-sm">
          {results.map((place) => (
            <li key={`${place.latitude},${place.longitude}`}>
              <button
                type="button"
                onClick={() => {
                  pick(place, { fly: true, zoom: 16 });
                  setResults([]);
                  setMessage("Now drag the pin onto the exact building.");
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
        <MapContainer center={start.centre} zoom={start.zoom} className="h-full w-full">
          <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} maxZoom={19} />
          <KeepSized />
          <FollowPoint point={value} />
          <ClickToPlace onPick={(point) => pick(point)} />
          <FlyTo target={flyTarget} />
          {areas.filter((area) => Number.isFinite(area.latitude)).map((area) => (
            <Circle
              key={area.areaId ?? area._id}
              center={[area.latitude, area.longitude]}
              radius={area.radiusKm * 1000}
              pathOptions={{ color: "#16a34a", weight: 1.5, dashArray: "6 6", fillOpacity: 0.05 }}
            >
              <Tooltip sticky>{area.name} service area · {area.radiusKm} km</Tooltip>
            </Circle>
          ))}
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
          : "Search a place, use your location, or click on the map to drop a pin."}
        {areas.length > 0 && " Green dashed circles are service areas."}
      </p>
    </div>
  );
};

export default PinPicker;
