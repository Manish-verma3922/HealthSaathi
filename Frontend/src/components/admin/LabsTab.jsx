import { useState } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck, CheckCircle2, MapPin, Phone } from "lucide-react";
import { api } from "../../api/client";
import PinPicker from "../map/PinPicker";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import LicenseLink from "./LicenseLink";
import { confirmDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const hasPin = (lab) => Number.isFinite(lab.latitude) && Number.isFinite(lab.longitude);

const ApproveDialog = ({ lab, token, onDone, onClose }) => {
  const [pin, setPin] = useState(hasPin(lab) ? { latitude: lab.latitude, longitude: lab.longitude } : null);
  const [labAddress, setLabAddress] = useState(lab.labAddress);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const approve = async () => {
    setIsSaving(true);
    setError("");
    try {
      const result = await api.post(`/admin/labs/${lab._id}/approve`, { ...pin, labAddress }, { token });
      onDone(result.message);
    } catch (requestError) {
      setError(requestError.message);
      setIsSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/40 px-4 py-8" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="approve-lab-title" onClick={(event) => event.stopPropagation()} className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="approve-lab-title" className="text-lg font-bold text-slate-950">
          {lab.isListed ? "Update lab location" : "Approve"} · {lab.labName}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Check the lab registration <strong>{lab.labLicenseNumber}</strong>
          {lab.nablNumber && <> and NABL certificate <strong>{lab.nablNumber}</strong></>}, then place the pin exactly on the lab.
          Patients can book it only inside a service area.
        </p>
        <label className="mt-4 block text-sm font-medium text-slate-700">
          Address shown to patients
          <input value={labAddress} onChange={(event) => setLabAddress(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </label>
        <div className="mt-4">
          <PinPicker value={pin} onChange={setPin} initialQuery={`${lab.labAddress}, ${lab.city} ${lab.pincode}`} />
        </div>
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold">Cancel</button>
          <button type="button" disabled={!pin || isSaving} onClick={approve} className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-50">
            {isSaving ? "Saving..." : lab.isListed ? "Save location" : "Approve lab"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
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
            <li key={lab._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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
                    <a href={`tel:${lab.user?.mobile}`} className="inline-flex items-center gap-1 text-blue-700"><Phone size={13} /> {lab.user?.mobile}</a>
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
                  <button type="button" onClick={() => setApproving(lab)} className="rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700">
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
