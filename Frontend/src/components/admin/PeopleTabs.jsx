import { useState } from "react";
import { Phone } from "lucide-react";
import { api } from "../../api/client";
import StatusBadge from "../account/StatusBadge";
import PaymentInfo from "../account/PaymentInfo";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import LicenseLink from "./LicenseLink";
import { confirmDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

// Runs an admin action, then shows its message and reloads the list.
const useAction = (token, refresh) => {
  const [notice, setNotice] = useState({ error: "", message: "" });
  const run = async (request) => {
    try {
      const result = await request();
      setNotice({ error: "", message: result.message });
      refresh();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    }
  };
  return [notice, run];
};

const ContactLine = ({ user }) => (
  <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-slate-500">
    <span>{user?.email}</span>
    <a href={`tel:${user?.mobile}`} className="inline-flex items-center gap-1 text-violet-700"><Phone size={13} /> {user?.mobile}</a>
    <span>Joined {formatDate(user?.createdAt)}</span>
  </p>
);

export const DoctorsTab = ({ token }) => {
  const [status, setStatus] = useState("pending");
  const { data, error, refresh } = useAdminData(`/admin/doctors?status=${status}`, token);
  const [notice, run] = useAction(token, refresh);
  const setListing = (doctor, isListed) =>
    run(() => api.patch(`/admin/doctors/${doctor._id}/listing`, { isListed }, { token }));

  return (
    <div>
      <StatusFilter value={status} onChange={setStatus} options={[["pending", "Pending"], ["listed", "Listed"], ["all", "All"]]} />
      <Notice error={notice.error || error} message={notice.message} />
      {!data ? <LoadingSkeleton label="Loading doctors..." /> : data.doctors.length === 0 ? (
        <EmptyState>No doctors here. (Sample doctors from the seed have no account and are not shown.)</EmptyState>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.doctors.map((doctor) => (
            <li key={doctor._id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div>
                <p className="font-bold text-slate-950">{doctor.name} · {doctor.specialization}</p>
                <p className="text-sm text-slate-600">
                  {doctor.qualification} · {doctor.experience} yrs · ₹{doctor.consultationFee} · Reg. no. <strong>{doctor.registrationNumber}</strong>
                </p>
                {/* Telemedicine rules: check the registration with the National Medical Commission before listing. */}
                <a
                  href="https://www.nmc.org.in/information-desk/indian-medical-register/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-indigo-700 underline"
                >
                  Verify this registration on the NMC Indian Medical Register
                </a>
                {doctor.clinicName && <p className="text-sm text-slate-600">{doctor.clinicName}, {doctor.clinicAddress}</p>}
                <ContactLine user={doctor.user} />
                <LicenseLink profile={doctor} token={token} />
              </div>
              {doctor.isListed ? (
                <button type="button" onClick={() => setListing(doctor, false)} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Unlist</button>
              ) : (
                <button type="button" onClick={() => setListing(doctor, true)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Verify & list</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const RidersTab = ({ token }) => {
  const [status, setStatus] = useState("pending");
  const { data, error, refresh } = useAdminData(`/admin/riders?status=${status}`, token);
  const [notice, run] = useAction(token, refresh);
  const setApproval = (rider, isApproved) =>
    run(() => api.patch(`/admin/riders/${rider._id}/approval`, { isApproved }, { token }));

  return (
    <div>
      <StatusFilter value={status} onChange={setStatus} options={[["pending", "Pending"], ["approved", "Approved"], ["all", "All"]]} />
      <Notice error={notice.error || error} message={notice.message} />
      {!data ? <LoadingSkeleton label="Loading delivery partners..." /> : data.riders.length === 0 ? (
        <EmptyState>No delivery partners here.</EmptyState>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.riders.map((rider) => (
            <li key={rider._id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div>
                <p className="font-bold text-slate-950">
                  {rider.user?.fullName}
                  {rider.isOnline && <span className="ml-2 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-bold text-green-800">Online</span>}
                </p>
                <p className="text-sm capitalize text-slate-600">
                  {rider.vehicleType} · {rider.vehicleNumber} · License <strong className="normal-case">{rider.drivingLicenseNumber}</strong>
                </p>
                <p className="text-sm text-slate-600">{rider.address}, {rider.city} {rider.pincode}</p>
                <ContactLine user={rider.user} />
                <LicenseLink profile={rider} token={token} />
              </div>
              {rider.isApproved ? (
                <button type="button" onClick={() => setApproval(rider, false)} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Suspend</button>
              ) : (
                <button type="button" onClick={() => setApproval(rider, true)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Approve</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const roleLabels = { patient: "Patient", doctor: "Doctor", medical_store: "Store", delivery_boy: "Rider", lab_partner: "Lab", ambulance_provider: "Ambulance", home_care_provider: "Home care", admin: "Admin" };

export const UsersTab = ({ token, currentUserId }) => {
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const { data, error, refresh } = useAdminData(`/admin/users?role=${role}&search=${encodeURIComponent(query)}`, token);
  const [notice, run] = useAction(token, refresh);
  const setActive = async (user, isActive) => {
    if (!isActive && !(await confirmDialog({ title: `Block ${user.fullName}?`, message: "They will be signed out and cannot sign in.", confirmLabel: "Block" }))) return;
    run(() => api.patch(`/admin/users/${user._id}/active`, { isActive }, { token }));
  };
  const remove = async (user) => {
    const sure = await confirmDialog({
      title: `Delete ${user.fullName}?`,
      message: "Their personal data, records and sign-in are erased for good. Orders and bills stay without their name. This cannot be undone.",
      confirmLabel: "Delete",
    });
    if (sure) run(() => api.delete(`/admin/users/${user._id}`, { token }));
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <StatusFilter value={role} onChange={setRole} options={[["", "All"], ...Object.entries(roleLabels)]} />
        <form onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); }} className="flex gap-2">
          <label htmlFor="user-search" className="sr-only">Search users</label>
          <input id="user-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email or mobile" className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm" />
          <button type="submit" className="rounded-xl border border-slate-300 px-3 text-sm font-semibold">Search</button>
        </form>
      </div>
      <Notice error={notice.error || error} message={notice.message} />
      {!data ? <LoadingSkeleton label="Loading users..." /> : data.users.length === 0 ? (
        <EmptyState>No users found.</EmptyState>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {data.users.map((user) => (
            <li key={user._id} className={`flex flex-wrap items-center gap-x-3 gap-y-3 p-4 ${user.isActive ? "" : "bg-red-50/50"}`}>
              <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                <p className="font-semibold text-slate-950">
                  {user.fullName}
                  <span className="ml-2 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">{roleLabels[user.role]}</span>
                  {!user.isActive && <span className="ml-2 whitespace-nowrap rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">Blocked</span>}
                </p>
                <p className="break-all text-sm text-slate-500">{user.email} · {user.mobile}</p>
              </div>
              {user.role !== "admin" && user._id !== currentUserId && (
                <button
                  type="button"
                  onClick={() => setActive(user, !user.isActive)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${user.isActive ? "border border-red-200 text-red-700 hover:bg-red-50" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}
                >
                  {user.isActive ? "Block" : "Unblock"}
                </button>
              )}
              {user.role !== "admin" && user._id !== currentUserId && (
                <button type="button" onClick={() => remove(user)} className="shrink-0 rounded-xl bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700">
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const OrdersTab = ({ token }) => {
  const [status, setStatus] = useState("");
  const { data, error } = useAdminData(`/admin/orders?status=${status}`, token);
  return (
    <div>
      <StatusFilter
        value={status}
        onChange={setStatus}
        options={[["", "All"], ["requested", "New"], ["accepted,assigned,picked_up", "In progress"], ["delivered", "Delivered"], ["rejected,cancelled", "Rejected / cancelled"]]}
      />
      <Notice error={error} />
      {!data ? <LoadingSkeleton label="Loading orders..." /> : data.orders.length === 0 ? (
        <EmptyState>No orders here.</EmptyState>
      ) : (
        <>
        {/* Phones: one card per order. */}
        <ul className="mt-4 space-y-3 md:hidden">
          {data.orders.map((order) => (
            <li key={order._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-slate-500">{formatDate(order.createdAt)}</p>
                <StatusBadge status={order.status} />
              </div>
              <p className="mt-2 font-semibold text-slate-950">{order.customer?.fullName} <span className="text-xs font-normal text-slate-500">{order.customer?.mobile}</span></p>
              <p className="text-sm text-slate-600">{order.pharmacy?.name}{order.pharmacy?.city && `, ${order.pharmacy.city}`}</p>
              <p className="text-sm text-slate-600">Rider: {order.deliveryPartner?.fullName ?? "—"}</p>
              <div className="mt-2 border-t border-slate-100 pt-2">
                <PaymentInfo order={order} />
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="p-3">Placed</th><th className="p-3">Customer</th><th className="p-3">Pharmacy</th><th className="p-3">Rider</th><th className="p-3">Total</th><th className="p-3">Payment</th><th className="p-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.orders.map((order) => (
                <tr key={order._id}>
                  <td className="p-3 text-slate-600">{formatDate(order.createdAt)}</td>
                  <td className="p-3">{order.customer?.fullName}<br /><span className="text-xs text-slate-500">{order.customer?.mobile}</span></td>
                  <td className="p-3">{order.pharmacy?.name}<br /><span className="text-xs text-slate-500">{order.pharmacy?.city}</span></td>
                  <td className="p-3">{order.deliveryPartner?.fullName ?? "—"}</td>
                  <td className="p-3 font-semibold">₹{order.total ?? order.subtotal}</td>
                  <td className="p-3"><PaymentInfo order={order} className="text-xs" /></td>
                  <td className="p-3"><StatusBadge status={order.status} /></td>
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
