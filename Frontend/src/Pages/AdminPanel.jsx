import { useState } from "react";
import Navbar from "../components/Navbar";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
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
import AccessLogsTab from "../components/admin/AccessLogsTab";
import AiLearningTab from "../ai-assistant/admin/AiLearningTab";
import { DoctorsTab, OrdersTab, RidersTab, UsersTab } from "../components/admin/PeopleTabs";
import { useAuth } from "../context/useAuth";
import PageHeader from "../components/PageHeader";
import { ShieldCheck as HeaderIcon } from "lucide-react";

const tabs = [
  ["overview", "Overview"],
  ["stores", "Medical stores"],
  ["doctors", "Doctors"],
  ["labs", "Diagnostic labs"],
  ["lab-tests", "Lab tests"],
  ["ambulance", "Ambulance"],
  ["riders", "Delivery partners"],
  ["areas", "Service areas"],
  ["orders", "Orders"],
  ["complaints", "Complaints"],
  ["coupons", "Coupons"],
  ["home-care", "Home care"],
  ["earnings", "Earnings"],
  ["reviews", "Reviews"],
  ["messages", "Messages"],
  ["ai", "AI assistant"],
  ["errors", "Errors"],
  ["access-logs", "Data access log"],
  ["users", "Users"],
];
// Only the owner admin can create and manage other admins.
const ownerTabs = [["admins", "Admins"]];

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

const AdminPanel = () => {
  const { token, user } = useAuth();
  const [tab, setTab] = useState("overview");
  const isAdmin = Boolean(token && user?.role === "admin");

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {!isAdmin ? (
          <AdminsOnly />
        ) : (
          <>
            <PageHeader icon={HeaderIcon} tone="violet" eyebrow="Health Saathi" title="Admin panel" subtitle="Verify partners, manage service areas, moderate reviews and settle payouts." />
            <div role="tablist" className="mt-6 flex gap-2 overflow-x-auto pb-2">
              {[...tabs, ...(user.isOwner ? ownerTabs : [])].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold ${tab === id ? "bg-blue-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-6">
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
              {tab === "earnings" && <EarningsTab token={token} />}
              {tab === "reviews" && <ReviewsTab token={token} />}
              {tab === "messages" && <MessagesTab token={token} />}
              {tab === "ai" && <AiLearningTab token={token} />}
              {tab === "errors" && <ErrorsTab token={token} />}
              {tab === "access-logs" && <AccessLogsTab token={token} />}
              {tab === "users" && <UsersTab token={token} currentUserId={user._id} />}
              {tab === "admins" && user.isOwner && <AdminsTab token={token} />}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default AdminPanel;
