import { useAdminData } from "./adminData";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const Stat = ({ label, value, tone = "slate", onClick }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={!onClick}
    className={`rounded-2xl border bg-white p-5 text-left shadow-sm ${tone === "amber" && value > 0 ? "border-amber-300" : "border-slate-200"} ${onClick ? "hover:border-blue-300" : ""}`}
  >
    <p className="text-sm text-slate-500">{label}</p>
    <p className={`mt-1 text-3xl font-black ${tone === "amber" && value > 0 ? "text-amber-700" : "text-slate-950"}`}>{value ?? 0}</p>
  </button>
);

const OverviewTab = ({ token, openTab }) => {
  const { data, error } = useAdminData("/admin/overview", token);
  if (error) return <p role="alert" className="text-sm text-red-700">{error}</p>;
  if (!data) return <LoadingSkeleton label="Loading overview..." variant="cards" rows={8} />;
  const activeOrders = ["requested", "accepted", "assigned", "picked_up"].reduce((total, status) => total + (data.orders[status] ?? 0), 0);

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Waiting for verification</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="Medical stores" value={data.pending.stores} tone="amber" onClick={() => openTab("stores")} />
          <Stat label="Doctors" value={data.pending.doctors} tone="amber" onClick={() => openTab("doctors")} />
          <Stat label="Delivery partners" value={data.pending.riders} tone="amber" onClick={() => openTab("riders")} />
          <Stat label="Diagnostic labs" value={data.pending.labs} tone="amber" onClick={() => openTab("labs")} />
          <Stat label="Ambulances" value={(data.pending.ambulances ?? 0) + (data.pending.ambulanceProviders ?? 0)} tone="amber" onClick={() => openTab("ambulance")} />
        </div>
      </section>
      {data.ambulance && (
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Ambulance</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Stat label="Live trips" value={data.ambulance.activeTrips} onClick={() => openTab("ambulance")} />
            <Stat label="Open safety alerts" value={data.ambulance.openSafetyAlerts} tone="amber" onClick={() => openTab("ambulance")} />
          </div>
        </section>
      )}
      <section>
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Orders</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-4">
          <Stat label="Today" value={data.ordersToday} onClick={() => openTab("orders")} />
          <Stat label="In progress" value={activeOrders} onClick={() => openTab("orders")} />
          <Stat label="Delivered" value={data.orders.delivered} />
          <Stat label="Rejected / cancelled" value={(data.orders.rejected ?? 0) + (data.orders.cancelled ?? 0)} />
        </div>
      </section>
      <section>
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">People</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Patients" value={data.users.patient} onClick={() => openTab("users")} />
          <Stat label="Doctors" value={data.users.doctor} />
          <Stat label="Stores" value={data.users.medical_store} />
          <Stat label="Riders" value={data.users.delivery_boy} />
          <Stat label="Labs" value={data.users.lab_partner} onClick={() => openTab("labs")} />
          <Stat label="Service areas" value={data.activeServiceAreas} onClick={() => openTab("areas")} />
        </div>
      </section>
    </div>
  );
};

export default OverviewTab;
