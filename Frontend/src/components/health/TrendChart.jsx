// A small line chart for home readings (oldest → newest). `series` is [{ key, label, color }],
// `points` is [{ at, values: { key: number } }]. Optional `band` shades the normal range.
const WIDTH = 640;
const HEIGHT = 220;
const PAD = { left: 40, right: 12, top: 12, bottom: 28 };

const TrendChart = ({ points, series, band, unit = "" }) => {
  if (points.length < 2) {
    return <p className="rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500">Add at least two readings to see the trend.</p>;
  }
  const values = points.flatMap((point) => series.map((line) => point.values[line.key]).filter(Number.isFinite));
  const low = Math.min(...values, band?.[0] ?? Infinity);
  const high = Math.max(...values, band?.[1] ?? -Infinity);
  const span = high - low || 1;
  const min = low - span * 0.1;
  const max = high + span * 0.1;
  const times = points.map((point) => new Date(point.at).getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  const x = (time) => PAD.left + ((time - first) / (last - first || 1)) * (WIDTH - PAD.left - PAD.right);
  const y = (value) => PAD.top + (1 - (value - min) / (max - min)) * (HEIGHT - PAD.top - PAD.bottom);
  const ticks = [min, (min + max) / 2, max].map((value) => Math.round(value));
  const dateLabel = (time) => new Date(time).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

  return (
    <figure>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label={`Trend of ${series.map((line) => line.label).join(" and ")}`}>
        {band && <rect x={PAD.left} y={y(band[1])} width={WIDTH - PAD.left - PAD.right} height={Math.max(0, y(band[0]) - y(band[1]))} className="fill-emerald-100/70" />}
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} className="stroke-slate-200" strokeDasharray="4 4" />
            <text x={PAD.left - 6} y={y(tick) + 4} textAnchor="end" className="fill-slate-400 text-[11px]">{tick}</text>
          </g>
        ))}
        <text x={PAD.left} y={HEIGHT - 8} className="fill-slate-400 text-[11px]">{dateLabel(first)}</text>
        <text x={WIDTH - PAD.right} y={HEIGHT - 8} textAnchor="end" className="fill-slate-400 text-[11px]">{dateLabel(last)}</text>
        {series.map((line) => {
          const linePoints = points.filter((point) => Number.isFinite(point.values[line.key]));
          const path = linePoints.map((point, index) => `${index ? "L" : "M"}${x(new Date(point.at).getTime()).toFixed(1)},${y(point.values[line.key]).toFixed(1)}`).join(" ");
          return (
            <g key={line.key}>
              <path d={path} fill="none" stroke={line.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {linePoints.map((point) => (
                <circle key={`${line.key}-${point.at}`} cx={x(new Date(point.at).getTime())} cy={y(point.values[line.key])} r="3.5" fill="white" stroke={line.color} strokeWidth="2">
                  <title>{`${line.label}: ${point.values[line.key]} ${unit} · ${new Date(point.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
        {series.map((line) => <span key={line.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: line.color }} /> {line.label}</span>)}
        {band && <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded bg-emerald-100" /> Usual range</span>}
      </figcaption>
    </figure>
  );
};

export default TrendChart;
