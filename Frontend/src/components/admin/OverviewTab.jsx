import { useAdminData } from "./adminData";
import { Ambulance, Ban, Bike, CalendarDays, CheckCircle2, Clock, HeartHandshake, Map, PartyPopper, Microscope, Pill, Siren, Stethoscope, Truck, Users } from "lucide-react";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

// Label and icon on top, big number below: stays readable even in narrow columns.
const Stat = ({ label, value, icon: Icon, tone = "slate", onClick }) => {
  const alert = tone === "amber" && value > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`flex h-full flex-col justify-between gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition ${
        alert ? "border-amber-300 bg-amber-50/40 ring-1 ring-amber-100" : "border-slate-200"
      } ${onClick ? "hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md" : "cursor-default"}`}
    >
      <span className="flex w-full items-start justify-between gap-2">
        <span className="text-sm font-medium leading-snug text-slate-500">{label}</span>
        {Icon && (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${alert ? "bg-amber-100 text-amber-700" : "bg-violet-50 text-violet-600"}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
      </span>
      <span className={`text-3xl font-black leading-none ${alert ? "text-amber-700" : value ? "text-slate-950" : "text-slate-300"}`}>{value ?? 0}</span>
    </button>
  );
};

// One line at the top: how many approvals are waiting.
const PendingBanner = ({ total, openTab }) =>
  total > 0 ? (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
        <Clock size={18} aria-hidden="true" /> {total} {total === 1 ? "partner is" : "partners are"} waiting for verification.
      </p>
      <button type="button" onClick={openTab} className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700">Review now</button>
    </div>
  ) : (
    <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-900">
      <PartyPopper size={18} aria-hidden="true" /> All caught up: no partner is waiting for verification.
    </div>
  );

const SectionTitle = ({ children }) => <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">{children}</h2>;

const OverviewTab = ({ token, openTab }) => {
  const { data, error } = useAdminData("/admin/overview", token);
  if (error) return <p role="alert" className="text-sm text-red-700">{error}</p>;
  if (!data) return <LoadingSkeleton label="Loading overview..." variant="cards" rows={8} />;
  const activeOrders = ["requested", "accepted", "assigned", "picked_up"].reduce((total, status) => total + (data.orders[status] ?? 0), 0);

  const pending = data.pending;
  const waiting = { stores: pending.stores, doctors: pending.doctors, riders: pending.riders, labs: pending.labs, ambulance: (pending.ambulances ?? 0) + (pending.ambulanceProviders ?? 0), "home-care": pending.homeCareProviders };
  const totalWaiting = Object.values(waiting).reduce((sum, count) => sum + (count ?? 0), 0);
  const firstWaiting = Object.keys(waiting).find((id) => waiting[id] > 0) ?? "stores";

  return (
    <div className="space-y-8">
      <PendingBanner total={totalWaiting} openTab={() => openTab(firstWaiting)} />
      <section>
        <SectionTitle>Waiting for verification</SectionTitle>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <Stat icon={Pill} label="Medical stores" value={data.pending.stores} tone="amber" onClick={() => openTab("stores")} />
          <Stat icon={Stethoscope} label="Doctors" value={data.pending.doctors} tone="amber" onClick={() => openTab("doctors")} />
          <Stat icon={Bike} label="Delivery partners" value={data.pending.riders} tone="amber" onClick={() => openTab("riders")} />
          <Stat icon={Microscope} label="Diagnostic labs" value={data.pending.labs} tone="amber" onClick={() => openTab("labs")} />
          <Stat icon={Ambulance} label="Ambulances" value={(data.pending.ambulances ?? 0) + (data.pending.ambulanceProviders ?? 0)} tone="amber" onClick={() => openTab("ambulance")} />
          <Stat icon={HeartHandshake} label="Home care partners" value={data.pending.homeCareProviders ?? 0} tone="amber" onClick={() => openTab("home-care")} />
          <Stat icon={HeartHandshake} label="New home care requests" value={data.pending.homeCareRequests ?? 0} tone="amber" onClick={() => openTab("home-care")} />
        </div>
      </section>
      {data.ambulance && (
        <section>
          <SectionTitle>Ambulance</SectionTitle>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Stat icon={Truck} label="Live trips" value={data.ambulance.activeTrips} onClick={() => openTab("ambulance")} />
            <Stat icon={Siren} label="Open safety alerts" value={data.ambulance.openSafetyAlerts} tone="amber" onClick={() => openTab("ambulance")} />
          </div>
        </section>
      )}
      <section>
        <SectionTitle>Orders</SectionTitle>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat icon={CalendarDays} label="Today" value={data.ordersToday} onClick={() => openTab("orders")} />
          <Stat icon={Truck} label="In progress" value={activeOrders} onClick={() => openTab("orders")} />
          <Stat icon={CheckCircle2} label="Delivered" value={data.orders.delivered} />
          <Stat icon={Ban} label="Rejected / cancelled" value={(data.orders.rejected ?? 0) + (data.orders.cancelled ?? 0)} />
        </div>
      </section>
      <section>
        <SectionTitle>People</SectionTitle>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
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
