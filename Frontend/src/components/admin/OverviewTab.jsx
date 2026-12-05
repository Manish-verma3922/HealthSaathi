import { useAdminData } from "./adminData";
import { Ambulance, Ban, Bike, CalendarDays, CheckCircle2, Map, Microscope, Pill, Siren, Stethoscope, Truck, Users } from "lucide-react";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const Stat = ({ label, value, icon: Icon, tone = "slate", onClick }) => {
  const alert = tone === "amber" && value > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`group flex items-center gap-4 rounded-2xl border bg-white p-4 text-left shadow-sm transition ${
        alert ? "border-amber-300 ring-1 ring-amber-100" : "border-slate-200"
      } ${onClick ? "hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md" : "cursor-default"}`}
    >
      {Icon && (
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${alert ? "bg-amber-100 text-amber-700" : "bg-violet-50 text-violet-600"}`}>
          <Icon size={20} aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0">
        <span className="block text-sm text-slate-500">{label}</span>
        <span className={`block text-2xl font-black ${alert ? "text-amber-700" : "text-slate-950"}`}>{value ?? 0}</span>
      </span>
    </button>
  );
};

const SectionTitle = ({ children }) => <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">{children}</h2>;

const OverviewTab = ({ token, openTab }) => {
  const { data, error } = useAdminData("/admin/overview", token);
  if (error) return <p role="alert" className="text-sm text-red-700">{error}</p>;
  if (!data) return <LoadingSkeleton label="Loading overview..." variant="cards" rows={8} />;
  const activeOrders = ["requested", "accepted", "assigned", "picked_up"].reduce((total, status) => total + (data.orders[status] ?? 0), 0);

  return (
    <div className="space-y-6">
      <section>
        <SectionTitle>Waiting for verification</SectionTitle>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <Stat icon={Pill} label="Medical stores" value={data.pending.stores} tone="amber" onClick={() => openTab("stores")} />
          <Stat icon={Stethoscope} label="Doctors" value={data.pending.doctors} tone="amber" onClick={() => openTab("doctors")} />
          <Stat icon={Bike} label="Delivery partners" value={data.pending.riders} tone="amber" onClick={() => openTab("riders")} />
          <Stat icon={Microscope} label="Diagnostic labs" value={data.pending.labs} tone="amber" onClick={() => openTab("labs")} />
          <Stat icon={Ambulance} label="Ambulances" value={(data.pending.ambulances ?? 0) + (data.pending.ambulanceProviders ?? 0)} tone="amber" onClick={() => openTab("ambulance")} />
        </div>
      </section>
      {data.ambulance && (
        <section>
          <SectionTitle>Ambulance</SectionTitle>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Stat icon={Truck} label="Live trips" value={data.ambulance.activeTrips} onClick={() => openTab("ambulance")} />
            <Stat icon={Siren} label="Open safety alerts" value={data.ambulance.openSafetyAlerts} tone="amber" onClick={() => openTab("ambulance")} />
          </div>
        </section>
      )}
      <section>
        <SectionTitle>Orders</SectionTitle>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat icon={CalendarDays} label="Today" value={data.ordersToday} onClick={() => openTab("orders")} />
          <Stat icon={Truck} label="In progress" value={activeOrders} onClick={() => openTab("orders")} />
          <Stat icon={CheckCircle2} label="Delivered" value={data.orders.delivered} />
          <Stat icon={Ban} label="Rejected / cancelled" value={(data.orders.rejected ?? 0) + (data.orders.cancelled ?? 0)} />
        </div>
      </section>
      <section>
        <SectionTitle>People</SectionTitle>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Stat icon={Users} label="Patients" value={data.users.patient} onClick={() => openTab("users")} />
          <Stat icon={Stethoscope} label="Doctors" value={data.users.doctor} />
          <Stat icon={Pill} label="Stores" value={data.users.medical_store} />
          <Stat icon={Bike} label="Riders" value={data.users.delivery_boy} />
          <Stat icon={Microscope} label="Labs" value={data.users.lab_partner} onClick={() => openTab("labs")} />
          <Stat icon={Map} label="Service areas" value={data.activeServiceAreas} onClick={() => openTab("areas")} />
        </div>
      </section>
    </div>
  );
};

export default OverviewTab;
