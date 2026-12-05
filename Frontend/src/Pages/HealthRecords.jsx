import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CalendarDays, Download, Eye, FileText, HeartPulse, Pencil, Trash2, Upload } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import PrescriptionCard from "../components/prescription/PrescriptionCard";
import ListInput from "../components/health/ListInput";
import { useFamily } from "../components/family/useFamily";
import { BLOOD_GROUPS, RECORD_LABELS, RELATIONS, formatPersonLine } from "../components/health/healthText";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import { openProtectedFile } from "../utils/openProtectedFile";
import { readFileForUpload } from "../utils/readFileForUpload";
import PageHeader from "../components/PageHeader";
import AbhaCard from "../components/abha/AbhaCard";
import { HeartPulse as HeaderIcon } from "lucide-react";
import { confirmDialog } from "../components/ui/dialog.js";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const formatDate = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const fieldClass = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal";

const Section = ({ title, icon: Icon, action, children }) => (
  <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><Icon size={20} className="text-blue-700" /> {title}</h2>
      {action}
    </div>
    <div className="mt-4">{children}</div>
  </section>
);

const ACCESS_TEXT = {
  "health_profile.view": "viewed your health profile and reports list",
  "medical_record.view": "opened one of your reports",
  "prescription.view": "opened a prescription",
  "consultation_file.view": "opened a file you shared in a consultation",
  "lab_report.view": "opened a lab report",
};
const ROLE_TEXT = { doctor: "Doctor", medical_store: "Pharmacy", lab_partner: "Lab", admin: "Health Saathi admin" };

// Everyone (doctors, pharmacies, admins) who opened this patient's health data.
const AccessLog = ({ token }) => {
  const [entries, setEntries] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    if (!isOpen || entries) return undefined;
    const controller = new AbortController();
    api.get("/health-records/access-log", { token, signal: controller.signal })
      .then((result) => setEntries(result.entries))
      .catch((error) => error.name !== "AbortError" && setEntries([]));
    return () => controller.abort();
  }, [isOpen, entries, token]);

  return (
    <Section
      title="Who viewed my data"
      icon={Eye}
      action={<button type="button" onClick={() => setIsOpen((value) => !value)} className="text-sm font-semibold text-blue-700">{isOpen ? "Hide" : "Show"}</button>}
    >
      {!isOpen ? (
        <p className="text-sm text-slate-500">Every time a doctor, pharmacy or admin opens your health data, it is recorded here.</p>
      ) : entries === null ? (
        <LoadingSkeleton label="Loading…" />
      ) : entries.length === 0 ? (
        <p className="text-sm text-slate-500">Nobody else has opened your health data yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm">
          {entries.map((entry) => (
            <li key={entry._id} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="text-slate-800"><strong>{entry.by.name}</strong> ({ROLE_TEXT[entry.by.role] ?? entry.by.role}) {ACCESS_TEXT[entry.action] ?? "opened your data"}</span>
              <span className="text-slate-500">{new Date(entry.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
};

// Blood group, measurements, allergies, conditions, medicines and (for the account holder) the emergency contact.
const HealthProfileForm = ({ person, onSave, onCancel, busy }) => {
  const [values, setValues] = useState({
    bloodGroup: person.bloodGroup || "",
    heightCm: person.heightCm ?? "",
    weightKg: person.weightKg ?? "",
    allergies: person.allergies,
    chronicConditions: person.chronicConditions,
    currentMedications: person.currentMedications,
    emergencyContact: person.emergencyContact,
  });
  const set = (field) => (value) => setValues((current) => ({ ...current, [field]: value }));
  const setContact = (field) => (event) =>
    setValues((current) => ({ ...current, emergencyContact: { ...current.emergencyContact, [field]: event.target.value } }));

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        // Only the account holder has an emergency contact.
        const body = { ...values };
        if (person.relation !== "self") delete body.emergencyContact;
        onSave(body);
      }}
      className="space-y-5"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm font-semibold text-slate-700">
          Blood group
          <select value={values.bloodGroup} onChange={(event) => set("bloodGroup")(event.target.value)} className={fieldClass}>
            <option value="">Unknown</option>
            {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Height (cm)
          <input type="number" min={30} max={250} value={values.heightCm} onChange={(event) => set("heightCm")(event.target.value)} className={fieldClass} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Weight (kg)
          <input type="number" min={1} max={400} step="0.1" value={values.weightKg} onChange={(event) => set("weightKg")(event.target.value)} className={fieldClass} />
        </label>
      </div>
      <ListInput label="Allergies" tone="red" values={values.allergies} onChange={set("allergies")} placeholder="e.g. Penicillin, peanuts" />
      <ListInput label="Long-term conditions" values={values.chronicConditions} onChange={set("chronicConditions")} placeholder="e.g. Diabetes, asthma" />
      <ListInput label="Medicines taken regularly" values={values.currentMedications} onChange={set("currentMedications")} placeholder="e.g. Metformin 500" max={30} />
      {person.relation === "self" && (
        <fieldset>
          <legend className="text-sm font-semibold text-slate-700">Emergency contact</legend>
          <div className="mt-1 grid gap-3 sm:grid-cols-3">
            <input aria-label="Emergency contact name" value={values.emergencyContact?.name ?? ""} onChange={setContact("name")} placeholder="Name" className={fieldClass} />
            <input aria-label="Emergency contact phone" inputMode="numeric" value={values.emergencyContact?.phone ?? ""} onChange={setContact("phone")} placeholder="10-digit phone" className={fieldClass} />
            <input aria-label="Emergency contact relation" value={values.emergencyContact?.relation ?? ""} onChange={setContact("relation")} placeholder="Relation" className={fieldClass} />
          </div>
        </fieldset>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60">{busy ? "Saving..." : "Save health details"}</button>
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold">Cancel</button>
      </div>
    </form>
  );
};

const UploadForm = ({ onUpload, busy }) => {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("lab_report");
  const [recordDate, setRecordDate] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setError("");
        if (!file) {
          setError("Choose a PDF or photo of the report.");
          return;
        }
        try {
          const prepared = await readFileForUpload(file);
          const ok = await onUpload({ ...prepared, title: title.trim(), category, recordDate: recordDate || undefined });
          if (ok) {
            setTitle("");
            setRecordDate("");
            setFile(null);
            event.target.reset();
          }
        } catch (fileError) {
          setError(fileError.message);
        }
      }}
      className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2"
    >
      <label className="block text-sm font-semibold text-slate-700">
        Title
        <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Blood sugar test" className={fieldClass} />
      </label>
      <label className="block text-sm font-semibold text-slate-700">
        Type
        <select value={category} onChange={(event) => setCategory(event.target.value)} className={fieldClass}>
          {Object.entries(RECORD_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold text-slate-700">
        Report date
        <input type="date" max={new Date().toISOString().slice(0, 10)} value={recordDate} onChange={(event) => setRecordDate(event.target.value)} className={fieldClass} />
      </label>
      <label className="block text-sm font-semibold text-slate-700">
        File (PDF, JPG or PNG, up to 5 MB)
        <input type="file" accept=".pdf,image/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm" />
      </label>
      {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2">
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60">
          <Upload size={16} /> {busy ? "Uploading..." : "Upload report"}
        </button>
      </div>
    </form>
  );
};

const HealthRecords = () => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const [searchParams, setSearchParams] = useSearchParams();
  const memberId = searchParams.get("member") ?? "";
  const { members } = useFamily(token, isPatient);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback((signal) =>
    api.get(`/health-records${memberId ? `?member=${memberId}` : ""}`, { token, signal })
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      }), [memberId, token]);

  useEffect(() => {
    if (!isPatient) return undefined;
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [isPatient, load]);

  const choosePerson = (id) => {
    setData(null);
    setIsEditing(false);
    setMessage("");
    setSearchParams(id ? { member: id } : {});
  };

  const run = async (action) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await action();
      if (result?.message) setMessage(result.message);
      await load();
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = (values) => run(async () => {
    const result = await api.patch("/health-records/profile", { ...values, member: memberId || undefined }, { token });
    setIsEditing(false);
    return result;
  });
  const upload = (body) => run(() => api.post("/health-records/records", { ...body, member: memberId || undefined }, { token }));
  const removeRecord = async (record) => {
    if (await confirmDialog({ title: `Delete "${record.title}"?`, message: "This report will be removed from your health records.", confirmLabel: "Delete" })) run(() => api.delete(`/health-records/records/${record._id}`, { token }));
  };
  const open = (path) => openProtectedFile(path, token).catch((openError) => setError(openError.message));

  const person = data?.person;
  const people = [{ _id: "", fullName: "Myself" }, ...members];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        {!isPatient ? (
          <SignInRequired title="Sign in to see your health records" message="Your consultations, prescriptions, reports and health details in one place." />
        ) : (
          <>
            <PageHeader
              icon={HeaderIcon}
              tone="pink"
              eyebrow="My account"
              title="Health records"
              subtitle="Doctors you consult can see these details and reports during the consultation."
            />

            <AbhaCard token={token} />

            <div role="tablist" aria-label="Family members" className="mt-6 flex gap-2 overflow-x-auto pb-1">
              {people.map((item) => (
                <button
                  key={item._id || "self"}
                  type="button"
                  role="tab"
                  aria-selected={memberId === item._id}
                  onClick={() => choosePerson(item._id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${memberId === item._id ? "bg-blue-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}
                >
                  {item.fullName}{item.relation ? ` · ${RELATIONS[item.relation]}` : ""}
                </button>
              ))}
              <Link to="/family" className="shrink-0 rounded-full px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">+ Family</Link>
            </div>

            {message && <p role="status" className="mt-6 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">{message}</p>}
            {error && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">{error}</p>}

            {!data ? (
              !error && <LoadingSkeleton label="Loading health records…" />
            ) : (
              <div className="mt-6 space-y-6">
                <Section
                  title="Health profile"
                  icon={HeartPulse}
                  action={!isEditing && (
                    <button type="button" onClick={() => setIsEditing(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                      <Pencil size={15} /> Edit
                    </button>
                  )}
                >
                  {isEditing ? (
                    <HealthProfileForm person={person} busy={busy} onSave={saveProfile} onCancel={() => setIsEditing(false)} />
                  ) : (
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <p className="text-xl font-bold text-slate-950">{person.fullName}</p>
                        <p className="mt-1 text-sm text-slate-600">{formatPersonLine(person) || "Add blood group, height and weight."}</p>
                        {person.emergencyContact?.name && (
                          <p className="mt-3 text-sm text-slate-700">
                            Emergency: <strong>{person.emergencyContact.name}</strong>
                            {person.emergencyContact.relation && ` (${person.emergencyContact.relation})`} · {person.emergencyContact.phone}
                          </p>
                        )}
                      </div>
                      <div className="space-y-3 text-sm">
                        <div className={`rounded-xl p-3 ${person.allergies.length ? "bg-red-50 text-red-900" : "bg-slate-50 text-slate-600"}`}>
                          <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle size={15} /> Allergies</p>
                          <p className="mt-0.5">{person.allergies.join(", ") || "None recorded"}</p>
                        </div>
                        <p><strong className="text-slate-800">Conditions:</strong> <span className="text-slate-600">{person.chronicConditions.join(", ") || "None recorded"}</span></p>
                        <p><strong className="text-slate-800">Regular medicines:</strong> <span className="text-slate-600">{person.currentMedications.join(", ") || "None recorded"}</span></p>
                      </div>
                    </div>
                  )}
                </Section>

                <Section title={`Reports (${data.records.length})`} icon={FileText}>
                  <UploadForm onUpload={upload} busy={busy} />
                  {data.records.length > 0 && (
                    <ul className="mt-4 divide-y divide-slate-100">
                      {data.records.map((record) => (
                        <li key={record._id} className="flex flex-wrap items-center gap-3 py-3">
                          <FileText size={20} className="shrink-0 text-blue-700" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-slate-900">{record.title}</p>
                            <p className="text-xs text-slate-500">
                              {RECORD_LABELS[record.category]} · {formatDate(record.recordDate || record.createdAt)}
                            </p>
                          </div>
                          <button type="button" onClick={() => open(`/health-records/records/${record._id}/file`)} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-blue-700 hover:bg-blue-50">
                            <Download size={15} /> Open
                          </button>
                          <button type="button" aria-label={`Delete ${record.title}`} onClick={() => removeRecord(record)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700">
                            <Trash2 size={15} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {data.uploadedPrescriptions.length > 0 && (
                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <p className="text-sm font-semibold text-slate-700">Prescriptions you uploaded for orders</p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {data.uploadedPrescriptions.map((item) => (
                          <li key={item._id}>
                            <button type="button" onClick={() => open(`/prescriptions/${item._id}/file`)} className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                              {item.fileName} · {formatDate(item.createdAt)}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Section>

                <Section title={`Consultations (${data.consultations.length})`} icon={CalendarDays}>
                  {data.consultations.length === 0 ? (
                    <p className="text-sm text-slate-500">No consultations yet. <Link to="/doctors" className="font-semibold text-blue-700">Find a doctor</Link></p>
                  ) : (
                    <ol className="relative space-y-5 border-l-2 border-blue-100 pl-5">
                      {data.consultations.map((visit) => (
                        <li key={visit._id} className="relative">
                          <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-blue-600 ring-4 ring-blue-50" />
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{formatDate(visit.completedAt || visit.scheduledAt)}</p>
                          <p className="font-bold text-slate-950">{visit.doctor?.name ?? "Doctor"} <span className="font-normal text-slate-500">· {visit.doctor?.specialization}</span></p>
                          {visit.patientNote && <p className="mt-1 text-sm text-slate-600">Reason: {visit.patientNote}</p>}
                          {visit.status === "confirmed" && <p className="mt-1 text-sm text-blue-700">Upcoming</p>}
                          {visit.ePrescription?.issuedAt ? (
                            <PrescriptionCard appointment={visit} token={token} orderLink={`/prescriptions/${visit._id}/order`} />
                          ) : (
                            visit.doctorNote && <p className="mt-2 rounded-lg bg-green-50 p-3 text-sm text-green-900">Advice: {visit.doctorNote}</p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </Section>
                <AccessLog token={token} />
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default HealthRecords;
