import { useState } from "react";
import { Phone } from "lucide-react";
import { api } from "../../api/client";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import { promptDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";
import LicenseLink from "./LicenseLink";

const CATEGORY_NAMES = { nursing: "Nursing", physiotherapy: "Physiotherapy", elder_care: "Elder care", mother_baby: "Mother & baby", other: "Other" };

const NEXT = { requested: ["confirmed", "cancelled"], confirmed: ["assigned", "cancelled"], assigned: ["completed", "cancelled"] };
const LABELS = { confirmed: "Confirm", assigned: "Assign caregiver", completed: "Mark completed", cancelled: "Cancel" };

const BookingCard = ({ booking, token, onDone, partners }) => {
  const [caregiver, setCaregiver] = useState({ name: "", phone: "" });
  // A registered partner ("" = type a caregiver by hand).
  const [providerId, setProviderId] = useState("");
  const [error, setError] = useState("");
  const act = async (status) => {
    setError("");
    try {
      const note = status === "cancelled" ? await promptDialog({ title: "Cancel this booking", message: "Reason for the patient:", defaultValue: "No caregiver is free at this time.", confirmLabel: "Cancel booking" }) : undefined;
      if (status === "cancelled" && note === null) return;
      const result = await api.patch(`/admin/home-care/bookings/${booking._id}`, { status, ...(providerId ? { providerId } : { caregiverName: caregiver.name, caregiverPhone: caregiver.phone }), ...(note && { adminNote: note }) }, { token });
      onDone(result.message);
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-bold text-slate-950">{booking.serviceName} × {booking.sessions} · ₹{booking.total}</p>
          <p className="text-sm text-slate-600">{formatDate(booking.scheduledAt)} · {booking.patientName || booking.patient?.fullName}</p>
          <p className="text-sm text-slate-500">{booking.address}</p>
          {booking.notes && <p className="mt-1 text-sm text-slate-700">“{booking.notes}”</p>}
          <a href={`tel:${booking.patient?.mobile}`} className="mt-1 inline-flex items-center gap-1 text-sm text-violet-700"><Phone size={13} /> {booking.patient?.mobile}</a>
          {booking.caregiver?.name && <p className="text-sm text-emerald-800">Caregiver: {booking.caregiver.name} · {booking.caregiver.phone}{booking.provider && " · registered partner"}</p>}
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700">{booking.status}</span>
      </div>
      {NEXT[booking.status] && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          {booking.status === "confirmed" && (
            <>
              <select value={providerId} onChange={(e) => setProviderId(e.target.value)} aria-label="Home care partner" className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm">
                <option value="">Type caregiver by hand</option>
                {partners.map((partner) => (
                  <option key={partner._id} value={partner.user?._id}>
                    {partner.providerName} · {partner.city}{partner.isAvailable ? "" : " (not available)"}{partner.openVisits ? ` · ${partner.openVisits} open` : ""}
                  </option>
                ))}
              </select>
              {!providerId && (
                <>
              <input value={caregiver.name} onChange={(e) => setCaregiver({ ...caregiver, name: e.target.value })} placeholder="Caregiver name" aria-label="Caregiver name" className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm" />
              <input value={caregiver.phone} onChange={(e) => setCaregiver({ ...caregiver, phone: e.target.value })} placeholder="Mobile" aria-label="Caregiver mobile" className="w-36 rounded-xl border border-slate-300 px-3 py-1.5 text-sm" />
                </>
              )}
            </>
          )}
          {NEXT[booking.status].map((status) => (
            <button key={status} type="button" onClick={() => act(status)} className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${status === "cancelled" ? "border border-red-200 text-red-700" : "bg-violet-600 text-white hover:bg-violet-700"}`}>{LABELS[status]}</button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </li>
  );
};

// Nurses, physiotherapists, caregivers and agencies who signed up: approve them after checking the certificate.
const PartnersSection = ({ token, providers, onChange }) => {
  const [filter, setFilter] = useState("pending");
  const [notice, setNotice] = useState({ error: "", message: "" });
  const list = (providers.data?.providers ?? []).filter((item) => filter === "all" || (filter === "pending" ? !item.isApproved : item.isApproved));
  const setApproval = async (provider, isApproved) => {
    try {
      const result = await api.patch(`/admin/home-care/providers/${provider._id}/approval`, { isApproved }, { token });
      setNotice({ error: "", message: result.message });
      onChange();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };
  return (
    <section>
      <h2 className="mb-3 font-bold text-slate-950">Home care partners</h2>
      <StatusFilter value={filter} onChange={setFilter} options={[["pending", "Pending"], ["approved", "Approved"], ["all", "All"]]} />
      <Notice error={notice.error || providers.error} message={notice.message} />
      {!providers.data ? <LoadingSkeleton label="Loading home care partners..." /> : list.length === 0 ? <EmptyState>No home care partners here.</EmptyState> : (
        <ul className="mt-4 space-y-3">
          {list.map((provider) => (
            <li key={provider._id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <p className="font-bold text-slate-950">
                  {provider.providerName}
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">{provider.providerType === "agency" ? "Agency" : "Individual"}</span>
                  {provider.isApproved && !provider.isAvailable && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">Not available</span>}
                </p>
                <p className="text-sm text-slate-600">
                  {provider.qualification} · {provider.experience ?? 0} yrs{provider.registrationNumber && <> · Reg. <strong>{provider.registrationNumber}</strong></>}
                </p>
                <p className="text-sm text-slate-600">{(provider.categories ?? []).map((value) => CATEGORY_NAMES[value] ?? value).join(", ") || "No services chosen"}</p>
                <p className="text-sm text-slate-600">{provider.address}, {provider.city} {provider.pincode}</p>
                <p className="text-sm text-slate-600">
                  {provider.user?.fullName} · <a href={`tel:${provider.user?.mobile}`} className="text-violet-700">{provider.user?.mobile}</a> · {provider.user?.email}
                </p>
                <LicenseLink profile={provider} token={token} />
              </div>
              {provider.isApproved ? (
                <button type="button" onClick={() => setApproval(provider, false)} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Suspend</button>
              ) : (
                <button type="button" onClick={() => setApproval(provider, true)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Approve</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const EMPTY_SERVICE = { name: "", category: "nursing", price: "", durationMinutes: "60", description: "" };

// A new service the care team offers (e.g. "Catheter change at home").
const AddServiceForm = ({ token, onAdded }) => {
  const [form, setForm] = useState(EMPTY_SERVICE);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api.post("/admin/home-care/services", {
        ...form,
        price: Number(form.price),
        durationMinutes: Number(form.durationMinutes),
      }, { token });
      setForm(EMPTY_SERVICE);
      onAdded(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  const input = "rounded-xl border border-slate-300 px-3 py-1.5 text-sm";
  return (
    <form onSubmit={submit} className="mt-3 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-semibold text-slate-900">Add a service</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input required value={form.name} onChange={set("name")} placeholder="Service name" aria-label="Service name" className={`${input} min-w-48 flex-1`} />
        <select value={form.category} onChange={set("category")} aria-label="Category" className={input}>
          {Object.entries(CATEGORY_NAMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <input required type="number" min="0" value={form.price} onChange={set("price")} placeholder="Price ₹" aria-label="Price per visit" className={`${input} w-28`} />
        <input type="number" min="15" max="1440" value={form.durationMinutes} onChange={set("durationMinutes")} aria-label="Duration in minutes" className={`${input} w-24`} />
      </div>
      <textarea value={form.description} onChange={set("description")} rows={2} maxLength={1000} placeholder="What the visit includes (shown to patients)" aria-label="Description" className={`${input} mt-2 w-full`} />
      <div className="mt-2 flex items-center gap-3">
        <button type="submit" disabled={busy} className="rounded-xl bg-violet-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-60">Add service</button>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </form>
  );
};

// Home nursing / physiotherapy: the service list, the bookings our care team handles and the partners who visit.
const HomeCareTab = ({ token }) => {
  const [status, setStatus] = useState("open");
  const bookings = useAdminData(`/admin/home-care/bookings?status=${status}`, token);
  const services = useAdminData("/admin/home-care/services", token);
  const providers = useAdminData("/admin/home-care/providers", token);
  const approvedPartners = (providers.data?.providers ?? []).filter((item) => item.isApproved && item.user?.isActive !== false);
  const [notice, setNotice] = useState({ error: "", message: "" });

  const importStarter = async () => {
    try {
      const result = await api.post("/admin/home-care/services/import-starter", {}, { token });
      setNotice({ error: "", message: result.message });
      services.refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };
  const updateService = async (service, changes) => {
    try {
      await api.patch(`/admin/home-care/services/${service._id}`, changes, { token });
      services.refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    }
  };

  return (
    <div className="space-y-8">
      <section>
        <StatusFilter value={status} onChange={setStatus} options={[["open", "Open"], ["completed", "Completed"], ["cancelled", "Cancelled"]]} />
        <Notice error={notice.error || bookings.error} message={notice.message} />
        {!bookings.data ? <LoadingSkeleton label="Loading bookings..." /> : bookings.data.bookings.length === 0 ? <EmptyState>No bookings here.</EmptyState> : (
          <ul className="mt-4 space-y-3">
            {bookings.data.bookings.map((booking) => <BookingCard key={booking._id} booking={booking} token={token} partners={approvedPartners} onDone={(message) => { setNotice({ error: "", message }); bookings.refresh(); }} />)}
          </ul>
        )}
      </section>
      <PartnersSection token={token} providers={providers} onChange={providers.refresh} />
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-slate-950">Services & prices</h2>
          <button type="button" onClick={importStarter} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700">Add starter services</button>
        </div>
        <AddServiceForm token={token} onAdded={(message) => { setNotice({ error: "", message }); services.refresh(); }} />
        {!services.data ? null : services.data.services.length === 0 ? <EmptyState>No services yet. Add the starter list to begin.</EmptyState> : (
          <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {services.data.services.map((service) => (
              <li key={service._id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                <span className={service.isActive ? "text-slate-900" : "text-slate-400 line-through"}>{service.name}</span>
                <span className="flex items-center gap-2">
                  ₹<input type="number" min="0" defaultValue={service.price} aria-label={`Price of ${service.name}`} onBlur={(e) => Number(e.target.value) !== service.price && updateService(service, { price: Number(e.target.value) })} className="w-24 rounded-lg border border-slate-300 px-2 py-1" />
                  <button type="button" onClick={() => updateService(service, { isActive: !service.isActive })} className="text-xs font-semibold text-violet-700">{service.isActive ? "Hide" : "Show"}</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default HomeCareTab;
