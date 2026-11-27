import { useEffect, useId, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api } from "../../api/client";

const FREQUENCIES = ["1-0-1", "1-1-1", "1-0-0", "0-0-1", "0-1-0", "Once a day", "Twice a day", "Thrice a day", "When needed (SOS)"];
const INSTRUCTIONS = ["After food", "Before food", "Empty stomach", "At bedtime", "With warm water"];
const MAX_ITEMS = 20;

// Row keys only need to be unique on this page (crypto.randomUUID needs https).
let nextRowKey = 0;
const emptyItem = () => ({ key: `row-${(nextRowKey += 1)}`, name: "", dosage: "", frequency: "", durationDays: "", instructions: "" });
const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

// Suggests medicine names from the pharmacy catalogue as the doctor types, so the
// patient can later find the same medicines in nearby pharmacies.
const useMedicineSuggestions = (query) => {
  const [names, setNames] = useState([]);
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api.get(`/medicines?search=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then(({ medicines }) => setNames([...new Set((medicines ?? []).map((medicine) => medicine.name))].slice(0, 8)))
        .catch(() => {});
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  return query.trim().length < 2 ? [] : names;
};

const inputClass = "w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";

/** The doctor's e-prescription and advice, sent when completing a consultation. */
const PrescriptionForm = ({ busy, onSubmit, onCancel }) => {
  const [diagnosis, setDiagnosis] = useState("");
  const [items, setItems] = useState(() => [emptyItem()]);
  const [note, setNote] = useState("");
  const [followUpOn, setFollowUpOn] = useState("");
  const [typing, setTyping] = useState("");
  const [formError, setFormError] = useState("");
  const suggestions = useMedicineSuggestions(typing);
  const listId = `medicine-names-${useId().replace(/:/g, "")}`;

  const update = (key, field, value) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, [field]: value } : item)));
  const remove = (key) => setItems((current) => (current.length === 1 ? [emptyItem()] : current.filter((item) => item.key !== key)));

  const submit = (event) => {
    event.preventDefault();
    const filled = items.filter((item) => [item.name, item.dosage, item.frequency, item.instructions].some((value) => value.trim()));
    if (filled.some((item) => !item.name.trim())) {
      setFormError("Every medicine line needs the medicine name.");
      return;
    }
    setFormError("");
    const hasPrescription = filled.length > 0 || diagnosis.trim() || followUpOn;
    onSubmit({
      note: note.trim(),
      ...(hasPrescription && {
        prescription: {
          diagnosis: diagnosis.trim(),
          followUpOn: followUpOn || undefined,
          items: filled.map(({ name, dosage, frequency, durationDays, instructions }) => ({
            name: name.trim(),
            dosage: dosage.trim(),
            frequency: frequency.trim(),
            durationDays: durationDays === "" ? undefined : Number(durationDays),
            instructions: instructions.trim(),
          })),
        },
      }),
    });
  };

  return (
    <form onSubmit={submit} className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/40 p-4">
      <h3 className="font-bold text-slate-950">Prescription & advice</h3>
      <p className="mt-1 text-xs text-slate-600">
        The patient gets a PDF prescription with your registration number and can order these medicines from a nearby pharmacy.
      </p>

      <label className="mt-4 block text-sm font-medium text-slate-700">
        Diagnosis (optional)
        <input value={diagnosis} maxLength={300} onChange={(event) => setDiagnosis(event.target.value)} className={`mt-1 ${inputClass}`} placeholder="e.g. Viral fever" />
      </label>

      <fieldset className="mt-4">
        <legend className="text-sm font-medium text-slate-700">Medicines</legend>
        <datalist id={listId}>
          {suggestions.map((name) => <option key={name} value={name} />)}
        </datalist>
        <datalist id={`${listId}-frequency`}>
          {FREQUENCIES.map((value) => <option key={value} value={value} />)}
        </datalist>
        <datalist id={`${listId}-instructions`}>
          {INSTRUCTIONS.map((value) => <option key={value} value={value} />)}
        </datalist>
        <ol className="mt-2 space-y-3">
          {items.map((item, index) => (
            <li key={item.key} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-100">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-500">Medicine {index + 1}</span>
                <button type="button" onClick={() => remove(item.key)} aria-label={`Remove medicine ${index + 1}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-6">
                <label className="sm:col-span-3">
                  <span className="sr-only">Medicine name {index + 1}</span>
                  <input
                    value={item.name}
                    maxLength={120}
                    list={listId}
                    onChange={(event) => {
                      update(item.key, "name", event.target.value);
                      setTyping(event.target.value);
                    }}
                    className={inputClass}
                    placeholder="Medicine name & strength, e.g. Paracetamol 650"
                  />
                </label>
                <label className="sm:col-span-3">
                  <span className="sr-only">Dosage {index + 1}</span>
                  <input value={item.dosage} maxLength={60} onChange={(event) => update(item.key, "dosage", event.target.value)} className={inputClass} placeholder="Dosage, e.g. 1 tablet" />
                </label>
                <label className="sm:col-span-2">
                  <span className="sr-only">Frequency {index + 1}</span>
                  <input value={item.frequency} maxLength={60} list={`${listId}-frequency`} onChange={(event) => update(item.key, "frequency", event.target.value)} className={inputClass} placeholder="When, e.g. 1-0-1" />
                </label>
                <label className="sm:col-span-1">
                  <span className="sr-only">Days {index + 1}</span>
                  <input type="number" min={1} max={365} value={item.durationDays} onChange={(event) => update(item.key, "durationDays", event.target.value)} className={inputClass} placeholder="Days" />
                </label>
                <label className="sm:col-span-3">
                  <span className="sr-only">Instructions {index + 1}</span>
                  <input value={item.instructions} maxLength={200} list={`${listId}-instructions`} onChange={(event) => update(item.key, "instructions", event.target.value)} className={inputClass} placeholder="Instructions, e.g. after food" />
                </label>
              </div>
            </li>
          ))}
        </ol>
        {items.length < MAX_ITEMS && (
          <button type="button" onClick={() => setItems((current) => [...current, emptyItem()])} className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-blue-700 hover:bg-blue-50">
            <Plus size={16} /> Add medicine
          </button>
        )}
      </fieldset>

      <label className="mt-4 block text-sm font-medium text-slate-700">
        Advice for the patient (optional)
        <textarea rows={3} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} className={`mt-1 ${inputClass}`} placeholder="Diet, rest, tests to get done…" />
      </label>

      <label className="mt-4 block text-sm font-medium text-slate-700">
        Follow-up date (optional)
        <input type="date" min={todayIst()} value={followUpOn} onChange={(event) => setFollowUpOn(event.target.value)} className={`mt-1 sm:w-56 ${inputClass}`} />
      </label>

      {formError && <p role="alert" className="mt-3 text-sm text-red-700">{formError}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          {busy ? "Saving..." : "Complete & send to patient"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">Cancel</button>
      </div>
    </form>
  );
};

export default PrescriptionForm;
