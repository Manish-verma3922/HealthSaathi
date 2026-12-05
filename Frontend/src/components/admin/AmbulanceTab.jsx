import { useState } from "react";
import { AlertTriangle, FileText, Phone } from "lucide-react";
import { api, authFetch } from "../../api/client";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import LicenseLink from "./LicenseLink";
import { AMBULANCE_TYPES, DOCUMENT_LABELS, EQUIPMENT_LABELS, STATUS_LABELS, VEHICLE_STATUS_LABELS, rupees } from "../ambulance/ambulanceLabels";
import { confirmDialog, promptDialog } from "../ui/dialog.js";

// Documents need the admin's token, so they are fetched and opened as a local file.
const openDocument = async (vehicleId, documentId, token) => {
  const response = await authFetch(`/admin/ambulance/vehicles/${vehicleId}/documents/${documentId}`, token);
  if (!response.ok) throw new Error("The document could not be opened.");
  const url = URL.createObjectURL(await response.blob());
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

const Providers = ({ token, onNotice }) => {
  const [status, setStatus] = useState("pending");
  const { data, error, refresh } = useAdminData(`/admin/ambulance/providers?status=${status}`, token);
  const setApproval = async (provider, isApproved) => {
    try {
      const result = await api.patch(`/admin/ambulance/providers/${provider._id}/approval`, { isApproved }, { token });
      onNotice({ message: result.message });
      refresh();
    } catch (requestError) {
      onNotice({ error: requestError.message });
    }
  };
  return (
    <section>
      <h3 className="font-bold text-slate-950">Providers</h3>
      <div className="mt-2"><StatusFilter value={status} onChange={setStatus} options={[["pending", "Pending"], ["approved", "Approved"], ["all", "All"]]} /></div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {data && (data.providers.length === 0 ? <EmptyState>No providers here.</EmptyState> : (
        <ul className="mt-3 space-y-2">
          {data.providers.map((provider) => (
            <li key={provider._id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-sm">
                <p className="font-bold text-slate-950">{provider.providerName} <span className="font-normal text-slate-500">· {provider.providerType}</span></p>
                <p className="text-slate-600">{provider.address}, {provider.city} {provider.pincode}{provider.registrationNumber && ` · Reg. ${provider.registrationNumber}`}</p>
                <LicenseLink profile={provider} token={token} />
                <p className="text-slate-500">
                  {provider.user?.fullName} · <a href={`tel:${provider.user?.mobile}`} className="text-violet-700"><Phone size={12} className="inline" /> {provider.user?.mobile}</a>
                  {" · "}{provider.vehicles.approved}/{provider.vehicles.total} ambulances verified
                  {provider.cancelledTrips > 0 && <span className="text-red-700"> · {provider.cancelledTrips} trips dropped</span>}
                </p>
              </div>
              <button type="button" onClick={() => setApproval(provider, !provider.isApproved)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${provider.isApproved ? "border border-red-200 text-red-700" : "bg-emerald-600 text-white"}`}>
                {provider.isApproved ? "Suspend" : "Approve provider"}
              </button>
            </li>
          ))}
        </ul>
      ))}
    </section>
  );
};

const Vehicles = ({ token, onNotice }) => {
  const [status, setStatus] = useState("pending");
  const { data, error, refresh } = useAdminData(`/admin/ambulance/vehicles${status === "all" ? "" : `?status=${status}`}`, token);
  const review = async (vehicle, nextStatus) => {
    let note = "";
    if (nextStatus !== "approved") {
      note = (await promptDialog({ title: `${nextStatus === "rejected" ? "Reject" : "Suspend"} ${vehicle.vehicleNumber}`, message: "Reason (the provider sees this):", confirmLabel: nextStatus === "rejected" ? "Reject" : "Suspend" })) ?? "";
      if (!note) return;
    } else if (!(await confirmDialog({ title: `Approve ${vehicle.vehicleNumber}?`, message: "Have you checked every document for this vehicle and its driver?", confirmLabel: "Approve", tone: "default" }))) {
      return;
    }
    try {
      const result = await api.patch(`/admin/ambulance/vehicles/${vehicle._id}/review`, { status: nextStatus, note }, { token });
      onNotice({ message: result.message });
      refresh();
    } catch (requestError) {
      onNotice({ error: requestError.message });
    }
  };
  return (
    <section>
      <h3 className="font-bold text-slate-950">Ambulances</h3>
      <div className="mt-2"><StatusFilter value={status} onChange={setStatus} options={[["pending", "Pending"], ["approved", "Verified"], ["suspended", "Suspended"], ["all", "All"]]} /></div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {data && (data.vehicles.length === 0 ? <EmptyState>No ambulances here.</EmptyState> : (
        <ul className="mt-3 space-y-3">
          {data.vehicles.map((vehicle) => (
            <li key={vehicle._id} className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-lg font-black text-slate-950">{vehicle.vehicleNumber}</p>
                  <p className="text-slate-600">{AMBULANCE_TYPES[vehicle.type]?.label} · {vehicle.providerProfile?.providerName ?? vehicle.provider?.fullName}
                    {vehicle.providerProfile && !vehicle.providerProfile.isApproved && <span className="text-amber-700"> (provider not approved)</span>}
                  </p>
                  <p className="text-slate-600">Driver {vehicle.driver.name} · {vehicle.driver.mobile} · Licence {vehicle.driver.licenseNumber}</p>
                  {vehicle.equipment.length > 0 && <p className="text-xs text-slate-500">{vehicle.equipment.map((item) => EQUIPMENT_LABELS[item]).join(", ")}</p>}
                  <p className="mt-1 text-xs font-semibold text-slate-500">{VEHICLE_STATUS_LABELS[vehicle.status]}{vehicle.reviewNote && ` · ${vehicle.reviewNote}`}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {vehicle.status !== "approved" && (
                    <button type="button" disabled={vehicle.missingDocuments.length > 0} onClick={() => review(vehicle, "approved")} className="rounded-xl bg-emerald-600 px-3 py-2 font-semibold text-white disabled:opacity-40">Approve</button>
                  )}
                  {vehicle.status === "pending" && <button type="button" onClick={() => review(vehicle, "rejected")} className="rounded-xl border border-red-200 px-3 py-2 font-semibold text-red-700">Reject</button>}
                  {vehicle.status === "approved" && <button type="button" onClick={() => review(vehicle, "suspended")} className="rounded-xl border border-red-200 px-3 py-2 font-semibold text-red-700">Suspend</button>}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {vehicle.documents.map((doc) => (
                  <button key={doc._id} type="button" onClick={() => openDocument(vehicle._id, doc._id, token).catch((openError) => onNotice({ error: openError.message }))} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                    <FileText size={12} /> {DOCUMENT_LABELS[doc.kind]}
                  </button>
                ))}
                {vehicle.missingDocuments.map((kind) => (
                  <span key={kind} className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">Missing: {DOCUMENT_LABELS[kind]}</span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ))}
    </section>
  );
};

const Trips = ({ token, onNotice }) => {
  const [scope, setScope] = useState("active");
  const { data, error, refresh } = useAdminData(`/admin/ambulance/bookings${scope === "active" ? "?scope=active" : ""}`, token);
  const resolve = async (booking) => {
    try {
      const result = await api.patch(`/admin/ambulance/bookings/${booking._id}/safety/resolve`, undefined, { token });
      onNotice({ message: result.message });
      refresh();
    } catch (requestError) {
      onNotice({ error: requestError.message });
    }
  };
  return (
    <section>
      <h3 className="font-bold text-slate-950">Trips</h3>
      <div className="mt-2"><StatusFilter value={scope} onChange={setScope} options={[["active", "Live now"], ["all", "All recent"]]} /></div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {data && (data.bookings.length === 0 ? <EmptyState>No trips here.</EmptyState> : (
        <ul className="mt-3 space-y-2">
          {data.bookings.map((booking) => (
            <li key={booking._id} className={`rounded-2xl border bg-white p-4 text-sm ${booking.openAlerts ? "border-red-300 ring-2 ring-red-100" : "border-slate-200"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-950">
                    {booking.isEmergency && "🚨 "}{booking.patientName} · {STATUS_LABELS[booking.status]}
                  </p>
                  <p className="text-slate-600">
                    {booking.crew?.vehicleNumber ? `${booking.crew.vehicleNumber} · ${booking.crew.driverName} (${booking.crew.driverMobile})` : "No ambulance yet"}
                    {booking.destination?.name && ` → ${booking.destination.name}`}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDate(booking.createdAt)} · Patient <a href={`tel:${booking.contactMobile}`} className="text-violet-700">{booking.contactMobile}</a> · Fare {rupees(booking.fare?.final ?? booking.fare?.estimate)}
                  </p>
                </div>
                {booking.openAlerts > 0 && (
                  <button type="button" onClick={() => resolve(booking)} className="rounded-xl bg-slate-950 px-3 py-2 font-semibold text-white">Mark handled</button>
                )}
              </div>
              {booking.safetyAlerts?.filter((alert) => !alert.resolvedAt).map((alert) => (
                <p key={alert.at} className="mt-2 flex items-start gap-2 rounded-xl bg-red-50 p-2 text-red-800">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <span><strong>{alert.byRole}</strong> at {formatDate(alert.at)}: {alert.message}</span>
                </p>
              ))}
            </li>
          ))}
        </ul>
      ))}
    </section>
  );
};

const AmbulanceTab = ({ token }) => {
  const [section, setSection] = useState("vehicles");
  const [notice, setNotice] = useState({});
  return (
    <div className="space-y-4">
      <StatusFilter value={section} onChange={setSection} options={[["vehicles", "Ambulances"], ["providers", "Providers"], ["trips", "Trips & safety"]]} />
      <Notice error={notice.error} message={notice.message} />
      {section === "vehicles" && <Vehicles token={token} onNotice={setNotice} />}
      {section === "providers" && <Providers token={token} onNotice={setNotice} />}
      {section === "trips" && <Trips token={token} onNotice={setNotice} />}
    </div>
  );
};

export default AmbulanceTab;
