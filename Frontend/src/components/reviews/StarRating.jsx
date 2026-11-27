import { Star } from "lucide-react";

// Read-only stars, e.g. ★★★★☆ 4.2 (18).
export const StarRating = ({ value = 0, count, size = 14, className = "" }) => (
  <span className={`inline-flex items-center gap-1 ${className}`} aria-label={`Rated ${value} out of 5${count !== undefined ? ` from ${count} reviews` : ""}`}>
    <span className="inline-flex" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          className={star <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200"}
        />
      ))}
    </span>
    <span className="text-xs font-semibold text-slate-700">{value ? value.toFixed(1) : "New"}</span>
    {count !== undefined && count > 0 && <span className="text-xs text-slate-500">({count})</span>}
  </span>
);

// Clickable stars for choosing a rating.
export const StarInput = ({ value, onChange, size = 28 }) => (
  <div role="radiogroup" aria-label="Rating" className="flex gap-1">
    {[1, 2, 3, 4, 5].map((star) => (
      <button
        key={star}
        type="button"
        role="radio"
        aria-checked={value === star}
        aria-label={`${star} star${star === 1 ? "" : "s"}`}
        onClick={() => onChange(star)}
        className="rounded p-0.5 transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-amber-300"
      >
        <Star size={size} className={star <= value ? "fill-amber-400 text-amber-400" : "fill-transparent text-slate-300"} />
      </button>
    ))}
  </div>
);

export default StarRating;
