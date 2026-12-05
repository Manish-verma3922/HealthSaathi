// The banner at the top of inner pages: same look as the home hero, smaller.
// tone picks the accent so each area of the app has its own colour.
const tones = {
  indigo: { glow: "from-indigo-600/60 via-blue-600/40 to-cyan-500/30", icon: "from-indigo-500 to-cyan-400", blobA: "bg-indigo-500/40", blobB: "bg-cyan-400/30" },
  emerald: { glow: "from-emerald-600/55 via-teal-600/40 to-cyan-500/30", icon: "from-emerald-400 to-teal-500", blobA: "bg-emerald-500/40", blobB: "bg-cyan-400/30" },
  pink: { glow: "from-pink-600/50 via-fuchsia-600/35 to-indigo-600/40", icon: "from-pink-500 to-fuchsia-500", blobA: "bg-pink-500/40", blobB: "bg-indigo-400/30" },
  amber: { glow: "from-amber-500/50 via-orange-600/35 to-rose-600/35", icon: "from-amber-400 to-orange-500", blobA: "bg-amber-500/40", blobB: "bg-rose-400/30" },
  violet: { glow: "from-violet-600/55 via-indigo-600/40 to-slate-700/40", icon: "from-violet-500 to-indigo-500", blobA: "bg-violet-500/40", blobB: "bg-indigo-400/30" },
  red: { glow: "from-red-600/55 via-rose-600/40 to-pink-600/30", icon: "from-red-500 to-rose-500", blobA: "bg-red-500/40", blobB: "bg-pink-400/30" },
};

const PageHeader = ({ eyebrow, title, subtitle, icon: Icon, actions, tone = "indigo", children, className = "", compact = false }) => {
  const theme = tones[tone] ?? tones.indigo;
  return (
    <header className={`relative isolate overflow-hidden rounded-3xl bg-slate-950 text-white shadow-xl shadow-slate-900/10 ${compact ? "px-6 py-5 sm:px-8" : "px-6 py-8 sm:px-10 sm:py-10"} ${className}`}>
      <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
      <div className={`absolute inset-0 -z-10 bg-gradient-to-br ${theme.glow}`} aria-hidden="true" />
      <div className={`absolute -left-16 -top-20 -z-10 h-64 w-64 rounded-full ${theme.blobA} blur-3xl animate-blob`} aria-hidden="true" />
      <div className={`absolute -bottom-24 right-0 -z-10 h-72 w-72 rounded-full ${theme.blobB} blur-3xl animate-blob [animation-delay:-6s]`} aria-hidden="true" />

      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex min-w-0 items-start gap-4 animate-fade-up">
          {Icon && (
            <span className={`hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.icon} shadow-lg sm:flex`}>
              <Icon size={26} />
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">{eyebrow}</p>}
            <h1 className={`mt-1.5 font-extrabold tracking-tight ${compact ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"}`}>{title}</h1>
            {subtitle && <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75 sm:text-base">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3 animate-fade-up [animation-delay:120ms]">{actions}</div>}
      </div>
      {children && <div className="mt-6 animate-fade-up [animation-delay:180ms]">{children}</div>}
    </header>
  );
};

// A button styled for the dark header.
export const HeaderButton = ({ as: Tag = "button", className = "", ...props }) => (
  <Tag
    {...(Tag === "button" && { type: "button" })}
    {...props}
    className={`inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:-translate-y-0.5 ${className}`}
  />
);

export default PageHeader;
