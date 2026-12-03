import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Trash2 } from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../context/useAuth";

const inputClass = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-100";

// "Sign out everywhere" and "Delete my account" (DPDP Act / Play Store requirement).
const AccountSecurity = () => {
  const navigate = useNavigate();
  const { token, user, logoutEverywhere, deleteAccount } = useAuth();
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [blockers, setBlockers] = useState(null);
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  if (!user || user.role === "admin") return null;

  const signOutEverywhere = async () => {
    setIsBusy(true);
    setNotice("");
    try {
      await logoutEverywhere();
      navigate("/login", { replace: true });
    } catch (error) {
      setNotice(error.message);
      setIsBusy(false);
    }
  };

  const startDeleting = async () => {
    setNotice("");
    setDeleting(true);
    try {
      const check = await api.get("/auth/me/deletion-check", { token });
      setBlockers(check.blockers);
    } catch (error) {
      setNotice(error.message);
    }
  };

  const confirmDelete = async (event) => {
    event.preventDefault();
    setIsBusy(true);
    setNotice("");
    try {
      await deleteAccount(password);
      navigate("/", { replace: true, state: { accountDeleted: true } });
    } catch (error) {
      setNotice(error.data?.blockers?.join(" ") || error.message);
      setIsBusy(false);
    }
  };

  return (
    <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="account-security-heading">
      <h2 id="account-security-heading" className="text-xl font-semibold text-slate-900">Account and privacy</h2>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-slate-900">Sign out on all devices</p>
          <p className="text-sm text-slate-600">Use this if you lost a phone or signed in on someone else&apos;s computer.</p>
        </div>
        <button type="button" disabled={isBusy} onClick={signOutEverywhere} className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60">
          <LogOut size={16} /> Sign out everywhere
        </button>
      </div>

      <div className="mt-4 rounded-2xl border border-red-200 bg-red-50/60 p-4">
        <p className="font-semibold text-red-900">Delete my account</p>
        <p className="mt-1 text-sm text-red-900/80">
          Your profile, health records, uploaded prescriptions, family members and saved data are erased permanently.
          Invoices and consultation notes that the law requires us to keep are stored without your name.
        </p>
        {!deleting ? (
          <button type="button" onClick={startDeleting} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
            <Trash2 size={16} /> Delete my account
          </button>
        ) : blockers === null ? (
          <p className="mt-3 text-sm text-red-900">Checking your account…</p>
        ) : blockers.length ? (
          <div className="mt-3 rounded-xl bg-white p-3 text-sm text-slate-800">
            <p className="font-semibold">Please finish these first:</p>
            <ul className="mt-1 list-disc pl-5">{blockers.map((item) => <li key={item}>{item}</li>)}</ul>
            <button type="button" onClick={() => { setDeleting(false); setBlockers(null); }} className="mt-2 font-semibold text-blue-700">OK</button>
          </div>
        ) : (
          <form onSubmit={confirmDelete} className="mt-3 grid gap-3 sm:max-w-md">
            <label className="text-sm font-semibold text-red-950">
              Your password
              <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
            </label>
            <label className="text-sm font-semibold text-red-950">
              Type DELETE to confirm
              <input required value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className={inputClass} />
            </label>
            <div className="flex gap-3">
              <button type="submit" disabled={isBusy || confirmText !== "DELETE" || !password} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                {isBusy ? "Deleting…" : "Permanently delete"}
              </button>
              <button type="button" onClick={() => { setDeleting(false); setBlockers(null); setPassword(""); setConfirmText(""); }} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700">
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
      {notice && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice}</p>}
    </section>
  );
};

export default AccountSecurity;
