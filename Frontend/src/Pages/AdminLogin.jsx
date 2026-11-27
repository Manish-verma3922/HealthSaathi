import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import PageNavigation from "../components/PageNavigation";
import { useAuth } from "../context/useAuth";

const inputClass = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100";

// Admins need three things to get in: email, password and their secret access code.
const AdminLogin = () => {
  const navigate = useNavigate();
  const { adminLogin, token, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (token && user?.role === "admin") return <Navigate to="/admin" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setNotice("");
    try {
      await adminLogin({ email: email.trim(), password, accessCode: accessCode.trim(), remember });
      navigate("/admin", { replace: true });
    } catch (error) {
      setNotice(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-cyan-50">
      <div className="absolute -left-32 top-24 -z-10 h-96 w-96 rounded-full bg-indigo-200/50 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-32 bottom-10 -z-10 h-96 w-96 rounded-full bg-cyan-200/50 blur-3xl animate-blob [animation-delay:-7s]" aria-hidden="true" />
      <PageNavigation />
      <main className="flex min-h-[80vh] items-center justify-center px-4 py-10">
        <form onSubmit={handleSubmit} className="w-full max-w-md rounded-[2rem] border border-white bg-white/90 p-6 shadow-2xl shadow-indigo-900/10 backdrop-blur animate-fade-up sm:p-8">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg animate-float">
            <ShieldCheck size={26} />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-slate-950">Admin sign in</h1>
          <p className="mt-1 text-sm text-slate-600">
            For Health Saathi admins only. You need your password and your admin access code.
          </p>

          <label className="mt-6 block text-sm font-semibold text-slate-800">
            Email
            <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </label>

          <label className="mt-4 block text-sm font-semibold text-slate-800">
            Password
            <span className="relative block">
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 mt-0.5 -translate-y-1/2 text-slate-500"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>

          <label className="mt-4 block text-sm font-semibold text-slate-800">
            Admin access code
            <span className="relative block">
              <KeyRound size={16} className="pointer-events-none absolute left-4 top-1/2 mt-0.5 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="HSA-XXXX-XXXX-XXXX"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                className={`${inputClass} pl-10 font-mono tracking-wider`}
              />
            </span>
          </label>

          <label className="mt-4 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Keep me signed in on this device
          </label>

          {notice && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {isSubmitting ? "Signing in..." : "Sign in to admin panel"}
          </button>
          <p className="mt-4 text-center text-xs text-slate-500">
            Lost your access code? Ask the owner admin for a new one. <Link to="/login" className="font-semibold text-blue-700">Not an admin?</Link>
          </p>
        </form>
      </main>
    </div>
  );
};

export default AdminLogin;
