import { useState } from "react";
import { Copy, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { api } from "../../api/client";
import { EmptyState, Notice } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import { confirmDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const inputClass = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100";
const emptyForm = { fullName: "", email: "", mobile: "", password: "" };

// Shows a freshly issued access code once, with a copy button.
const IssuedCode = ({ issued, onClose }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(issued.code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div role="status" className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-5">
      <p className="text-sm font-bold text-amber-900">Access code for {issued.name} — shown only once</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <code className="rounded-lg bg-white px-4 py-2 font-mono text-lg font-bold tracking-wider text-slate-950 ring-1 ring-amber-200">{issued.code}</code>
        <button type="button" onClick={copy} className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-700">
          <Copy size={14} /> {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="mt-3 text-xs text-amber-900">
        Share it privately with them. They sign in at <strong>/admin/login</strong> with their email, password and this code.
      </p>
      <button type="button" onClick={onClose} className="mt-3 text-xs font-semibold text-amber-900 underline">I have saved it</button>
    </div>
  );
};

// Owner-only: create admins, block them, and issue new access codes.
const AdminsTab = ({ token }) => {
  const { data, error, refresh } = useAdminData("/admin/admins", token);
  const [form, setForm] = useState(emptyForm);
  const [ownerCode, setOwnerCode] = useState("");
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [issued, setIssued] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (request, { onDone } = {}) => {
    if (!ownerCode.trim()) {
      setNotice({ error: "Enter your owner access code to approve this change.", message: "" });
      return;
    }
    setBusy(true);
    try {
      const result = await request();
      setNotice({ error: "", message: result.message });
      if (result.accessCode) setIssued({ name: result.admin.fullName, code: result.accessCode });
      onDone?.();
      refresh();
    } catch (requestError) {
      setNotice({ error: requestError.message, message: "" });
    } finally {
      setBusy(false);
    }
  };

  const create = (event) => {
    event.preventDefault();
    run(() => api.post("/admin/admins", { ...form, ownerCode }, { token }), { onDone: () => setForm(emptyForm) });
  };
  const setActive = (admin, isActive) =>
    run(() => api.patch(`/admin/admins/${admin._id}/active`, { isActive, ownerCode }, { token }));
  const resetCode = async (admin) => {
    if (await confirmDialog({ title: "Issue a new access code?", message: `${admin.fullName}'s old code will stop working.`, confirmLabel: "Issue new code" })) {
      run(() => api.post(`/admin/admins/${admin._id}/reset-code`, { ownerCode }, { token }));
    }
  };
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-900 bg-slate-900 p-5 text-white">
        <label className="block text-sm font-semibold">
          <span className="inline-flex items-center gap-2"><KeyRound size={16} /> Your owner access code</span>
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="HSA-XXXX-XXXX-XXXX"
            value={ownerCode}
            onChange={(e) => setOwnerCode(e.target.value)}
            className="mt-2 w-full max-w-sm rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 font-mono text-sm tracking-wider text-white outline-none focus:border-blue-400"
          />
        </label>
        <p className="mt-2 text-xs text-slate-300">Every change on this tab needs your code. That is your approval.</p>
      </section>

      <Notice error={notice.error || error} message={notice.message} />
      {issued && <IssuedCode issued={issued} onClose={() => setIssued(null)} />}

      <form onSubmit={create} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><UserPlus size={18} /> Create a new admin</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">Full name<input required minLength={2} className={inputClass} {...field("fullName")} /></label>
          <label className="text-sm font-semibold text-slate-700">Email<input required type="email" className={inputClass} {...field("email")} /></label>
          <label className="text-sm font-semibold text-slate-700">Mobile<input required pattern="\+?[0-9]{8,15}" className={inputClass} {...field("mobile")} /></label>
          <label className="text-sm font-semibold text-slate-700">Password (min 8)<input required type="password" minLength={8} autoComplete="new-password" className={inputClass} {...field("password")} /></label>
        </div>
        <button type="submit" disabled={busy} className="mt-4 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-60">
          Approve & create admin
        </button>
      </form>

      <section>
        <h2 className="text-lg font-bold text-slate-950">All admins</h2>
        {!data ? <LoadingSkeleton label="Loading admins..." /> : data.admins.length === 0 ? (
          <EmptyState>No admins yet.</EmptyState>
        ) : (
          <ul className="mt-4 space-y-3">
            {data.admins.map((admin) => (
              <li key={admin._id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-bold text-slate-950">
                    {admin.fullName}
                    {admin.isOwner && <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white"><ShieldCheck size={12} /> Owner</span>}
                    {!admin.isActive && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Blocked</span>}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">{admin.email} · {admin.mobile} · Added {formatDate(admin.createdAt)}{admin.createdBy ? ` by ${admin.createdBy.fullName}` : ""}</p>
                </div>
                {!admin.isOwner && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => resetCode(admin)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">New code</button>
                    {admin.isActive ? (
                      <button type="button" disabled={busy} onClick={() => setActive(admin, false)} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Block</button>
                    ) : (
                      <button type="button" disabled={busy} onClick={() => setActive(admin, true)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Unblock</button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default AdminsTab;
