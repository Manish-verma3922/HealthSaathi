// Shimmering placeholders shown while data loads, instead of plain "Loading…" text.
// The label stays for screen readers. Variants: list (rows), cards (grid), chips (slots), block (map/chart).
const Bar = ({ className = "" }) => <span className={`skeleton block rounded-lg ${className}`} />;

const ListRow = () => (
  <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
    <Bar className="h-11 w-11 shrink-0 rounded-xl" />
    <div className="flex-1 space-y-2">
      <Bar className="h-3.5 w-2/5" />
      <Bar className="h-3 w-3/4" />
    </div>
    <Bar className="hidden h-8 w-20 rounded-xl sm:block" />
  </div>
);

const CardTile = () => (
  <div className="space-y-3 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
    <Bar className="h-10 w-10 rounded-2xl" />
    <Bar className="h-3 w-1/3" />
    <Bar className="h-5 w-2/3" />
    <Bar className="h-3 w-1/2" />
  </div>
);

const LoadingSkeleton = ({ label = "Loading…", variant = "list", rows = 3, className = "" }) => (
  <div role="status" aria-live="polite" className={`mt-4 ${className}`}>
    <span className="sr-only">{label}</span>
    {variant === "cards" && (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: rows }, (_, index) => <CardTile key={index} />)}
      </div>
    )}
    {variant === "chips" && (
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: rows }, (_, index) => <Bar key={index} className="h-10 w-20 rounded-xl" />)}
      </div>
    )}
    {variant === "block" && <Bar className="h-72 w-full rounded-2xl" />}
    {variant === "list" && (
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, index) => <ListRow key={index} />)}
      </div>
    )}
  </div>
);

export default LoadingSkeleton;
