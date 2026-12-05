import { useState } from "react";
import { api } from "../../api/client";
import { EmptyState, Intro, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// Blood requests posted by patients and families, to watch for misuse, and donors by group.
const BloodTab = ({ token }) => {
  const [status, setStatus] = useState("open");
  const { data, error, refresh } = useAdminData(`/admin/blood-requests?status=${status}`, token);
  const [notice, setNotice] = useState({ error: "", message: "" });
  const close = async (request) => {
    try {
      const result = await api.patch(`/blood/requests/${request._id}`, { status: "cancelled" }, { token });
      setNotice({ error: "", message: result.message });
      refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };
  return (
    <div>
      <Intro>Donors are told about requests within 25 km that their blood group can serve. Close a request that looks fake or misused.</Intro>
      {data && (
        <div className="mb-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {GROUPS.map((group) => (
            <div key={group} className="rounded-xl bg-white p-2 text-center shadow-sm ring-1 ring-slate-200">
              <p className="text-sm font-black text-red-700">{group}</p>
              <p className="text-xs text-slate-600">{data.donorsByGroup[group] ?? 0} donors</p>
            </div>
          ))}
        </div>
      )}
      <StatusFilter value={status} onChange={setStatus} options={[["open", "Open"], ["fulfilled", "Fulfilled"], ["expired", "Expired"], ["cancelled", "Cancelled"]]} />
      <Notice error={notice.error || error} message={notice.message} />
      {!data ? <LoadingSkeleton label="Loading requests..." /> : data.requests.length === 0 ? <EmptyState>No requests here.</EmptyState> : (
        <ul className="mt-4 space-y-3">
          {data.requests.map((request) => (
            <li key={request._id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
              <div>
                <p className="font-bold text-slate-950"><span className="text-red-600">{request.bloodGroup}</span> × {request.units} for {request.patientName} · {request.hospital}, {request.city}</p>
                <p className="text-slate-600">Posted {formatDate(request.createdAt)} by {request.requester?.fullName} ({request.requester?.mobile}) · needed by {formatDate(request.neededBy)}</p>
                <p className="text-slate-600">{request.notifiedDonors} donors told · {request.responses.length} answered</p>
              </div>
              {request.status === "open" && <button type="button" onClick={() => close(request)} className="rounded-xl border border-red-200 px-3 py-1.5 font-semibold text-red-700">Close as misuse</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default BloodTab;
