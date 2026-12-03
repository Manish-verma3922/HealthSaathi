import { useCallback, useState } from "react";
import { FileUp, FlaskConical, Phone } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import SignInRequired from "../components/account/SignInRequired";
import { CATEGORY_LABELS, LAB_STATUS_LABELS, formatSlot, rupees } from "../components/lab/labLabels";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { openProtectedFile } from "../utils/openProtectedFile";
import { readFileForUpload } from "../utils/readFileForUpload";
import { api } from "../api/client";
import { promptDialog } from "../components/ui/dialog.js";

const inputClass = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const BookingCard = ({ booking, token, onChange }) => {
  const [message, setMessage] = useState("");
  const [collector, setCollector] = useState({ name: "", mobile: "" });
  const [verified, setVerified] = useState(false);
  const move = async (status, extra = {}) => {
    try {
      const result = await api.patch(`/lab-partner/bookings/${booking._id}`, { status, ...extra }, { token });
      setMessage(result.message);
      onChange();
    } catch (error) {
      setMessage(error.message);
    }
  };
  const withReason = async (status, question) => {
    const note = await promptDialog({ message: question });
    if (note) move(status, { note });
  };
  const upload = async (file) => {
    if (!file) return;
    try {
      if (file.type !== "application/pdf") throw new Error("Reports must be PDF files.");
      const { fileName, data } = await readFileForUpload(file);
      const result = await api.post(`/lab-partner/bookings/${booking._id}/report`, { fileName, data, confirmVerified: verified }, { token });
      setMessage(result.message);
      onChange();
    } catch (error) {
      setMessage(error.message);
    }
  };
  const { status } = booking;

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-bold text-slate-950">{booking.items.map((item) => item.name).join(", ")}</p>
          <p className="text-sm text-slate-600">
            {booking.patientName} · {formatSlot(booking.scheduledAt)} · {booking.collectionType === "home" ? "Home collection" : "Lab visit"}
          </p>
          {booking.collectionType === "home" && <p className="text-sm text-slate-600">{booking.address}</p>}
          {booking.patientNote && <p className="text-sm text-amber-800">Note: {booking.patientNote}</p>}
          <p className="mt-1 text-sm text-slate-700">{rupees(booking.total)} · {booking.paymentMethod === "online" ? "Paid online" : "Collect payment"}</p>
        </div>
        <div className="text-right">
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-800">{LAB_STATUS_LABELS[status]}</span>
          {booking.patient?.mobile && (
            <a href={`tel:${booking.patient.mobile}`} className="mt-2 flex items-center justify-end gap-1 text-sm font-semibold text-blue-700"><Phone size={13} /> {booking.patient.mobile}</a>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-2">
        {status === "pending" && (
          <>
            <button type="button" onClick={() => move("confirmed")} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white">Confirm</button>
            <button type="button" onClick={() => withReason("rejected", "Why can't you take this booking?")} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700">Decline</button>
          </>
        )}
        {["confirmed", "rescheduled"].includes(status) && booking.collectionType === "home" && (
          <form onSubmit={(event) => { event.preventDefault(); move("collector_assigned", { collector }); }} className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-semibold text-slate-700">Collector name<input value={collector.name} onChange={(event) => setCollector({ ...collector, name: event.target.value })} className={inputClass} /></label>
            <label className="text-xs font-semibold text-slate-700">Mobile<input inputMode="numeric" value={collector.mobile} onChange={(event) => setCollector({ ...collector, mobile: event.target.value.replace(/\D/g, "").slice(0, 10) })} className={inputClass} /></label>
            <button type="submit" className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white">Assign collector</button>
          </form>
        )}
        {(["collector_assigned"].includes(status) || (status === "confirmed" && booking.collectionType === "lab_visit")) && (
          <button type="button" onClick={() => move("sample_collected")} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white">Sample collected</button>
        )}
        {status === "sample_collected" && (
          <button type="button" onClick={() => move("processing")} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Mark testing in progress</button>
        )}
        {["sample_collected", "processing"].includes(status) && (
          <button type="button" onClick={() => withReason("sample_rejected", "Why must the sample be taken again?")} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700">Sample rejected</button>
        )}
        {status === "report_ready" && (
          <button type="button" onClick={() => move("completed")} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white">Complete</button>
        )}
      </div>

      {["sample_collected", "processing", "report_ready"].includes(status) && (
        <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
          <label className="flex items-start gap-2 text-slate-700">
            <input type="checkbox" checked={verified} onChange={(event) => setVerified(event.target.checked)} className="mt-1" />
            The pathologist has checked and signed this report.
          </label>
          <label className={`mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 font-bold ${verified ? "bg-violet-700 text-white" : "pointer-events-none bg-slate-200 text-slate-500"}`}>
            <FileUp size={15} /> {booking.hasReport ? "Replace report (PDF)" : "Upload report (PDF)"}
            <input type="file" accept="application/pdf" className="sr-only" aria-label="Upload report PDF" disabled={!verified} onChange={(event) => upload(event.target.files?.[0])} />
          </label>
          {booking.hasReport && (
            <button type="button" onClick={() => openProtectedFile(`/lab-bookings/${booking._id}/report`, token).catch((error) => setMessage(error.message))} className="ml-2 text-sm font-semibold text-blue-700">View uploaded report</button>
          )}
        </div>
      )}
      {message && <p role="status" className="mt-3 text-sm text-slate-700">{message}</p>}
    </li>
  );
};

const Bookings = ({ token }) => {
  const [scope, setScope] = useState("active");
  const load = useCallback((signal) => api.get(`/lab-partner/bookings?scope=${scope}`, { token, signal }), [scope, token]);
  const { data, error, refresh } = usePolling(load, 20_000);
  return (
    <section>
      <div className="flex gap-2" role="group" aria-label="Bookings">
        {[["active", "To do"], ["done", "Done"]].map(([value, label]) => (
          <button key={value} type="button" aria-pressed={scope === value} onClick={() => setScope(value)} className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${scope === value ? "bg-slate-950 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{label}</button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {data && (data.bookings.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">No bookings here.</p>
      ) : (
        <ul className="mt-4 space-y-3">{data.bookings.map((booking) => <BookingCard key={booking._id} booking={booking} token={token} onChange={refresh} />)}</ul>
      ))}
    </section>
  );
};

const OfferingRow = ({ test, offering, token, onChange }) => {
  const [form, setForm] = useState({ price: offering?.price ?? "", mrp: offering?.mrp ?? "", homeCollection: offering?.homeCollection ?? true });
  const [message, setMessage] = useState("");
  const save = async (event) => {
    event.preventDefault();
    try {
      const result = await api.put(`/lab-partner/offerings/${test._id}`, { price: Number(form.price), mrp: form.mrp === "" ? null : Number(form.mrp), homeCollection: form.homeCollection, isAvailable: true }, { token });
      setMessage(result.message);
      onChange();
    } catch (error) {
      setMessage(error.message);
    }
  };
  const remove = async () => {
    await api.delete(`/lab-partner/offerings/${test._id}`, { token }).catch(() => {});
    onChange();
  };
  return (
    <li className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <div className="min-w-[12rem] flex-1">
          <p className="font-semibold text-slate-900">{test.name}</p>
          <p className="text-xs text-slate-500">{CATEGORY_LABELS[test.category] ?? test.category}{test.isPackage && " · Package"}</p>
        </div>
        <label className="w-24 text-xs font-semibold text-slate-700">Your price ₹<input aria-label={`Price for ${test.name}`} type="number" min="1" required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} className={inputClass} /></label>
        <label className="w-24 text-xs font-semibold text-slate-700">MRP ₹<input type="number" min="1" value={form.mrp} onChange={(event) => setForm({ ...form, mrp: event.target.value })} className={inputClass} /></label>
        <label className="flex items-center gap-1.5 pb-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={form.homeCollection} onChange={(event) => setForm({ ...form, homeCollection: event.target.checked })} /> Home collection</label>
        <button type="submit" className="rounded-xl bg-violet-700 px-3 py-2 text-sm font-bold text-white">{offering ? "Save" : "Offer"}</button>
        {offering && <button type="button" onClick={remove} className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700">Remove</button>}
      </form>
      {message && <p role="status" className="mt-1 text-xs text-slate-600">{message}</p>}
    </li>
  );
};

const TestsAndPrices = ({ data, token, onChange }) => {
  const [search, setSearch] = useState("");
  const byTest = new Map(data.offerings.map((offering) => [offering.test._id, offering]));
  const shown = data.catalogue.filter((test) => test.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <section>
      <p className="text-sm text-slate-600">You offer {data.offerings.length} tests. Patients compare your price with other labs.</p>
      <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tests…" aria-label="Search tests" className={`${inputClass} mt-3 max-w-sm`} />
      <ul className="mt-3 space-y-2">
        {shown.map((test) => <OfferingRow key={test._id} test={test} offering={byTest.get(test._id)} token={token} onChange={onChange} />)}
      </ul>
    </section>
  );
};

const Settings = ({ lab, token, onChange }) => {
  const [home, setHome] = useState(lab.homeCollection ?? { isAvailable: false, radiusKm: 8, baseCharge: 50, perKmCharge: 0 });
  const first = lab.availability?.weekly?.[0];
  const [hours, setHours] = useState({
    days: lab.availability?.weekly?.length ? [...new Set(lab.availability.weekly.map((range) => range.day))] : [1, 2, 3, 4, 5, 6],
    start: first?.start ?? "07:00",
    end: first?.end ?? "19:00",
    slotMinutes: lab.availability?.slotMinutes ?? 30,
    slotCapacity: lab.availability?.slotCapacity ?? 3,
  });
  const [message, setMessage] = useState("");
  const save = async (event) => {
    event.preventDefault();
    try {
      const result = await api.patch("/lab-partner/settings", {
        homeCollection: { ...home, radiusKm: Number(home.radiusKm), baseCharge: Number(home.baseCharge), perKmCharge: Number(home.perKmCharge) },
        availability: {
          slotMinutes: Number(hours.slotMinutes),
          slotCapacity: Number(hours.slotCapacity),
          weekly: hours.days.map((day) => ({ day, start: hours.start, end: hours.end })),
        },
      }, { token });
      setMessage(result.message);
      onChange();
    } catch (error) {
      setMessage(error.message);
    }
  };
  const toggleDay = (day) => setHours((current) => ({ ...current, days: current.days.includes(day) ? current.days.filter((item) => item !== day) : [...current.days, day].sort() }));
  return (
    <form onSubmit={save} className="space-y-6 rounded-3xl bg-white p-5 ring-1 ring-slate-200" aria-label="Lab settings">
      <fieldset>
        <legend className="font-bold text-slate-950">Opening hours</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {DAYS.map((label, day) => (
            <label key={label} className={`cursor-pointer rounded-full px-3 py-1 text-sm ${hours.days.includes(day) ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-700"}`}>
              <input type="checkbox" className="sr-only" checked={hours.days.includes(day)} onChange={() => toggleDay(day)} />{label}
            </label>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className="text-sm text-slate-700">Opens<input type="time" value={hours.start} onChange={(event) => setHours({ ...hours, start: event.target.value })} className={inputClass} /></label>
          <label className="text-sm text-slate-700">Closes<input type="time" value={hours.end} onChange={(event) => setHours({ ...hours, end: event.target.value })} className={inputClass} /></label>
          <label className="text-sm text-slate-700">Slot length
            <select value={hours.slotMinutes} onChange={(event) => setHours({ ...hours, slotMinutes: event.target.value })} className={inputClass}>
              {[15, 20, 30, 45, 60].map((value) => <option key={value} value={value}>{value} min</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-700">Bookings per slot<input type="number" min="1" max="50" value={hours.slotCapacity} onChange={(event) => setHours({ ...hours, slotCapacity: event.target.value })} className={inputClass} /></label>
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-bold text-slate-950">Home sample collection</legend>
        <label className="mt-2 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={home.isAvailable} onChange={(event) => setHome({ ...home, isAvailable: event.target.checked })} /> We collect samples from homes</label>
        {home.isAvailable && (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="text-sm text-slate-700">Up to (km)<input type="number" min="1" max="50" value={home.radiusKm} onChange={(event) => setHome({ ...home, radiusKm: event.target.value })} className={inputClass} /></label>
            <label className="text-sm text-slate-700">Visit charge ₹<input type="number" min="0" value={home.baseCharge} onChange={(event) => setHome({ ...home, baseCharge: event.target.value })} className={inputClass} /></label>
            <label className="text-sm text-slate-700">Per km ₹<input type="number" min="0" value={home.perKmCharge} onChange={(event) => setHome({ ...home, perKmCharge: event.target.value })} className={inputClass} /></label>
          </div>
        )}
      </fieldset>
      <button type="submit" className="rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-bold text-white">Save settings</button>
      {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
    </form>
  );
};

const LabDashboard = () => {
  const { token, user } = useAuth();
  const isLab = user?.role === "lab_partner";
  const [tab, setTab] = useState("bookings");
  const load = useCallback((signal) => api.get("/lab-partner/status", { token, signal }), [token]);
  const { data, error, refresh } = usePolling(load, 60_000, Boolean(token && isLab));

  if (!token || !isLab) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <SignInRequired title="Lab dashboard" message="Sign in with your diagnostic lab account." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader tone="violet" icon={FlaskConical} eyebrow="Lab dashboard" title={data?.lab?.labName ?? "Your lab"} subtitle="Set your prices and hours, handle bookings and upload verified reports." />
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {data && !data.lab.isListed && (
          <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Your lab is waiting for verification. Set your prices and hours now; patients can book once our team approves you.
            Upload your lab licence from your <a href="/profile" className="font-semibold underline">Profile</a> page.
          </p>
        )}
        {data && (
          <>
            <div role="tablist" className="mt-6 flex gap-2">
              {[["bookings", `Bookings${data.counts.pending ? ` (${data.counts.pending} new)` : ""}`], ["tests", "Tests & prices"], ["settings", "Hours & collection"]].map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === id ? "bg-violet-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{label}</button>
              ))}
            </div>
            <div className="mt-5">
              {tab === "bookings" && <Bookings token={token} />}
              {tab === "tests" && <TestsAndPrices data={data} token={token} onChange={refresh} />}
              {tab === "settings" && <Settings lab={data.lab} token={token} onChange={refresh} />}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default LabDashboard;
