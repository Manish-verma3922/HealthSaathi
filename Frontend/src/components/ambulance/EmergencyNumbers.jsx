import { Phone } from "lucide-react";

// Always visible on ambulance pages: the government emergency lines work even when
// no Health Saathi ambulance is free or the internet is slow.
const EmergencyNumbers = ({ compact = false, className = "" }) => (
  <section
    aria-label="Emergency numbers"
    className={`rounded-2xl border border-red-200 bg-red-50 ${compact ? "p-3" : "p-4 sm:p-5"} ${className}`}
  >
    {!compact && (
      <p className="text-sm font-semibold text-red-900">
        Life-threatening emergency? Call now. Do not wait for the app.
      </p>
    )}
    <div className={`${compact ? "" : "mt-3"} flex flex-wrap gap-2`}>
      <a href="tel:108" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-extrabold text-white shadow hover:bg-red-700">
        <Phone size={16} /> Call 108 · Ambulance
      </a>
      <a href="tel:112" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-3 text-sm font-extrabold text-red-700 hover:bg-red-100">
        <Phone size={16} /> Call 112 · Emergency
      </a>
    </div>
  </section>
);

export default EmergencyNumbers;
