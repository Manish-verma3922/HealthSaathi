import { useEffect, useState } from "react";
import { ExternalLink, IdCard } from "lucide-react";
import { api } from "../../api/client";

const ABHA_SITE = "https://abha.abdm.gov.in/";

// The patient's Ayushman Bharat Health Account: create it on the government site, then link it here.
const AbhaCard = ({ token }) => {
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState({ abhaNumber: "", abhaAddress: "" });
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/abha", { token, signal: controller.signal })
      .then((result) => {
        setSaved(result);
        setForm(result);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [token]);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice({ error: "", message: "" });
    try {
      const result = await api.put("/abha", form, { token });
      setSaved({ abhaNumber: result.abhaNumber, abhaAddress: result.abhaAddress });
      setForm({ abhaNumber: result.abhaNumber, abhaAddress: result.abhaAddress });
      setNotice({ error: "", message: result.message });
      setEditing(false);
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setBusy(false);
    }
  };

  if (!saved) return null;
  const linked = saved.abhaNumber || saved.abhaAddress;
  return (
    <section className="mt-6 rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-emerald-50 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-bold text-slate-950"><IdCard size={19} className="text-orange-600" /> ABHA – your national health ID</h2>
          {linked && !editing ? (
            <p className="mt-1 text-sm text-slate-700">
              {saved.abhaNumber && <>Number <strong className="font-mono">{saved.abhaNumber}</strong></>}
              {saved.abhaNumber && saved.abhaAddress && " · "}
              {saved.abhaAddress && <>Address <strong>{saved.abhaAddress}</strong></>}
            </p>
          ) : (
            <p className="mt-1 max-w-xl text-sm text-slate-600">Ayushman Bharat Health Account keeps your health records from any hospital in one place. Link it so your doctors here see it with your records.</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!linked && (
            <a href={ABHA_SITE} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-white px-3 py-2 text-sm font-semibold text-orange-800">
              Create ABHA free <ExternalLink size={14} />
            </a>
          )}
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} className="rounded-xl bg-orange-600 px-3 py-2 text-sm font-bold text-white">{linked ? "Edit" : "Link my ABHA"}</button>
          )}
        </div>
      </div>
      {editing && (
        <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="text-sm font-medium text-slate-700">ABHA number (14 digits)
            <input inputMode="numeric" value={form.abhaNumber} onChange={(e) => setForm({ ...form, abhaNumber: e.target.value })} placeholder="91-1234-5678-9012" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm" />
          </label>
          <label className="text-sm font-medium text-slate-700">ABHA address
            <input value={form.abhaAddress} onChange={(e) => setForm({ ...form, abhaAddress: e.target.value })} placeholder="yourname@abdm" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" disabled={busy} className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">Save</button>
            <button type="button" onClick={() => { setEditing(false); setForm(saved); }} className="px-2 py-2 text-sm font-semibold text-slate-600">Cancel</button>
          </div>
        </form>
      )}
      {notice.message && <p role="status" className="mt-3 text-sm text-emerald-800">{notice.message}</p>}
      {notice.error && <p role="alert" className="mt-3 text-sm text-red-700">{notice.error}</p>}
    </section>
  );
};

export default AbhaCard;
