// Optional details asked before the first message: who the advice is for.
const pill = (active) => `rounded-full px-4 py-1.5 text-sm font-medium transition ${
  active ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300"
}`;

const GENDERS = [["female", "Mahila"], ["male", "Purush"], ["other", "Anya"]];

const PatientDetails = ({ value, onChange, signedIn }) => {
  const set = (patch) => onChange({ ...value, ...patch });
  return (
    <fieldset className="rounded-3xl border border-slate-200 bg-white/80 p-4 shadow-sm backdrop-blur">
      <legend className="sr-only">Who is this for?</legend>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-semibold text-slate-800">Kiske liye?</span>
        {[[true, "Mere liye"], [false, "Kisi aur ke liye"]].map(([forSelf, label]) => (
          <button key={label} type="button" aria-pressed={value.forSelf === forSelf} onClick={() => set({ forSelf })} className={pill(value.forSelf === forSelf)}>
            {label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Umar
          <input
            type="number"
            min={0}
            max={120}
            aria-label="Age"
            value={value.age ?? ""}
            onChange={(event) => set({ age: event.target.value === "" ? undefined : Number(event.target.value) })}
            className="w-20 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm"
            placeholder="saal"
          />
        </label>
        <span className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />
        {GENDERS.map(([gender, label]) => (
          <button
            key={gender}
            type="button"
            aria-pressed={value.gender === gender}
            onClick={() => set({ gender: value.gender === gender ? "" : gender, pregnant: gender === "female" ? value.pregnant : false })}
            className={pill(value.gender === gender)}
          >
            {label}
          </button>
        ))}
        {value.gender === "female" && (
          <button type="button" aria-pressed={Boolean(value.pregnant)} onClick={() => set({ pregnant: !value.pregnant })} className={pill(Boolean(value.pregnant))}>
            Pregnant hain
          </button>
        )}
      </div>

      {signedIn && value.forSelf && (
        <p className="mt-3 text-xs text-slate-500">Aapki health profile (umar, allergy, bimari, dawaiyan) se salah aur surakshit hogi.</p>
      )}
    </fieldset>
  );
};

export default PatientDetails;
