import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, AlarmClock, AlertTriangle, ArrowRight, CalendarDays, Droplet, HeartHandshake, ScrollText, Syringe, Wallet } from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { FLAG_STYLE } from "../health/vitalsText";

const shortDate = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
const dayOnly = (value) => (value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");

const Tile = ({ to, icon: Icon, tone, label, value, hint, flag }) => (
  <Link
    to={to}
    className="group relative flex flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-900/10"
  >
    <div className="flex items-center justify-between">
      <span className={`flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-md ${tone}`}>
        <Icon size={19} />
      </span>
      {flag && FLAG_STYLE[flag] && (
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${FLAG_STYLE[flag].className}`}>{FLAG_STYLE[flag].label}</span>
      )}
    </div>
    <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
    <p className="mt-1 text-lg font-extrabold text-slate-950">{value}</p>
    {hint && <p className="mt-0.5 text-sm text-slate-600">{hint}</p>}
    <ArrowRight size={16} className="absolute bottom-5 right-5 text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-600" />
  </Link>
);

// Logged-in patients see one summary of their health tools at the top of the home page.
const MyHealthToday = () => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!isPatient) return undefined;
    const controller = new AbortController();
    api.get("/my-health", { token, signal: controller.signal }).then(setData).catch(() => {});
    return () => controller.abort();
  }, [isPatient, token]);

  if (!isPatient || !data) return null;
  const { doses, vitals, appointment, nextVaccine, wallet, rxRequests, homeCare, lowStock, hasChildren } = data;
  const firstName = user.fullName?.split(" ")[0];

  return (
    <section className="relative bg-gradient-to-b from-indigo-50/60 to-white py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-indigo-700 ring-1 ring-indigo-100">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" /> My health today
            </p>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Hi {firstName}, <span className="text-gradient">here's your day.</span>
            </h2>
          </div>
          <Link to="/health-records" className="text-sm font-semibold text-indigo-700 hover:text-indigo-900">Health records →</Link>
        </div>

        {lowStock?.length > 0 && (
          <Link to="/reminders" className="mt-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle size={18} className="shrink-0" />
            <span>
              Running low: <strong>{lowStock.map((item) => `${item.medicineName} (${item.pillsLeft} left)`).join(", ")}</strong>. Reorder soon.
            </span>
          </Link>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile
            to="/reminders"
            icon={AlarmClock}
            tone="bg-gradient-to-br from-violet-500 to-indigo-600"
            label="Today's doses"
            value={doses.total ? `${doses.taken} of ${doses.total} taken` : "No reminders"}
            hint={doses.next ? `Next: ${doses.next.medicineName} at ${doses.next.time}` : doses.total ? "All done for today 🎉" : "Add a medicine reminder"}
          />
          <Tile
            to="/vitals"
            icon={Activity}
            tone="bg-gradient-to-br from-rose-500 to-pink-600"
            label="Blood pressure"
            value={vitals.bp ? `${vitals.bp.systolic}/${vitals.bp.diastolic} mmHg` : "Not recorded"}
            hint={vitals.bp ? shortDate(vitals.bp.takenAt) : "Note your first reading"}
            flag={vitals.bp?.flag}
          />
          <Tile
            to="/vitals"
            icon={Droplet}
            tone="bg-gradient-to-br from-amber-500 to-orange-600"
            label="Blood sugar"
            value={vitals.sugar ? `${vitals.sugar.value} mg/dL` : "Not recorded"}
            hint={vitals.sugar ? shortDate(vitals.sugar.takenAt) : "Track fasting & after meal"}
            flag={vitals.sugar?.flag}
          />
          <Tile
            to="/my-appointments"
            icon={CalendarDays}
            tone="bg-gradient-to-br from-blue-500 to-cyan-600"
            label="Next appointment"
            value={appointment ? `Dr. ${appointment.doctor?.name ?? ""}`.trim() : "None booked"}
            hint={appointment ? shortDate(appointment.scheduledAt) : "Find a doctor"}
          />
          {hasChildren && (
            <Tile
              to="/vaccinations"
              icon={Syringe}
              tone="bg-gradient-to-br from-emerald-500 to-teal-600"
              label="Next vaccine"
              value={nextVaccine ? nextVaccine.name : "All up to date"}
              hint={nextVaccine ? `${nextVaccine.personName} · due ${dayOnly(nextVaccine.dueDate)}${nextVaccine.overdue ? ` · ${nextVaccine.overdue} overdue` : ""}` : ""}
            />
          )}
          <Tile
            to="/wallet"
            icon={Wallet}
            tone="bg-gradient-to-br from-indigo-500 to-violet-600"
            label="Wallet"
            value={`₹${wallet.balance ?? 0}`}
            hint="Refer friends, earn credit"
          />
          {rxRequests.open > 0 && (
            <Tile
              to="/rx-requests"
              icon={ScrollText}
              tone="bg-gradient-to-br from-teal-500 to-emerald-600"
              label="Prescription orders"
              value={rxRequests.quoted ? `${rxRequests.quoted} quote${rxRequests.quoted > 1 ? "s" : ""} ready` : `${rxRequests.open} waiting`}
              hint={rxRequests.quoted ? "Review and accept" : "Pharmacist is preparing your cart"}
            />
          )}
          {homeCare && (
            <Tile
              to="/home-care"
              icon={HeartHandshake}
              tone="bg-gradient-to-br from-pink-500 to-rose-600"
              label="Home care"
              value={homeCare.serviceName}
              hint={`${shortDate(homeCare.scheduledAt)} · ${homeCare.status}`}
            />
          )}
        </div>
      </div>
    </section>
  );
};

export default MyHealthToday;
