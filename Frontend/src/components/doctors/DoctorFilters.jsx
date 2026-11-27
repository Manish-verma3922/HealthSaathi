import { RotateCcw } from "lucide-react";
import { experienceOptions, feeOptions } from "./doctorsData";

// A radio input styled as a selectable pill or row.
const Choice = ({ name, checked, onChange, children, variant = "pill" }) => (
  <label
    className={`group relative flex cursor-pointer items-center justify-between gap-2 text-sm transition duration-200 ${
      variant === "row"
        ? `rounded-xl px-3 py-2 ${checked ? "bg-gradient-to-r from-indigo-600 to-blue-600 font-semibold text-white shadow-md shadow-indigo-600/20" : "text-slate-700 hover:bg-indigo-50"}`
        : `rounded-full border px-3.5 py-1.5 ${checked ? "border-transparent bg-gradient-to-r from-indigo-600 to-blue-600 font-semibold text-white shadow-md shadow-indigo-600/20" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"}`
    }`}
  >
    <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
    {children}
  </label>
);

const Group = ({ title, children }) => (
  <fieldset className="border-t border-slate-100 pt-5 first:border-0 first:pt-0">
    <legend className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{title}</legend>
    {children}
  </fieldset>
);

const DoctorFilters = ({
  groupPrefix,
  specializations,
  specialization,
  setSpecialization,
  feeRange,
  setFeeRange,
  experience,
  setExperience,
  onlyOnline,
  setOnlyOnline,
  clearFilters,
}) => (
  <div className="space-y-5">
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-green-50 to-emerald-50 p-3 ring-1 ring-green-100">
      <span className="flex items-center gap-2 text-sm font-semibold text-green-800">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inset-0 rounded-full bg-green-400 animate-ping-slow" />
          <span className="relative h-2.5 w-2.5 rounded-full bg-green-500" />
        </span>
        Online now only
      </span>
      <input
        type="checkbox"
        checked={onlyOnline}
        onChange={(event) => setOnlyOnline(event.target.checked)}
        className="peer sr-only"
      />
      <span className="relative h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-green-500 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" aria-hidden="true" />
    </label>

    <Group title="Specialty">
      <div className="space-y-1">
        <Choice variant="row" name={`${groupPrefix}-specialization`} checked={!specialization} onChange={() => setSpecialization("")}>
          All specialties
        </Choice>
        {specializations.map(({ name, count }) => (
          <Choice key={name} variant="row" name={`${groupPrefix}-specialization`} checked={specialization === name} onChange={() => setSpecialization(name)}>
            <span className="truncate">{name}</span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${specialization === name ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>{count}</span>
          </Choice>
        ))}
      </div>
    </Group>

    <Group title="Consultation fee">
      <div className="flex flex-wrap gap-2">
        {feeOptions.map((option) => (
          <Choice key={option.value || "all-fees"} name={`${groupPrefix}-feeRange`} checked={feeRange === option.value} onChange={() => setFeeRange(option.value)}>
            {option.label}
          </Choice>
        ))}
      </div>
    </Group>

    <Group title="Experience">
      <div className="flex flex-wrap gap-2">
        {experienceOptions.map((option) => (
          <Choice key={option.value || "all-experience"} name={`${groupPrefix}-experience`} checked={experience === option.value} onChange={() => setExperience(option.value)}>
            {option.label}
          </Choice>
        ))}
      </div>
    </Group>

    <button
      type="button"
      onClick={clearFilters}
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
    >
      <RotateCcw size={15} /> Clear all filters
    </button>
  </div>
);

export default DoctorFilters;
