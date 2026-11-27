import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import PageNavigation from "../components/PageNavigation";
import { api } from "../api/client";

const inputClass =
  "mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isDone, setIsDone] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      await api.post("/auth/reset-password", { token, password });
      setIsDone(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-cyan-50">
      <div className="absolute -left-32 top-24 -z-10 h-96 w-96 rounded-full bg-indigo-200/50 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-32 bottom-10 -z-10 h-96 w-96 rounded-full bg-cyan-200/50 blur-3xl animate-blob [animation-delay:-7s]" aria-hidden="true" />
      <PageNavigation />
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-[2rem] border border-white bg-white/90 p-8 shadow-2xl shadow-indigo-900/10 backdrop-blur animate-fade-up">
          {isDone ? (
            <div role="status" className="text-center">
              <CheckCircle2 size={40} className="mx-auto text-green-600" />
              <h1 className="mt-4 text-2xl font-bold text-slate-950">Password updated</h1>
              <p className="mt-3 text-sm text-slate-600">For your safety, all devices were signed out. Sign in with your new password.</p>
              <Link to="/login" className="mt-6 inline-block rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Sign in</Link>
            </div>
          ) : !token ? (
            <div className="text-center">
              <h1 className="text-2xl font-bold text-slate-950">Link incomplete</h1>
              <p className="mt-3 text-sm text-slate-600">Open the full link from your email, or request a new one.</p>
              <Link to="/forgot-password" className="mt-6 inline-block font-semibold text-blue-700">Request a new link</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h1 className="text-2xl font-bold text-slate-950">Choose a new password</h1>
              <label htmlFor="new-password" className="mt-6 block text-sm font-medium text-slate-700">New password</label>
              <input id="new-password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
              <label htmlFor="confirm-new-password" className="mt-4 block text-sm font-medium text-slate-700">Confirm new password</label>
              <input id="confirm-new-password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} />
              {error && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  {error}{" "}
                  {/expired|invalid/i.test(error) && <Link to="/forgot-password" className="font-semibold underline">Request a new link</Link>}
                </p>
              )}
              <button type="submit" disabled={isSaving} className="mt-6 w-full rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
                {isSaving ? "Saving..." : "Update password"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

export default ResetPassword;
