import { useState } from "react";
import { createPortal } from "react-dom";
import { Package, Plus } from "lucide-react";
import { api } from "../../api/client";
import { EmptyState, Notice } from "./shared";
import { useAdminData } from "./adminData";
import { CATEGORY_LABELS, SAMPLE_LABELS, formatReportTime } from "../lab/labLabels";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const blankTest = {
  name: "",
  aliases: "",
  category: "blood",
  sampleType: "blood",
  description: "",
  preparation: "",
  fastingRequired: false,
  fastingHours: 0,
  reportTimeHours: 24,
  isPackage: false,
  includes: [],
};

const toForm = (test) => ({
  ...blankTest,
  ...test,
  aliases: (test.aliases ?? []).join(", "),
  includes: (test.includes ?? []).map((item) => String(item._id ?? item)),
});

const inputClass = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm";

const TestDialog = ({ test, singles, categories, sampleTypes, token, onDone, onClose }) => {
  const [form, setForm] = useState(() => (test ? toForm(test) : blankTest));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const save = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    const body = {
      name: form.name,
      aliases: form.aliases,
      category: form.category,
      sampleType: form.sampleType,
      description: form.description,
      preparation: form.preparation,
      fastingRequired: form.fastingRequired,
      fastingHours: form.fastingRequired ? Number(form.fastingHours) : 0,
      reportTimeHours: Number(form.reportTimeHours),
      isPackage: form.isPackage,
      includes: form.isPackage ? form.includes : [],
    };
    try {
      const result = test
        ? await api.patch(`/admin/lab-tests/${test._id}`, body, { token })
        : await api.post("/admin/lab-tests", body, { token });
      onDone(result.message);
    } catch (requestError) {
      setError(requestError.message);
      setIsSaving(false);
    }
  };

  const toggleInclude = (id) =>
    set("includes", form.includes.includes(id) ? form.includes.filter((item) => item !== id) : [...form.includes, id]);

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/40 px-4 py-8" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-test-title"
        onSubmit={save}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="lab-test-title" className="text-lg font-bold text-slate-950">{test ? `Edit · ${test.name}` : "Add a test or package"}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Name
            <input required value={form.name} onChange={(event) => set("name", event.target.value)} className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Other names patients search for (comma separated)
            <input value={form.aliases} onChange={(event) => set("aliases", event.target.value)} placeholder="e.g. CBC, Hemogram" className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Category
            <select value={form.category} onChange={(event) => set("category", event.target.value)} className={inputClass}>
              {categories.map((id) => <option key={id} value={id}>{CATEGORY_LABELS[id] ?? id}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Sample
            <select value={form.sampleType} onChange={(event) => set("sampleType", event.target.value)} className={inputClass}>
              {sampleTypes.map((id) => <option key={id} value={id}>{SAMPLE_LABELS[id] ?? id}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Usual report time (hours)
            <input type="number" min="1" max="720" required value={form.reportTimeHours} onChange={(event) => set("reportTimeHours", event.target.value)} className={inputClass} />
          </label>
          <div className="text-sm font-medium text-slate-700">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.fastingRequired} onChange={(event) => set("fastingRequired", event.target.checked)} />
              Fasting required
            </label>
            {form.fastingRequired && (
              <label className="mt-2 block">
                Fasting hours
                <input type="number" min="0" max="24" value={form.fastingHours} onChange={(event) => set("fastingHours", event.target.value)} className={inputClass} />
              </label>
            )}
          </div>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Description for patients
            <textarea rows="3" value={form.description} onChange={(event) => set("description", event.target.value)} className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            How to prepare
            <textarea rows="2" value={form.preparation} onChange={(event) => set("preparation", event.target.value)} className={inputClass} />
          </label>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 sm:col-span-2">
            <input type="checkbox" checked={form.isPackage} onChange={(event) => set("isPackage", event.target.checked)} />
            This is a package of several tests
          </label>
          {form.isPackage && (
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-medium text-slate-700">Tests in this package ({form.includes.length})</legend>
              <div className="mt-2 grid max-h-56 gap-1.5 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
                {singles.filter((single) => single._id !== test?._id).map((single) => (
                  <label key={single._id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={form.includes.includes(single._id)} onChange={() => toggleInclude(single._id)} />
                    {single.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold">Cancel</button>
          <button type="submit" disabled={isSaving} className="rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-50">
            {isSaving ? "Saving..." : test ? "Save changes" : "Add to catalogue"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
};

const LabTestsTab = ({ token }) => {
  const { data, error, refresh } = useAdminData("/admin/lab-tests", token);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [isImporting, setIsImporting] = useState(false);

  const run = async (action) => {
    try {
      const result = await action();
      setNotice({ error: "", message: result.message });
      refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };

  const importStarter = async () => {
    setIsImporting(true);
    await run(() => api.post("/admin/lab-tests/import-starter", undefined, { token }));
    setIsImporting(false);
  };

  const tests = data?.tests ?? [];
  const singles = tests.filter((test) => !test.isPackage);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          The tests and packages patients can book. Each lab sets its own price for them.
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={importStarter} disabled={isImporting} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            {isImporting ? "Importing..." : "Import common tests"}
          </button>
          <button type="button" onClick={() => setEditing("new")} className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800">
            <Plus size={16} /> Add test
          </button>
        </div>
      </div>
      <Notice error={notice.error || error} message={notice.message} />
      {!data ? (
        <LoadingSkeleton label="Loading tests..." />
      ) : tests.length === 0 ? (
        <EmptyState>No tests yet. Use “Import common tests” to add CBC, thyroid, sugar, full body checkup and more.</EmptyState>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {tests.map((test) => (
            <li key={test._id} className={`flex flex-wrap items-center justify-between gap-3 p-4 ${test.isActive ? "" : "bg-slate-50"}`}>
              <div className="min-w-0">
                <p className={`font-semibold ${test.isActive ? "text-slate-950" : "text-slate-500"}`}>
                  {test.isPackage && <Package size={15} className="mr-1.5 inline text-violet-600" aria-label="Package" />}
                  {test.name}
                  {!test.isActive && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">Hidden</span>}
                </p>
                <p className="text-xs text-slate-500">
                  {CATEGORY_LABELS[test.category] ?? test.category}
                  {" · "}{test.fastingRequired ? `Fasting ${test.fastingHours} hrs` : "No fasting"}
                  {" · "}Report {formatReportTime(test.reportTimeHours)}
                  {test.isPackage && <> · {test.includes.length} tests</>}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(test)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => run(() => api.patch(`/admin/lab-tests/${test._id}`, { isActive: !test.isActive }, { token }))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {test.isActive ? "Hide" : "Show"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && data && (
        <TestDialog
          test={editing === "new" ? null : editing}
          singles={singles}
          categories={data.categories}
          sampleTypes={data.sampleTypes}
          token={token}
          onClose={() => setEditing(null)}
          onDone={(message) => {
            setEditing(null);
            setNotice({ error: "", message });
            refresh();
          }}
        />
      )}
    </div>
  );
};

export default LabTestsTab;
