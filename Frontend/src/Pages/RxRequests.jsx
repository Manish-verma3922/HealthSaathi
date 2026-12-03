import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, FileUp, MapPin, ScrollText, Store, X } from "lucide-react";
import PatientPage from "../components/account/PatientPage";
import PersonSelect from "../components/family/PersonSelect";
import { useFamily } from "../components/family/useFamily";
import { useAuth } from "../context/useAuth";
import { useCart } from "../context/useCart";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";
import { readFileForUpload } from "../utils/readFileForUpload";
import { toCartItem } from "../utils/cartItem";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const STATUS = {
  requested: ["Waiting for the pharmacy", "bg-amber-100 text-amber-900"],
  quoted: ["Price list ready", "bg-emerald-100 text-emerald-800"],
  declined: ["Pharmacy could not fill it", "bg-red-100 text-red-800"],
  accepted: ["Accepted", "bg-indigo-100 text-indigo-800"],
  cancelled: ["Cancelled", "bg-slate-100 text-slate-600"],
  expired: ["Expired", "bg-slate-100 text-slate-600"],
};

// Send a prescription photo to a nearby pharmacy; they make the cart and send a price list.
const RxRequests = () => {
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const { replaceItems } = useCart();
  const { location, openLocationPicker } = useLocation();
  const isPatient = Boolean(token && user?.role === "patient");
  const { members } = useFamily(token, isPatient);
  const [pharmacies, setPharmacies] = useState([]);
  const [requests, setRequests] = useState(null);
  const [pharmacyId, setPharmacyId] = useState("");
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [memberId, setMemberId] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ error: "", message: "" });

  const load = useCallback(() => api.get("/rx-requests", { token }).then((result) => setRequests(result.requests)).catch(() => setRequests([])), [token]);
  useEffect(() => {
    if (isPatient) load();
  }, [isPatient, load]);

  useEffect(() => {
    if (!location) return undefined;
    const controller = new AbortController();
    api.get(`/pharmacies?latitude=${location.latitude}&longitude=${location.longitude}`, { signal: controller.signal })
      .then((result) => setPharmacies(result.pharmacies ?? []))
      .catch(() => {});
    return () => controller.abort();
  }, [location]);

  const send = async (event) => {
    event.preventDefault();
    if (!file || !pharmacyId) return;
    setBusy(true);
    setNotice({ error: "", message: "" });
    try {
      const { prescription } = await api.post("/prescriptions", await readFileForUpload(file), { token });
      const result = await api.post("/rx-requests", { pharmacyId, prescriptionId: prescription._id, note, ...(memberId && { memberId }) }, { token });
      setNotice({ error: "", message: result.message });
      setFile(null);
      setNote("");
      await load();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setBusy(false);
    }
  };

  const accept = async (request) => {
    try {
      const result = await api.post(`/rx-requests/${request._id}/accept`, undefined, { token });
      replaceItems(result.cart.map((medicine) => toCartItem(medicine, medicine.pharmacy, medicine.quantity)));
      navigate(`/checkout?prescription=${result.prescriptionId}`);
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    }
  };

  const cancel = async (request) => {
    try {
      await api.patch(`/rx-requests/${request._id}/cancel`, undefined, { token });
      await load();
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    }
  };

  return (
    <PatientPage icon={ScrollText} tone="emerald" title="Order with prescription" subtitle="Just send a photo of your prescription. The pharmacist picks the medicines and sends you the price.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <form onSubmit={send} className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-950">Send a prescription</h2>
          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 p-6 text-center text-sm text-emerald-900">
            <FileUp size={28} />
            {file ? <span className="font-semibold">{file.name}</span> : <span>Tap to choose a photo or PDF of the prescription</span>}
            <input type="file" accept="image/*,application/pdf" className="sr-only" aria-label="Prescription file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
          <label className="mt-4 block text-sm font-semibold text-slate-700">Pharmacy
            {location ? (
              <select required value={pharmacyId} onChange={(event) => setPharmacyId(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm">
                <option value="">Choose a nearby pharmacy</option>
                {pharmacies.map((pharmacy) => (
                  <option key={pharmacy._id} value={pharmacy._id}>{pharmacy.name}{pharmacy.distance != null ? ` · ${pharmacy.distance} km` : ""}</option>
                ))}
              </select>
            ) : (
              <button type="button" onClick={openLocationPicker} className="mt-1 flex w-full items-center gap-2 rounded-xl border border-slate-300 px-3 py-2.5 text-left text-sm text-slate-600"><MapPin size={16} /> Set your location to see pharmacies</button>
            )}
          </label>
          <label className="mt-4 block text-sm font-semibold text-slate-700">Note for the pharmacist <span className="font-normal text-slate-500">(optional)</span>
            <textarea rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder="e.g. 1 month supply, generic is fine" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
          </label>
          <div className="mt-4"><PersonSelect id="rx-person" label="For" members={members} value={memberId} onChange={setMemberId} /></div>
          {notice.message && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice.message}</p>}
          {notice.error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice.error}</p>}
          <button type="submit" disabled={busy || !file || !pharmacyId} className="mt-4 w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">{busy ? "Sending…" : "Send to pharmacy"}</button>
        </form>

        <section>
          <h2 className="text-lg font-bold text-slate-950">Your requests</h2>
          {!requests ? <LoadingSkeleton label="Loading…" /> : requests.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">No requests yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {requests.map((request) => {
                const [label, className] = STATUS[request.status] ?? [request.status, "bg-slate-100"];
                return (
                  <li key={request._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="flex items-center gap-2 font-bold text-slate-950"><Store size={16} className="text-emerald-600" /> {request.pharmacy?.name}</p>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${className}`}>{label}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">Sent {new Date(request.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}{request.patientName ? ` · for ${request.patientName}` : ""}</p>
                    {request.items?.length > 0 && (
                      <ul className="mt-3 divide-y divide-slate-100 rounded-xl bg-slate-50 px-3 text-sm">
                        {request.items.map((item) => (
                          <li key={item.medicine} className="flex justify-between py-2"><span>{item.name} × {item.quantity}</span><span className="font-semibold">₹{item.unitPrice * item.quantity}</span></li>
                        ))}
                        <li className="flex justify-between py-2 font-bold"><span>Total</span><span>₹{request.total}</span></li>
                      </ul>
                    )}
                    {request.storeNote && <p className="mt-2 text-sm text-slate-600">Pharmacist: {request.storeNote}</p>}
                    <div className="mt-3 flex gap-2">
                      {request.status === "quoted" && (
                        <button type="button" onClick={() => accept(request)} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white"><CheckCircle2 size={16} /> Accept & checkout</button>
                      )}
                      {["requested", "quoted"].includes(request.status) && (
                        <button type="button" onClick={() => cancel(request)} className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"><X size={15} /> Cancel</button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </PatientPage>
  );
};

export default RxRequests;
