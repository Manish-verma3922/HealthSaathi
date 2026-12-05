import { useEffect, useState } from "react";
import { BadgeCheck, Building2, ExternalLink, MapPin, Phone, Siren } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";

// Official PM-JAY tools (run by the National Health Authority).
const OFFICIAL_LINKS = [
  ["Check if your family is eligible", "https://beneficiary.nha.gov.in/"],
  ["Find every empanelled hospital (official list)", "https://hospitals.pmjay.gov.in/"],
  ["Create your ABHA health ID", "https://abha.abdm.gov.in/"],
];

// Hospitals near the visitor that accept the Ayushman Bharat (PM-JAY) card.
const AyushmanHospitals = () => {
  const { location, openLocationPicker } = useLocation();
  const [filters, setFilters] = useState({ ayushman: true, emergency: false, search: "" });
  const [query, setQuery] = useState("");
  const [result, setResult] = useState({ loading: true, hospitals: [], error: "" });

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (filters.ayushman) params.set("ayushman", "true");
    if (filters.emergency) params.set("emergency", "true");
    if (query) params.set("search", query);
    if (location) {
      params.set("latitude", location.latitude);
      params.set("longitude", location.longitude);
    }
    api.get(`/hospitals?${params}`, { signal: controller.signal })
      .then((data) => setResult({ loading: false, hospitals: data.hospitals ?? [], error: "" }))
      .catch((error) => {
        if (error.name !== "AbortError") setResult({ loading: false, hospitals: [], error: error.message });
      });
    return () => controller.abort();
  }, [filters.ayushman, filters.emergency, query, location]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader icon={Building2} tone="amber" eyebrow="Ayushman Bharat · PM-JAY" title="Hospitals that accept the Ayushman card" subtitle="Free treatment up to ₹5 lakh a year per family at empanelled hospitals. Carry your Ayushman card and Aadhaar." />

        <section className="mt-6 grid gap-3 sm:grid-cols-3">
          {OFFICIAL_LINKS.map(([label, href]) => (
            <a key={href} href={href} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-white p-4 text-sm font-semibold text-amber-900 shadow-sm hover:bg-amber-50">
              {label} <ExternalLink size={15} />
            </a>
          ))}
        </section>

        <form onSubmit={(event) => { event.preventDefault(); setQuery(filters.search.trim()); }} className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <input value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} placeholder="Search by hospital, city, pincode or specialty" aria-label="Search hospitals" className="min-w-56 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Search</button>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={filters.ayushman} onChange={(e) => setFilters({ ...filters, ayushman: e.target.checked })} className="h-4 w-4 accent-amber-600" /> Ayushman card only</label>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={filters.emergency} onChange={(e) => setFilters({ ...filters, emergency: e.target.checked })} className="h-4 w-4 accent-red-600" /> 24×7 emergency</label>
          <button type="button" onClick={openLocationPicker} className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700"><MapPin size={14} /> {location ? "Nearest first" : "Use my location"}</button>
        </form>

        {result.error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">{result.error}</p>}
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {result.hospitals.map((hospital) => (
            <li key={hospital._id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-bold text-slate-950">{hospital.name}</h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">{hospital.type}</span>
              </div>
              <p className="mt-1 text-sm text-slate-600">{hospital.address}, {hospital.city}{hospital.pincode && ` ${hospital.pincode}`}{hospital.distance !== null && ` · ${hospital.distance} km`}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                {hospital.acceptsAyushman && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800"><BadgeCheck size={12} /> Ayushman card accepted</span>}
                {hospital.emergency24x7 && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-red-700"><Siren size={12} /> 24×7 emergency</span>}
                {hospital.specialties.slice(0, 5).map((item) => <span key={item} className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{item}</span>)}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {hospital.phone && <a href={`tel:${hospital.phone}`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800"><Phone size={14} /> Call</a>}
                {Number.isFinite(hospital.latitude) && (
                  <a href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800"><MapPin size={14} /> Directions</a>
                )}
              </div>
            </li>
          ))}
        </ul>
        {!result.loading && result.hospitals.length === 0 && !result.error && (
          <p className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
            No hospitals listed here yet for this search. Use the official PM-JAY hospital list above to find one near you.
          </p>
        )}
        <p className="mt-8 text-xs text-slate-500">Hospital details are checked by our team; always confirm Ayushman acceptance with the hospital's Ayushman Mitra desk before admission.</p>
      </main>
    </div>
  );
};

export default AyushmanHospitals;
