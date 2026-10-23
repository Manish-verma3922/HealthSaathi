import { useState } from "react";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import OverviewTab from "../components/admin/OverviewTab";
import StoresTab from "../components/admin/StoresTab";
import AreasTab from "../components/admin/AreasTab";
import { DoctorsTab, OrdersTab, RidersTab, UsersTab } from "../components/admin/PeopleTabs";
import { useAuth } from "../context/useAuth";

const tabs = [
  ["overview", "Overview"],
  ["stores", "Medical stores"],
  ["doctors", "Doctors"],
  ["riders", "Delivery partners"],
  ["areas", "Service areas"],
  ["orders", "Orders"],
  ["users", "Users"],
];

const AdminPanel = () => {
  const { token, user } = useAuth();
  const [tab, setTab] = useState("overview");
  const isAdmin = Boolean(token && user?.role === "admin");

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {!isAdmin ? (
          <SignInRequired title="Admins only" message="Sign in with a Health Saathi admin account to open the admin panel." />
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Health Saathi</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Admin panel</h1>
            <div role="tablist" className="mt-6 flex gap-2 overflow-x-auto pb-2">
              {tabs.map(([id, label]) => (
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
              {tab === "riders" && <RidersTab token={token} />}
              {tab === "areas" && <AreasTab token={token} />}
              {tab === "orders" && <OrdersTab token={token} />}
              {tab === "users" && <UsersTab token={token} currentUserId={user._id} />}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default AdminPanel;
