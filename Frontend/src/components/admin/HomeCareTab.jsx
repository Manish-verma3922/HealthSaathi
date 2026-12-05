import { useState } from "react";
import { Phone } from "lucide-react";
import { api } from "../../api/client";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import { promptDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const NEXT = { requested: ["confirmed", "cancelled"], confirmed: ["assigned", "cancelled"], assigned: ["completed", "cancelled"] };
const LABELS = { confirmed: "Confirm", assigned: "Assign caregiver", completed: "Mark completed", cancelled: "Cancel" };

const BookingCard = ({ booking, token, onDone }) => {
  const [caregiver, setCaregiver] = useState({ name: "", phone: "" });
  const [error, setError] = useState("");
  const act = async (status) => {
    setError("");
    try {
      const note = status === "cancelled" ? await promptDialog({ title: "Cancel this booking", message: "Reason for the patient:", defaultValue: "No caregiver is free at this time.", confirmLabel: "Cancel booking" }) : undefined;
      if (status === "cancelled" && note === null) return;
      const result = await api.patch(`/admin/home-care/bookings/${booking._id}`, { status, caregiverName: caregiver.name, caregiverPhone: caregiver.phone, ...(note && { adminNote: note }) }, { token });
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
          {booking.caregiver?.name && <p className="text-sm text-emerald-800">Caregiver: {booking.caregiver.name} · {booking.caregiver.phone}</p>}
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700">{booking.status}</span>
      </div>
      {NEXT[booking.status] && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          {booking.status === "confirmed" && (
            <>
              <input value={caregiver.name} onChange={(e) => setCaregiver({ ...caregiver, name: e.target.value })} placeholder="Caregiver name" aria-label="Caregiver name" className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm" />
              <input value={caregiver.phone} onChange={(e) => setCaregiver({ ...caregiver, phone: e.target.value })} placeholder="Mobile" aria-label="Caregiver mobile" className="w-36 rounded-xl border border-slate-300 px-3 py-1.5 text-sm" />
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

// Home nursing / physiotherapy: the service list and the bookings our care team handles.
const HomeCareTab = ({ token }) => {
  const [status, setStatus] = useState("open");
  const bookings = useAdminData(`/admin/home-care/bookings?status=${status}`, token);
  const services = useAdminData("/admin/home-care/services", token);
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
            {bookings.data.bookings.map((booking) => <BookingCard key={booking._id} booking={booking} token={token} onDone={(message) => { setNotice({ error: "", message }); bookings.refresh(); }} />)}
          </ul>
        )}
      </section>
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-slate-950">Services & prices</h2>
          <button type="button" onClick={importStarter} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700">Add starter services</button>
        </div>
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
