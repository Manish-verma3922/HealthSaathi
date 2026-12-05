import { useState } from "react";
import { CheckCircle2, MapPin, Phone } from "lucide-react";
import { api } from "../../api/client";
import LocationApproveDialog from "./LocationApproveDialog";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { cleanAddressQuery, formatDate, useAdminData } from "./adminData";
import LicenseLink from "./LicenseLink";
import { confirmDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const ApproveDialog = ({ store, token, onDone, onClose }) => {
  const current = store.pharmacy;
  const [address, setAddress] = useState(current?.address ?? `${store.storeAddress}, ${store.city}`);
  return (
    <LocationApproveDialog
      title={`${current ? "Update store location" : "Approve"} · ${store.storeName}`}
      checklist={<>Drug license <strong>{store.drugLicenseNumber}</strong> and the licence document match the shop.</>}
      addressLabel="Address shown to customers"
      address={address}
      onAddressChange={setAddress}
      initialPin={Number.isFinite(current?.latitude) ? { latitude: current.latitude, longitude: current.longitude } : null}
      searchQuery={cleanAddressQuery(store.storeAddress, store.city, store.state, store.pincode)}
      kind="store"
      token={token}
      approveLabel={current ? "Save location" : "Approve store"}
      onApprove={async (pin) => {
        const result = await api.post(`/admin/stores/${store._id}/approve`, { ...pin, address }, { token });
        onDone(result.message);
      }}
      onClose={onClose}
    />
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
            <li key={store._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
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
                    <a href={`tel:${store.user?.mobile}`} className="inline-flex items-center gap-1 text-violet-700"><Phone size={13} /> {store.user?.mobile}</a>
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
                  <button type="button" onClick={() => setApproving(store)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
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
