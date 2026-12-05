import { AlertCircle, CheckCircle2, Inbox } from "lucide-react";

// Segmented filter used by every admin tab. options: [id, label, count?]
export const StatusFilter = ({ value, onChange, options, label = "Filter" }) => (
  <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
    {options.map(([id, text, count]) => {
      const active = value === id;
      return (
        <button
          key={id || "all"}
          type="button"
          aria-pressed={active}
          onClick={() => onChange(id)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition ${
            active ? "bg-violet-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          {text}
          {count > 0 && (
            <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"}`}>{count}</span>
          )}
        </button>
      );
    })}
  </div>
);

// Filters on the left, actions on the right.
export const Toolbar = ({ children, className = "" }) => (
  <div className={`flex flex-wrap items-center justify-between gap-3 ${className}`}>{children}</div>
);

// A short line explaining the section.
export const Intro = ({ children }) => <p className="mb-4 max-w-3xl text-sm leading-6 text-slate-600">{children}</p>;

export const Notice = ({ error, message }) =>
  error || message ? (
    <p
      role={error ? "alert" : "status"}
      className={`mt-4 flex items-start gap-2 rounded-xl p-3 text-sm ring-1 ${error ? "bg-red-50 text-red-800 ring-red-100" : "bg-emerald-50 text-emerald-800 ring-emerald-100"}`}
    >
      {error ? <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> : <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" />}
      <span>{error || message}</span>
    </p>
  ) : null;

export const EmptyState = ({ children }) => (
  <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
      <Inbox size={22} aria-hidden="true" />
    </span>
    <p className="max-w-md text-sm text-slate-600">{children}</p>
  </div>
);
