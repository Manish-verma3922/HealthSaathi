import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PiggyBank } from "lucide-react";
import { api } from "../../api/client";
import { useLocation } from "../../context/useLocation";

// "Same medicine, lower price": other listings with the same salt and strength.
const CheaperOptions = ({ medicine }) => {
  const { location } = useLocation();
  const [data, setData] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (location) {
      query.set("latitude", String(location.latitude));
      query.set("longitude", String(location.longitude));
    }
    Promise.resolve()
      .then(() => api.get(`/medicines/${medicine.id}/alternatives?${query}`, { signal: controller.signal }))
      .then((result) => setData(result ?? null))
      .catch(() => setData(null));
    return () => controller.abort();
  }, [medicine.id, location]);

  if (!data || (!data.alternatives?.length && !data.marketBrands?.length && !data.composition)) return null;
  return (
    <section className="mt-6 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 sm:p-8" aria-labelledby="cheaper-heading">
      <h2 id="cheaper-heading" className="flex items-center gap-2 text-xl font-bold text-slate-950"><PiggyBank className="text-emerald-600" /> Same medicine, lower price</h2>
      {data.composition && <p className="mt-1 text-sm text-slate-600">Salt: <strong>{data.composition}</strong>. Medicines with the same salt and strength work the same way.</p>}
      {data.alternatives?.length > 0 ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {data.alternatives.map((item) => (
            <li key={item._id} className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-4">
              <div className="min-w-0">
                <Link to={`/medicines/${item._id}`} className="font-semibold text-slate-950 hover:text-emerald-700">{item.name}</Link>
                <p className="text-xs text-slate-500">{[item.brand, item.packSize, item.pharmacy?.name].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-bold text-slate-950">₹{item.price}</p>
                <p className="text-xs font-semibold text-emerald-700">Save ₹{item.saving}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-slate-600">This is already the lowest price nearby for this salt.</p>
      )}
      {data.marketBrands?.length > 0 && (
        <p className="mt-4 text-xs text-slate-500">
          Other brands of this salt in India: {data.marketBrands.map((brand) => `${brand.name} (₹${brand.price})`).join(", ")}. Ask your pharmacist or doctor before switching.
        </p>
      )}
    </section>
  );
};

export default CheaperOptions;
