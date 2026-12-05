import { useState } from "react";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const ACTION_TEXT = {
  "health_profile.view": "viewed health profile",
  "medical_record.view": "opened a report",
  "prescription.view": "opened a prescription",
  "consultation_file.view": "opened a consultation file",
  "lab_report.view": "opened a lab report",
  "license.view": "checked a licence",
  "user.view": "viewed user details",
};
const ROLE_TEXT = { doctor: "Doctor", medical_store: "Pharmacy", lab_partner: "Lab", admin: "Admin", patient: "Patient" };

// Audit trail: who opened whose health data. Filter by role of the person who opened it.
const AccessLogsTab = ({ token }) => {
  const [role, setRole] = useState("all");
  const { data, error } = useAdminData("/admin/access-logs", token);
  const entries = (data?.entries ?? []).filter((entry) => role === "all" || entry.actorRole === role);

  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">Last 200 times someone opened a patient's health data or a partner's licence. Entries are kept for one year.</p>
      <StatusFilter value={role} onChange={setRole} options={[["all", "All"], ["doctor", "Doctors"], ["medical_store", "Pharmacies"], ["lab_partner", "Labs"], ["admin", "Admins"]]} />
      <Notice error={error} />
      {!data ? <LoadingSkeleton label="Loading access log..." /> : entries.length === 0 ? (
        <EmptyState>No entries here.</EmptyState>
      ) : (
        <>
        {/* Phones: one card per entry. */}
        <ul className="mt-4 space-y-3 md:hidden">
          {entries.map((entry) => (
            <li key={entry._id} className="rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
              <p className="text-xs text-slate-500">{formatDate(entry.createdAt)} · <span className="font-mono">{entry.ip || "—"}</span></p>
              <p className="mt-1 text-slate-700">
                <strong className="text-slate-900">{entry.actor?.fullName ?? "Deleted user"}</strong>{" "}
                <span className="text-xs text-slate-500">({ROLE_TEXT[entry.actorRole] ?? entry.actorRole})</span>
              </p>
              <p className="mt-1 text-slate-700">{ACTION_TEXT[entry.action] ?? entry.action}: <strong className="text-slate-900">{entry.subject?.fullName ?? "Deleted user"}</strong></p>
            </li>
          ))}
        </ul>
        <div className="mt-4 hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Opened by</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Whose data</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <tr key={entry._id}>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(entry.createdAt)}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{entry.actor?.fullName ?? "Deleted user"}</p>
                    <p className="text-xs text-slate-500">{ROLE_TEXT[entry.actorRole] ?? entry.actorRole} · {entry.actor?.email}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{ACTION_TEXT[entry.action] ?? entry.action}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{entry.subject?.fullName ?? "Deleted user"}</p>
                    <p className="text-xs text-slate-500">{entry.subject?.email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{entry.ip || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
};

export default AccessLogsTab;
