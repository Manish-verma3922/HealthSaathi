import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Building2, Home } from "lucide-react";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import PinPicker from "../components/map/PinPicker";
import { formatReportTime, rupees } from "../components/lab/labLabels";
import { useAuth } from "../context/useAuth";
import { useLocation } from "../context/useLocation";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { payForLabBooking } from "../utils/razorpayCheckout";
import { api } from "../api/client";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const inputClass = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm";
const IST_OFFSET_MS = 330 * 60_000;
const nextDays = (count) => Array.from({ length: count }, (_, index) => {
  const date = new Date(Date.now() + IST_OFFSET_MS + index * 86_400_000);
  return date.toISOString().slice(0, 10);
});
const dayLabel = (text, index) => {
  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";
  return new Date(`${text}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
};
const timeLabel = (value) => new Date(value).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

const LabBook = () => {
  const { testId, labId } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const { location } = useLocation();
  const [test, setTest] = useState(null);
  const [option, setOption] = useState(null);
  const [members, setMembers] = useState([]);
  const [payments, setPayments] = useState({ online: false });
  const days = useMemo(() => nextDays(7), []);
  const [date, setDate] = useState(days[0]);
  const [slots, setSlots] = useState(null);
  const [homeSettings, setHomeSettings] = useState(null);
  const [form, setForm] = useState({ collectionType: "home", scheduledAt: "", address: location?.address ?? "", memberId: "", paymentMethod: "cod", sharedWithDoctors: true, patientNote: "" });
  // Until the patient moves the pin, follow GPS (it often arrives after the page opens).
  const [pickedPin, setPin] = useState(null);
  const pin = useMemo(
    () => pickedPin ?? (Number.isFinite(location?.latitude) ? { latitude: location.latitude, longitude: location.longitude } : null),
    [pickedPin, location],
  );
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  useDocumentTitle(test ? `Book ${test.name}` : "Book lab test");

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/lab-tests/${encodeURIComponent(testId)}`, { signal: controller.signal })
      .then((data) => {
        setTest(data.test);
        const found = data.labs.find((item) => item.lab._id === labId) ?? null;
        setOption(found);
        if (found && !found.homeCollection) setForm((current) => ({ ...current, collectionType: "lab_visit" }));
      })
      .catch((requestError) => requestError.name !== "AbortError" && setError(requestError.message));
    api.get("/payments/config", { signal: controller.signal }).then((data) => setPayments(data.methods ?? {})).catch(() => {});
    if (token) api.get("/family", { token, signal: controller.signal }).then((data) => setMembers(data.members ?? [])).catch(() => {});
    return () => controller.abort();
  }, [testId, labId, token]);

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/lab-bookings/labs/${labId}/slots?date=${date}`, { signal: controller.signal })
      .then((data) => {
        setSlots(data.slots);
        setHomeSettings(data.homeCollection);
      })
      .catch(() => setSlots([]));
    return () => controller.abort();
  }, [labId, date]);

  if (!token || user?.role !== "patient") {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <SignInRequired title="Sign in to book lab tests" message="Book tests for yourself or your family and get reports online." />
      </div>
    );
  }

  const isHome = form.collectionType === "home";
  const submit = async (event) => {
    event.preventDefault();
    if (!form.scheduledAt) return setError("Choose a time slot.");
    if (isHome && !pin) return setError("Pin your address on the map.");
    setError("");
    setIsSaving(true);
    try {
      const result = await api.post("/lab-bookings", {
        labId,
        testIds: [test._id],
        collectionType: form.collectionType,
        scheduledAt: form.scheduledAt,
        ...(isHome ? { address: form.address, ...pin } : {}),
        memberId: form.memberId || undefined,
        paymentMethod: form.paymentMethod,
        sharedWithDoctors: form.sharedWithDoctors,
        patientNote: form.patientNote,
      }, { token });
      if (result.checkout) {
        try {
          await payForLabBooking({ bookingId: result.booking._id, checkout: result.checkout, token });
        } catch (paymentError) {
          setError(paymentError.message);
        }
      }
      navigate(`/lab-bookings/${result.booking._id}`);
    } catch (requestError) {
      setError(requestError.message);
      setIsSaving(false);
    }
    return undefined;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Link to={`/lab-tests/${testId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700"><ArrowLeft size={16} /> Back to test</Link>
        {error && !test && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {test && !option && <p role="alert" className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">This lab no longer offers this test. Go back and choose another lab.</p>}

        {test && option && (
          <form onSubmit={submit} className="mt-5 space-y-6" aria-label="Book lab test">
            <header className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <h1 className="text-2xl font-extrabold text-slate-950">{test.name}</h1>
              <p className="mt-1 text-sm text-slate-600">{option.lab.labName} · {option.lab.labAddress}, {option.lab.city}</p>
              <p className="mt-2 text-sm text-slate-700">
                <strong className="text-xl text-slate-950">{rupees(option.price)}</strong> · report in {formatReportTime(option.reportTimeHours)}
                {test.fastingRequired && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">Fasting {test.fastingHours} hrs</span>}
              </p>
              {test.preparation && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">{test.preparation}</p>}
            </header>

            <fieldset>
              <legend className="text-sm font-semibold text-slate-800">How do you want to give the sample?</legend>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {[
                  ["home", Home, "Home collection", option.homeCollection ? `From ${rupees(homeSettings?.baseCharge ?? 0)}${homeSettings?.perKmCharge ? ` + ${rupees(homeSettings.perKmCharge)}/km` : ""}, within ${homeSettings?.radiusKm ?? "–"} km` : "Not available for this test"],
                  ["lab_visit", Building2, "Visit the lab", "No extra charge"],
                ].map(([value, Icon, title, hint]) => (
                  <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${form.collectionType === value ? "border-violet-400 bg-violet-50 ring-2 ring-violet-100" : "border-slate-200 bg-white"} ${value === "home" && !option.homeCollection ? "pointer-events-none opacity-50" : ""}`}>
                    <input type="radio" name="collectionType" value={value} checked={form.collectionType === value} onChange={() => set("collectionType", value)} disabled={value === "home" && !option.homeCollection} className="sr-only" />
                    <Icon size={20} className="mt-0.5 text-violet-700" />
                    <span><span className="block font-bold text-slate-950">{title}</span><span className="text-xs text-slate-600">{hint}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>

            <section>
              <p className="text-sm font-semibold text-slate-800">Date and time</p>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Date">
                {days.map((day, index) => (
                  <button key={day} type="button" aria-pressed={date === day} onClick={() => { setDate(day); set("scheduledAt", ""); }} className={`shrink-0 rounded-xl px-3 py-2 text-sm font-semibold ${date === day ? "bg-slate-950 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
                    {dayLabel(day, index)}
                  </button>
                ))}
              </div>
              {slots === null ? (
                <LoadingSkeleton label="Loading slots…" variant="chips" rows={6} />
              ) : slots.filter((slot) => slot.isAvailable).length === 0 ? (
                <p className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-600">No free slots on this day. Try another date.</p>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5" role="group" aria-label="Time slot">
                  {slots.filter((slot) => slot.isAvailable).map((slot) => (
                    <button key={slot.startsAt} type="button" aria-pressed={form.scheduledAt === slot.startsAt} onClick={() => set("scheduledAt", slot.startsAt)} className={`rounded-xl px-2 py-2 text-sm font-semibold ${form.scheduledAt === slot.startsAt ? "bg-violet-700 text-white" : "bg-white text-slate-800 ring-1 ring-slate-200 hover:ring-violet-300"}`}>
                      {timeLabel(slot.startsAt)}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {isHome && (
              <section>
                <p className="text-sm font-semibold text-slate-800">Collection address</p>
                <div className="mt-2"><PinPicker value={pin} onChange={setPin} kind="home" initialQuery={location?.address ?? ""} className="h-60" /></div>
                <label className="mt-2 block text-sm text-slate-700">
                  House no., street, landmark
                  <input required value={form.address} onChange={(event) => set("address", event.target.value)} className={inputClass} />
                </label>
              </section>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {members.length > 0 && (
                <label className="block text-sm font-semibold text-slate-800">
                  Patient
                  <select value={form.memberId} onChange={(event) => set("memberId", event.target.value)} className={inputClass}>
                    <option value="">Myself ({user.fullName})</option>
                    {members.map((member) => <option key={member._id} value={member._id}>{member.fullName} ({member.relation})</option>)}
                  </select>
                </label>
              )}
              <label className="block text-sm font-semibold text-slate-800">
                Note for the lab (optional)
                <input value={form.patientNote} onChange={(event) => set("patientNote", event.target.value)} placeholder="e.g. call before coming" className={inputClass} />
              </label>
            </div>

            <fieldset>
              <legend className="text-sm font-semibold text-slate-800">Payment</legend>
              <div className="mt-2 flex flex-wrap gap-3">
                <label className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-slate-200">
                  <input type="radio" name="paymentMethod" checked={form.paymentMethod === "cod"} onChange={() => set("paymentMethod", "cod")} /> Pay at collection / lab
                </label>
                <label className={`flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-slate-200 ${payments.online ? "" : "opacity-50"}`}>
                  <input type="radio" name="paymentMethod" disabled={!payments.online} checked={form.paymentMethod === "online"} onChange={() => set("paymentMethod", "online")} /> Pay online now
                </label>
              </div>
            </fieldset>

            <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
              <input type="checkbox" checked={form.sharedWithDoctors} onChange={(event) => set("sharedWithDoctors", event.target.checked)} className="mt-1" />
              <span>Let my Health Saathi doctors see this report during consultations. You can turn this off any time.</span>
            </label>

            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button type="submit" disabled={isSaving} className="w-full rounded-2xl bg-violet-700 px-6 py-4 text-base font-bold text-white hover:bg-violet-800 disabled:opacity-60">
              {isSaving ? "Booking…" : `Book for ${rupees(option.price)}${isHome ? " + collection charge" : ""}`}
            </button>
          </form>
        )}
      </main>
    </div>
  );
};

export default LabBook;
