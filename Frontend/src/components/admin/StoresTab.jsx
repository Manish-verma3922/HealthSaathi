import { useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, MapPin, Phone } from "lucide-react";
import { api } from "../../api/client";
import PinPicker from "../map/PinPicker";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import LicenseLink from "./LicenseLink";
import { confirmDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const ApproveDialog = ({ store, token, onDone, onClose }) => {
  const current = store.pharmacy;
  const [pin, setPin] = useState(
    Number.isFinite(current?.latitude) ? { latitude: current.latitude, longitude: current.longitude } : null,
  );
  const [address, setAddress] = useState(current?.address ?? `${store.storeAddress}, ${store.city}`);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const approve = async () => {
    setIsSaving(true);
    setError("");
    try {
      const result = await api.post(`/admin/stores/${store._id}/approve`, { ...pin, address }, { token });
      onDone(result.message);
    } catch (requestError) {
      setError(requestError.message);
      setIsSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/40 px-4 py-8" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="approve-title" onClick={(event) => event.stopPropagation()} className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="approve-title" className="text-lg font-bold text-slate-950">
          {current ? "Update store location" : "Approve"} · {store.storeName}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Check the drug license <strong>{store.drugLicenseNumber}</strong>, then place the pin exactly on the shop.
          Customers see this store only inside a service area.
        </p>
        <label className="mt-4 block text-sm font-medium text-slate-700">
          Address shown to customers
          <input value={address} onChange={(event) => setAddress(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </label>
        <div className="mt-4">
          <PinPicker value={pin} onChange={setPin} initialQuery={`${store.storeAddress}, ${store.city} ${store.pincode}`} />
        </div>
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold">Cancel</button>
          <button type="button" disabled={!pin || isSaving} onClick={approve} className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-50">
            {isSaving ? "Saving..." : current ? "Save location" : "Approve store"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

const StoresTab = ({ token }) => {
  const [status, setStatus] = useState("pending");
  const { data, error, refresh } = useAdminData(`/admin/stores?status=${status}`, token);
  const [approving, setApproving] = useState(null);
  const [notice, setNotice] = useState({ error: "", message: "" });

  const suspend = async (store) => {
    if (!(await confirmDialog({ title: `Suspend ${store.storeName}?`, message: "It will disappear for customers.", confirmLabel: "Suspend" }))) return;
    try {
      const result = await api.patch(`/admin/stores/${store._id}/suspend`, undefined, { token });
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
        <LoadingSkeleton label="Loading stores..." />
      ) : data.stores.length === 0 ? (
        <EmptyState>No stores here.</EmptyState>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.stores.map((store) => (
            <li key={store._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-950">
                    {store.storeName}
                    {store.isListed && <CheckCircle2 size={16} className="ml-1.5 inline text-green-600" />}
                  </p>
                  <p className="text-sm text-slate-600">{store.storeAddress}, {store.city}, {store.state} {store.pincode}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    Drug license <strong>{store.drugLicenseNumber}</strong>
                    {store.gstNumber && <> · GST {store.gstNumber}</>}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-slate-500">
                    <span>{store.user?.fullName} · {store.user?.email}</span>
                    <a href={`tel:${store.user?.mobile}`} className="inline-flex items-center gap-1 text-blue-700"><Phone size={13} /> {store.user?.mobile}</a>
                    <span>Registered {formatDate(store.createdAt)}</span>
                  </p>
                  <LicenseLink profile={store} token={token} />
                  {store.pharmacy && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin size={13} /> Pin {store.pharmacy.latitude?.toFixed(4)}, {store.pharmacy.longitude?.toFixed(4)}
                      {!store.pharmacy.isActive && " · suspended"}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setApproving(store)} className="rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700">
                    {store.isListed ? "Edit location" : "Verify & approve"}
                  </button>
                  {store.isListed && (
                    <button type="button" onClick={() => suspend(store)} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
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
          store={approving}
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

export default StoresTab;
