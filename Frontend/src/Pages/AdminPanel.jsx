import { useState } from "react";
import Navbar from "../components/Navbar";
import { Link } from "react-router-dom";
import {
  Ambulance, BadgePercent, Bike, Bot, Bug, Building2, ClipboardList, Droplet, FileSearch, FlaskConical, HeartHandshake, HeartPulse, LayoutDashboard,
  Map, MessageSquare, MessageSquareWarning, Microscope, Pill, ShieldCheck, Star, Stethoscope, UserCog, Users, Wallet,
} from "lucide-react";
import OverviewTab from "../components/admin/OverviewTab";
import StoresTab from "../components/admin/StoresTab";
import LabsTab from "../components/admin/LabsTab";
import LabTestsTab from "../components/admin/LabTestsTab";
import AmbulanceTab from "../components/admin/AmbulanceTab";
import AreasTab from "../components/admin/AreasTab";
import AdminsTab from "../components/admin/AdminsTab";
import EarningsTab from "../components/admin/EarningsTab";
import ReviewsTab from "../components/admin/ReviewsTab";
import MessagesTab from "../components/admin/MessagesTab";
import ErrorsTab from "../components/admin/ErrorsTab";
import ComplaintsTab from "../components/admin/ComplaintsTab";
import CouponsTab from "../components/admin/CouponsTab";
import HomeCareTab from "../components/admin/HomeCareTab";
import CarePlansTab from "../components/admin/CarePlansTab";
import HospitalsTab from "../components/admin/HospitalsTab";
import BloodTab from "../components/admin/BloodTab";
import AccessLogsTab from "../components/admin/AccessLogsTab";
import AiLearningTab from "../ai-assistant/admin/AiLearningTab";
import { DoctorsTab, OrdersTab, RidersTab, UsersTab } from "../components/admin/PeopleTabs";
import { useAdminData } from "../components/admin/adminData";
import { useAuth } from "../context/useAuth";

// Sections are grouped by what the admin is doing, so the menu reads like a sidebar
// instead of one long row of 20 buttons.
const groups = [
  { title: "Dashboard", items: [["overview", "Overview", LayoutDashboard, "Pending approvals, orders and people at a glance."]] },
  {
    title: "Partner approvals",
    items: [
      ["stores", "Medical stores", Pill, "Verify medical stores and their licences."],
      ["doctors", "Doctors", Stethoscope, "Verify doctors and their registration."],
      ["labs", "Diagnostic labs", Microscope, "Verify diagnostic labs."],
      ["ambulance", "Ambulance", Ambulance, "Ambulance providers, vehicles, live trips and safety alerts."],
      ["riders", "Delivery partners", Bike, "Verify delivery partners."],
    ],
  },
  {
    title: "Operations",
    items: [
      ["orders", "Orders", ClipboardList, "Every medicine order and its status."],
      ["home-care", "Home care", HeartHandshake, "Home care requests and partners."],
      ["care-plans", "Care plans", HeartPulse, "Diabetes / BP plans and who asked to join."],
      ["blood", "Blood requests", Droplet, "Blood requests and donors."],
      ["hospitals", "Hospitals", Building2, "Ayushman card hospitals shown to patients."],
      ["lab-tests", "Lab tests", FlaskConical, "The lab test and package catalogue."],
      ["areas", "Service areas", Map, "Where Health Saathi delivers."],
      ["complaints", "Complaints", MessageSquareWarning, "Patient complaints to resolve."],
    ],
  },
  {
    title: "Business",
    items: [
      ["earnings", "Earnings", Wallet, "Commission and partner payouts."],
      ["coupons", "Coupons", BadgePercent, "Discount coupons."],
      ["reviews", "Reviews", Star, "Moderate ratings and reviews."],
    ],
  },
  {
    title: "Support",
    items: [
      ["messages", "Messages", MessageSquare, "Contact form messages."],
      ["ai", "AI assistant", Bot, "What the health assistant learns."],
    ],
  },
  {
    title: "System",
    items: [
      ["users", "Users", Users, "All accounts."],
      ["access-logs", "Data access log", FileSearch, "Who opened whose data."],
      ["errors", "Errors", Bug, "Errors reported by the app."],
    ],
  },
];
// Only the owner admin can create and manage other admins.
const ownerItem = ["admins", "Admins", UserCog, "Create and manage admins."];

const AdminsOnly = () => (
  <section className="mx-auto mt-10 max-w-xl rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white">
      <ShieldCheck size={26} />
    </span>
    <h1 className="mt-5 text-2xl font-bold text-slate-950">Admins only</h1>
    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
      Sign in with your admin email, password and access code to open the admin panel.
    </p>
    <Link to="/admin/login" className="mt-6 inline-block rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800">
      Admin sign in
    </Link>
  </section>
);

// Pending counts shown as small badges next to the approval sections.
const usePendingCounts = (token) => {
  const { data } = useAdminData("/admin/overview", token);
  const pending = data?.pending ?? {};
  return {
    stores: pending.stores,
    doctors: pending.doctors,
    labs: pending.labs,
    riders: pending.riders,
    ambulance: (pending.ambulances ?? 0) + (pending.ambulanceProviders ?? 0),
    "home-care": (pending.homeCareProviders ?? 0) + (pending.homeCareRequests ?? 0),
    "care-plans": pending.carePlanRequests,
  };
};

const Sidebar = ({ groups, tab, setTab, counts }) => (
  <nav aria-label="Admin sections" className="hidden w-60 shrink-0 lg:block">
    <div role="tablist" aria-orientation="vertical" className="sticky top-28 max-h-[calc(100vh-8rem)] space-y-5 overflow-y-auto rounded-3xl border border-slate-200 bg-white p-3 shadow-sm">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">{group.title}</p>
          <div className="space-y-0.5">
            {group.items.map(([id, label, Icon]) => {
              const active = tab === id;
              const count = counts[id];
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                    active ? "bg-violet-600 text-white shadow-sm" : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon size={17} className={active ? "text-white" : "text-slate-400"} aria-hidden="true" />
                  <span className="flex-1">{label}</span>
                  {count > 0 && (
                    <span aria-hidden="true" className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${active ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  </nav>
);

// Phones and tablets: one grouped dropdown instead of the sidebar.
const MobileSelect = ({ groups, tab, setTab, counts }) => (
  <label className="block lg:hidden">
    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Section</span>
    <select
      value={tab}
      onChange={(event) => setTab(event.target.value)}
      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 shadow-sm"
    >
      {groups.map((group) => (
        <optgroup key={group.title} label={group.title}>
          {group.items.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
              {counts[id] > 0 ? ` (${counts[id]} pending)` : ""}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  </label>
);

const AdminWorkspace = ({ token, user }) => {
  const [tab, setTab] = useState("overview");
  const counts = usePendingCounts(token);
  const menu = user.isOwner
    ? groups.map((group) => (group.title === "System" ? { ...group, items: [...group.items, ownerItem] } : group))
    : groups;
  const current = menu.flatMap((group) => group.items).find(([id]) => id === tab) ?? menu[0].items[0];
  const [, title, Icon, description] = current;

  return (
    <div className="flex gap-6">
      <Sidebar groups={menu} tab={tab} setTab={setTab} counts={counts} />
      <div className="min-w-0 flex-1">
        <MobileSelect groups={menu} tab={tab} setTab={setTab} counts={counts} />
        <header className="mt-4 flex items-center gap-3 border-b border-slate-200 pb-4 lg:mt-0">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
            <Icon size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">{title}</h1>
            <p className="text-sm text-slate-500">{description}</p>
          </div>
        </header>
        <div role="tabpanel" className="mt-6">
          {tab === "overview" && <OverviewTab token={token} openTab={setTab} />}
          {tab === "stores" && <StoresTab token={token} />}
          {tab === "doctors" && <DoctorsTab token={token} />}
          {tab === "labs" && <LabsTab token={token} />}
          {tab === "lab-tests" && <LabTestsTab token={token} />}
          {tab === "ambulance" && <AmbulanceTab token={token} />}
          {tab === "riders" && <RidersTab token={token} />}
          {tab === "areas" && <AreasTab token={token} />}
          {tab === "orders" && <OrdersTab token={token} />}
          {tab === "complaints" && <ComplaintsTab token={token} />}
          {tab === "coupons" && <CouponsTab token={token} />}
          {tab === "home-care" && <HomeCareTab token={token} />}
          {tab === "care-plans" && <CarePlansTab token={token} />}
          {tab === "blood" && <BloodTab token={token} />}
          {tab === "hospitals" && <HospitalsTab token={token} />}
          {tab === "earnings" && <EarningsTab token={token} />}
          {tab === "reviews" && <ReviewsTab token={token} />}
          {tab === "messages" && <MessagesTab token={token} />}
          {tab === "ai" && <AiLearningTab token={token} />}
          {tab === "errors" && <ErrorsTab token={token} />}
          {tab === "access-logs" && <AccessLogsTab token={token} />}
          {tab === "users" && <UsersTab token={token} currentUserId={user._id} />}
          {tab === "admins" && user.isOwner && <AdminsTab token={token} />}
        </div>
      </div>
    </div>
  );
};

const AdminPanel = () => {
  const { token, user } = useAuth();
  const isAdmin = Boolean(token && user?.role === "admin");

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {!isAdmin ? <AdminsOnly /> : <AdminWorkspace token={token} user={user} />}
      </main>
    </div>
  );
};

export default AdminPanel;
