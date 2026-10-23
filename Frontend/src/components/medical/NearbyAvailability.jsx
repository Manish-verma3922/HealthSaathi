import { useEffect, useState } from "react";
import { MapPin, ShoppingBag, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { useCart } from "../../context/useCart";
import { useLocation } from "../../context/useLocation";
import ServiceUnavailable from "../ServiceUnavailable";

// Every nearby pharmacy that has this medicine in stock, nearest first.
const NearbyAvailability = ({ medicine }) => {
  const { location, openLocationPicker } = useLocation();
  const { addItem } = useCart();
  const [result, setResult] = useState({ key: "", listings: [], available: true });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const query = location ? `?latitude=${location.latitude}&longitude=${location.longitude}` : "";
  const requestKey = `${medicine.id}${query}`;

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/medicines/${medicine.id}/availability${query}`, { signal: controller.signal })
      .then(({ listings, available }) => {
        setResult({ key: requestKey, listings, available: available !== false });
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      });
    return () => controller.abort();
  }, [medicine.id, query, requestKey]);

  const addListing = (listing) => {
    const problem = addItem({
      ...medicine,
      ...listing,
      id: listing._id,
      storeId: listing.pharmacy._id,
      storeName: listing.pharmacy.name,
      inStock: listing.stockQuantity > 0,
    });
    setMessage(problem || `Added from ${listing.pharmacy.name}.`);
  };

  const isLoaded = result.key === requestKey;

  return (
    <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950">Available at nearby stores</h2>
          <p className="mt-1 text-sm text-slate-600">
            {location
              ? <>Stores with {medicine.name} in stock, nearest to <strong>{location.address}</strong> first.</>
              : "Set your location to see the nearest store that has this medicine."}
          </p>
        </div>
        {!location && (
          <button
            type="button"
            onClick={openLocationPicker}
            className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
          >
            Set my location
          </button>
        )}
      </div>

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-4 text-sm text-slate-700">{message}</p>}

      {!isLoaded ? (
        <p role="status" className="mt-5 text-sm text-slate-500">Checking nearby stores...</p>
      ) : !result.available ? (
        <ServiceUnavailable className="mt-5" />
      ) : result.listings.length === 0 ? (
        <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          No nearby store has this medicine in stock right now.
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {result.listings.map((listing, index) => (
            <li key={listing._id} className="flex flex-wrap items-center gap-4 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                <Store size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-950">
                  <Link to={`/medicines/${listing._id}`} className="hover:text-blue-800">{listing.pharmacy.name}</Link>
                  {index === 0 && location && (
                    <span className="ml-2 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-bold text-green-800">Nearest</span>
                  )}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-slate-600">
                  {listing.distance !== null && (
                    <span className="flex items-center gap-1"><MapPin size={14} /> {listing.distance} km</span>
                  )}
                  <span>{listing.stockQuantity} in stock</span>
                </p>
              </div>
              <span className="text-lg font-bold text-slate-950">₹{listing.price}</span>
              <button
                type="button"
                onClick={() => addListing(listing)}
                aria-label={`Add from ${listing.pharmacy.name}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 px-3 py-2 text-sm font-bold text-blue-800 hover:bg-blue-50"
              >
                <ShoppingBag size={16} /> Add
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default NearbyAvailability;
