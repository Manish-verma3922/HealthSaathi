import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, KeyRound, MailCheck, ShieldCheck } from "lucide-react";
import PageNavigation from "../components/PageNavigation";
import { useAuth } from "../context/useAuth";

const inputClass = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100";

// Admins need three things to get in: email, password and their secret access code.
const AdminLogin = () => {
  const navigate = useNavigate();
  const { adminLogin, verifyAdminLogin, token, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Second step: the 6-digit code emailed to the admin.
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [sentMessage, setSentMessage] = useState("");

  if (token && user?.role === "admin") return <Navigate to="/admin" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setNotice("");
    try {
      if (challenge) {
        await verifyAdminLogin({ challenge, code: code.trim(), remember });
        navigate("/admin", { replace: true });
        return;
      }
      const result = await adminLogin({ email: email.trim(), password, accessCode: accessCode.trim(), remember });
      if (result.otpRequired) {
        setChallenge(result.challenge);
        setSentMessage(result.message);
        return;
      }
      navigate("/admin", { replace: true });
    } catch (error) {
      setNotice(error.message);
      if (challenge && /expired|again/i.test(error.message)) {
        setChallenge(null);
        setCode("");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (challenge) {
    return (
      <div className="relative isolate min-h-screen overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-cyan-50">
        <PageNavigation />
        <main className="flex min-h-[80vh] items-center justify-center px-4 py-10">
          <form onSubmit={handleSubmit} className="w-full max-w-md rounded-[2rem] border border-white bg-white/90 p-6 shadow-2xl shadow-indigo-900/10 backdrop-blur animate-fade-up sm:p-8">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg">
              <MailCheck size={26} />
            </span>
            <h1 className="mt-5 text-2xl font-bold text-slate-950">Check your email</h1>
            <p className="mt-1 text-sm text-slate-600">{sentMessage || "We emailed you a 6-digit code."} It expires in 10 minutes.</p>
            <label className="mt-6 block text-sm font-semibold text-slate-800">
              Sign-in code
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                pattern="[0-9]{6}"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className={`${inputClass} text-center font-mono text-xl tracking-[0.5em]`}
                autoFocus
              />
            </label>
            {notice && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice}</p>}
            <button
              type="submit"
              disabled={isSubmitting || code.length !== 6}
              className="mt-6 w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {isSubmitting ? "Checking..." : "Verify and sign in"}
            </button>
            <button
              type="button"
              onClick={() => { setChallenge(null); setCode(""); setNotice(""); }}
              className="mt-3 w-full text-center text-sm font-semibold text-blue-700"
            >
              Start again
            </button>
          </form>
        </main>
      </div>
    );
  }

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
            For Health Saathi admins only. You need your password, your admin access code and a code we email you.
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
