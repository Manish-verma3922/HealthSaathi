// Shared heading for home sections: a pill eyebrow, a title with a gradient highlight and a subtitle.
const SectionHeading = ({ eyebrow, title, highlight, subtitle, align = "center", dark = false }) => (
  <div className={`${align === "center" ? "mx-auto text-center" : ""} max-w-2xl`}>
    <p className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] ${dark ? "bg-white/10 text-cyan-200 ring-1 ring-white/15" : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dark ? "bg-cyan-300" : "bg-indigo-500"}`} />
      {eyebrow}
    </p>
    <h2 className={`mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl ${dark ? "text-white" : "text-slate-950"}`}>
      {title}{" "}
      {highlight && <span className={dark ? "text-gradient-light" : "text-gradient"}>{highlight}</span>}
    </h2>
    {subtitle && <p className={`mt-4 text-base leading-7 ${dark ? "text-slate-300" : "text-slate-600"}`}>{subtitle}</p>}
  </div>
);

export default SectionHeading;
