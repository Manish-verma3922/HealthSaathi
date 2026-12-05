import { useState } from "react";
import { BadgeCheck, CheckCircle2, MapPin, Phone } from "lucide-react";
import { api } from "../../api/client";
import LocationApproveDialog from "./LocationApproveDialog";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { cleanAddressQuery, formatDate, useAdminData } from "./adminData";
import LicenseLink from "./LicenseLink";
import { confirmDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const hasPin = (lab) => Number.isFinite(lab.latitude) && Number.isFinite(lab.longitude);

const ApproveDialog = ({ lab, token, onDone, onClose }) => {
  const [labAddress, setLabAddress] = useState(lab.labAddress);
  return (
    <LocationApproveDialog
      title={`${lab.isListed ? "Update lab location" : "Approve"} · ${lab.labName}`}
      checklist={<>Registration <strong>{lab.labLicenseNumber}</strong>{lab.nablNumber && <>, NABL <strong>{lab.nablNumber}</strong></>} and the licence document match the lab.</>}
      addressLabel="Address shown to patients"
      address={labAddress}
      onAddressChange={setLabAddress}
      initialPin={hasPin(lab) ? { latitude: lab.latitude, longitude: lab.longitude } : null}
      searchQuery={cleanAddressQuery(lab.labAddress, lab.city, lab.state, lab.pincode)}
      kind="hospital"
      token={token}
      approveLabel={lab.isListed ? "Save location" : "Approve lab"}
      onApprove={async (pin) => {
        const result = await api.post(`/admin/labs/${lab._id}/approve`, { ...pin, labAddress }, { token });
        onDone(result.message);
      }}
      onClose={onClose}
    />
  );
};

const LabsTab = ({ token }) => {
  const [status, setStatus] = useState("pending");
  const { data, error, refresh } = useAdminData(`/admin/labs?status=${status}`, token);
  const [approving, setApproving] = useState(null);
  const [notice, setNotice] = useState({ error: "", message: "" });

  const suspend = async (lab) => {
    if (!(await confirmDialog({ title: `Suspend ${lab.labName}?`, message: "Patients will no longer be able to book it.", confirmLabel: "Suspend" }))) return;
    try {
      const result = await api.patch(`/admin/labs/${lab._id}/suspend`, undefined, { token });
      setNotice({ error: "", message: result.message });
      refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };

  return (
    <div>
      <StatusFilter value={status} onChange={setStatus} options={[["pending", "Pending"], ["approved", "Approved"], ["all", "All"]]} />
      <Notice error={notice.error || error} message={notice.message} />
      {!data ? (
        <LoadingSkeleton label="Loading labs..." />
      ) : data.labs.length === 0 ? (
        <EmptyState>No labs here.</EmptyState>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.labs.map((lab) => (
            <li key={lab._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-950">
                    {lab.labName}
                    {lab.isListed && <CheckCircle2 size={16} className="ml-1.5 inline text-green-600" aria-label="Approved" />}
                    {lab.nablNumber && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                        <BadgeCheck size={12} /> NABL
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-slate-600">{lab.labAddress}, {lab.city}, {lab.state} {lab.pincode}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    Registration <strong>{lab.labLicenseNumber}</strong>
                    {lab.nablNumber && <> · NABL {lab.nablNumber}</>}
                    {lab.gstNumber && <> · GST {lab.gstNumber}</>}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">Pathologist: {lab.pathologistName}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-slate-500">
                    <span>{lab.user?.fullName} · {lab.user?.email}</span>
                    <a href={`tel:${lab.user?.mobile}`} className="inline-flex items-center gap-1 text-violet-700"><Phone size={13} /> {lab.user?.mobile}</a>
                    <span>Registered {formatDate(lab.createdAt)}</span>
                  </p>
                  <LicenseLink profile={lab} token={token} />
                  {hasPin(lab) && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin size={13} /> Pin {lab.latitude.toFixed(4)}, {lab.longitude.toFixed(4)}
                      {!lab.isListed && " · suspended"}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setApproving(lab)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                    {lab.isListed ? "Edit location" : "Verify & approve"}
                  </button>
                  {lab.isListed && (
                    <button type="button" onClick={() => suspend(lab)} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
                      Suspend
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {approving && (
        <ApproveDialog
          lab={approving}
          token={token}
          onClose={() => setApproving(null)}
          onDone={(message) => {
            setApproving(null);
            setNotice({ error: "", message });
            refresh();
          }}
        />
      )}
    </div>
  );
};

export default LabsTab;
