export const StatusFilter = ({ value, onChange, options }) => (
  <div className="flex flex-wrap gap-2">
    {options.map(([id, label]) => (
      <button
        key={id}
        type="button"
        aria-pressed={value === id}
        onClick={() => onChange(id)}
        className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${value === id ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
      >
        {label}
      </button>
    ))}
  </div>
);

export const Notice = ({ error, message }) =>
  error || message ? (
    <p role={error ? "alert" : "status"} className={`mt-4 rounded-xl p-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"}`}>
      {error || message}
    </p>
  ) : null;

export const EmptyState = ({ children }) => (
  <p className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">{children}</p>
);
