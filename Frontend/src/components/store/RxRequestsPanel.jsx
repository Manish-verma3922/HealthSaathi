import { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, Minus, Plus, ScrollText, X } from "lucide-react";
import { api } from "../../api/client";
import { openProtectedFile } from "../../utils/openProtectedFile";
import { usePolling } from "../../hooks/usePolling";
import { promptDialog } from "../ui/dialog.js";

// Prescriptions customers sent to this store: open the photo, pick medicines from stock, send a price list.
const QuoteBuilder = ({ request, token, medicines, onDone, onClose }) => {
  const [lines, setLines] = useState([]);
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const matches = useMemo(() => {
    const text = search.trim().toLowerCase();
    return medicines.filter((item) => item.isActive && item.stockQuantity > 0 && (!text || `${item.name} ${item.brand} ${item.composition ?? ""}`.toLowerCase().includes(text))).slice(0, 8);
  }, [medicines, search]);
  const add = (medicine) => setLines((current) => (current.some((line) => line.medicine._id === medicine._id) ? current : [...current, { medicine, quantity: 1 }]));
  const setQty = (id, quantity) => setLines((current) => current.map((line) => (line.medicine._id === id ? { ...line, quantity: Math.max(1, Math.min(20, quantity)) } : line)));
  const total = lines.reduce((sum, line) => sum + line.medicine.price * line.quantity, 0);

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api.post(`/store/rx-requests/${request._id}/quote`, { items: lines.map((line) => ({ medicineId: line.medicine._id, quantity: line.quantity })), note }, { token });
      onDone(result.message);
    } catch (requestError) {
      setError(requestError.message);
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-slate-900">Make the price list</p>
        <button type="button" onClick={onClose} aria-label="Close quote"><X size={18} className="text-slate-400" /></button>
      </div>
      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your stock (name, brand, salt)" className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Search your stock" />
      <div className="mt-2 flex flex-wrap gap-2">
        {matches.map((medicine) => (
          <button key={medicine._id} type="button" onClick={() => add(medicine)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-400">
            + {medicine.name} · ₹{medicine.price}
          </button>
        ))}
      </div>
      {lines.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-xl bg-white px-3 text-sm">
          {lines.map((line) => (
            <li key={line.medicine._id} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 truncate">{line.medicine.name}</span>
              <span className="flex items-center gap-1.5">
                <button type="button" aria-label={`Less ${line.medicine.name}`} onClick={() => setQty(line.medicine._id, line.quantity - 1)} className="rounded border p-0.5"><Minus size={12} /></button>
                <span className="w-6 text-center font-bold">{line.quantity}</span>
                <button type="button" aria-label={`More ${line.medicine.name}`} onClick={() => setQty(line.medicine._id, line.quantity + 1)} className="rounded border p-0.5"><Plus size={12} /></button>
                <span className="w-16 text-right font-semibold">₹{line.medicine.price * line.quantity}</span>
                <button type="button" aria-label={`Remove ${line.medicine.name}`} onClick={() => setLines((current) => current.filter((item) => item !== line))}><X size={14} className="text-slate-400" /></button>
              </span>
            </li>
          ))}
          <li className="flex justify-between py-2 font-bold"><span>Total</span><span>₹{total}</span></li>
        </ul>
      )}
      <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Note for the customer (optional)" className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Note for the customer" />
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <button type="button" disabled={busy || !lines.length} onClick={send} className="mt-3 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "Sending…" : "Send price list"}</button>
    </div>
  );
};

const RxRequestsPanel = ({ token }) => {
  const load = useCallback((signal) => api.get("/store/rx-requests?status=open", { token, signal }), [token]);
  const { data, refresh } = usePolling(load, 30_000);
  const [medicines, setMedicines] = useState([]);
  const [quoting, setQuoting] = useState("");
  const [message, setMessage] = useState("");
  const requests = data?.requests ?? [];

  useEffect(() => {
    if (!quoting || medicines.length) return;
    api.get("/store/medicines", { token }).then((result) => setMedicines(result.medicines ?? [])).catch(() => {});
  }, [quoting, medicines.length, token]);

  if (!requests.length && !message) return null;

  const decline = async (request) => {
    const note = await promptDialog({ title: "Decline this prescription", message: "Reason for the customer (optional):", defaultValue: "Some medicines are not in stock.", confirmLabel: "Decline" });
    if (note === null) return;
    await api.patch(`/store/rx-requests/${request._id}/decline`, { note }, { token }).catch(() => {});
    refresh();
  };

  return (
    <section className="mt-6 rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm" aria-labelledby="rx-requests-heading">
      <h2 id="rx-requests-heading" className="flex items-center gap-2 text-lg font-bold text-slate-950"><ScrollText className="text-emerald-600" size={20} /> Prescriptions to quote ({requests.length})</h2>
      {message && <p role="status" className="mt-2 rounded-xl bg-emerald-50 p-2 text-sm text-emerald-900">{message}</p>}
      <ul className="mt-3 space-y-3">
        {requests.map((request) => (
          <li key={request._id} className="rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{request.patientName || request.patient?.fullName} · {request.patient?.mobile}</p>
                <p className="text-xs text-slate-500">{new Date(request.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}{request.status === "quoted" ? " · price list sent" : ""}</p>
                {request.note && <p className="mt-1 text-sm text-slate-700">“{request.note}”</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => openProtectedFile(`/prescriptions/${request.prescription?._id ?? request.prescription}/file`, token)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700"><FileText size={15} /> Prescription</button>
                <button type="button" onClick={() => setQuoting(request._id)} className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white">{request.status === "quoted" ? "Edit price list" : "Make price list"}</button>
                <button type="button" onClick={() => decline(request)} className="rounded-xl px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Decline</button>
              </div>
            </div>
            {quoting === request._id && (
              <QuoteBuilder request={request} token={token} medicines={medicines} onClose={() => setQuoting("")} onDone={(text) => { setQuoting(""); setMessage(text); refresh(); }} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default RxRequestsPanel;
