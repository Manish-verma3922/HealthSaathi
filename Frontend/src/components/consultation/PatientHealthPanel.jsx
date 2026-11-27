import { useEffect, useState } from "react";
import { AlertTriangle, FileText, X } from "lucide-react";
import { api } from "../../api/client";
import { openProtectedFile } from "../../utils/openProtectedFile";
import { formatPersonLine, RECORD_LABELS } from "../health/healthText";

const Chips = ({ items, tone = "slate" }) => (
  <div className="mt-1 flex flex-wrap gap-1.5">
    {items.map((item) => (
      <span key={item} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone === "red" ? "bg-red-50 text-red-800 ring-1 ring-red-200" : "bg-slate-100 text-slate-700"}`}>
        {item}
      </span>
    ))}
  </div>
);

// The doctor's view of the patient's health details and reports during a consultation.
const PatientHealthPanel = ({ appointmentId, token, onClose }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/consultations/${appointmentId}/health`, { token, signal: controller.signal })
      .then(setData)
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      });
    return () => controller.abort();
  }, [appointmentId, token]);

  const person = data?.person;
  const open = (record) =>
    openProtectedFile(`/consultations/${appointmentId}/health/records/${record._id}/file`, token).catch((openError) => setError(openError.message));

  return (
    <aside aria-label="Patient health" className="absolute inset-y-0 right-0 z-30 flex w-full max-w-sm flex-col bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="font-bold text-slate-950">Patient health</h2>
        <button type="button" onClick={onClose} aria-label="Close patient health" className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 text-sm">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
        {!data && !error && <p role="status" className="text-slate-500">Loading…</p>}
        {person && (
          <>
            <p className="text-base font-bold text-slate-950">{person.fullName}</p>
            <p className="text-slate-600">{formatPersonLine(person)}</p>
            {person.allergies.length > 0 ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50/60 p-3">
                <p className="flex items-center gap-1.5 font-bold text-red-800"><AlertTriangle size={16} /> Allergies</p>
                <Chips items={person.allergies} tone="red" />
              </div>
            ) : (
              <p className="mt-4 text-slate-500">No allergies recorded.</p>
            )}
            {person.chronicConditions.length > 0 && (
              <div className="mt-4"><p className="font-semibold text-slate-800">Conditions</p><Chips items={person.chronicConditions} /></div>
            )}
            {person.currentMedications.length > 0 && (
              <div className="mt-4"><p className="font-semibold text-slate-800">Current medicines</p><Chips items={person.currentMedications} /></div>
            )}
            <div className="mt-5">
              <p className="font-semibold text-slate-800">Reports ({data.records.length})</p>
              {data.records.length === 0 ? (
                <p className="mt-1 text-slate-500">The patient has not added reports yet.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {data.records.map((record) => (
                    <li key={record._id}>
                      <button type="button" onClick={() => open(record)} className="flex w-full items-start gap-2 rounded-xl border border-slate-200 p-2.5 text-left hover:bg-slate-50">
                        <FileText size={18} className="mt-0.5 shrink-0 text-blue-700" />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-900">{record.title}</span>
                          <span className="text-xs text-slate-500">
                            {RECORD_LABELS[record.category] ?? "Report"}
                            {record.recordDate && ` · ${new Date(record.recordDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {data.labReports?.length > 0 && (
              <div className="mt-5">
                <p className="font-semibold text-slate-800">Lab reports shared by the patient ({data.labReports.length})</p>
                <ul className="mt-2 space-y-2">
                  {data.labReports.map((report) => (
                    <li key={report._id}>
                      <button
                        type="button"
                        onClick={() => openProtectedFile(`/consultations/${appointmentId}/health/lab-reports/${report._id}/file`, token).catch((openError) => setError(openError.message))}
                        className="flex w-full items-start gap-2 rounded-xl border border-violet-200 p-2.5 text-left hover:bg-violet-50"
                      >
                        <FileText size={18} className="mt-0.5 shrink-0 text-violet-700" />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-900">{report.items.map((item) => item.name).join(", ")}</span>
                          <span className="text-xs text-slate-500">
                            {report.lab?.labName} · {new Date(report.report.uploadedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};

export default PatientHealthPanel;
