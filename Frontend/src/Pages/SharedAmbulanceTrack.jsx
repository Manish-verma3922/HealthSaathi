import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { HeartPulse, ShieldAlert } from "lucide-react";
import EmergencyNumbers from "../components/ambulance/EmergencyNumbers";
import AmbulanceTrackingView from "../components/ambulance/AmbulanceTrackingView";
import { usePolling } from "../hooks/usePolling";
import { api } from "../api/client";
import { promptDialog } from "../components/ui/dialog.js";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

// The page family members open from the shared link. No sign-in: the secret link is the key.
const SharedAmbulanceTrack = () => {
  const { token } = useParams();
  const load = useCallback((signal) => api.get(`/ambulance/track/${token}`, { signal }), [token]);
  const { data, error } = usePolling(load, 5_000, true, { events: [] });
  const [notice, setNotice] = useState("");
  const tracking = data?.tracking;

  const raise = async () => {
    const message = await promptDialog({ title: "Raise a safety alert", message: "What is wrong? (e.g. ambulance going the wrong way, cannot reach the patient)", confirmLabel: "Send alert", tone: "danger" });
    if (message === null) return;
    try {
      const result = await api.post(`/ambulance/track/${token}/safety`, { message: message || "Family needs help" });
      setNotice(result.message);
    } catch (requestError) {
      setNotice(requestError.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-extrabold text-slate-950"><HeartPulse size={20} className="text-red-600" /> Health Saathi</Link>
          <span className="text-xs font-semibold text-slate-500">Live ambulance tracking</span>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <EmergencyNumbers compact />
        {error && !tracking && (
          <p role="alert" className="rounded-2xl bg-slate-100 p-6 text-center text-sm text-slate-700">{error}</p>
        )}
        {!tracking && !error && <LoadingSkeleton label="Loading live location…" variant="block" />}
        {tracking && (
          <>
            <h1 className="text-xl font-extrabold text-slate-950">Ambulance for {data.patientFirstName}</h1>
            <AmbulanceTrackingView tracking={tracking} />
            {["accepted", "arrived", "on_trip"].includes(tracking.status) && (
              <section className="rounded-2xl border border-red-200 bg-white p-5">
                <h2 className="flex items-center gap-2 font-bold text-slate-950"><ShieldAlert size={18} className="text-red-600" /> Worried about this trip?</h2>
                <p className="mt-1 text-sm text-slate-600">Alert Health Saathi's team and the patient. In danger, call 112 first.</p>
                <button type="button" onClick={raise} className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700">Raise safety alert</button>
                {notice && <p role="status" className="mt-3 text-sm text-slate-700">{notice}</p>}
              </section>
            )}
            <p className="text-center text-xs text-slate-500">Updates every few seconds. This link stops working 2 hours after the trip ends.</p>
          </>
        )}
      </main>
    </div>
  );
};

export default SharedAmbulanceTrack;
