import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Link } from "react-router-dom";
import PageNavigation from "../components/PageNavigation";
import { api } from "../api/client";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSending(true);
    setError("");
    try {
      const result = await api.post("/auth/forgot-password", { email: email.trim() });
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-cyan-50">
      <div className="absolute -left-32 top-24 -z-10 h-96 w-96 rounded-full bg-indigo-200/50 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-32 bottom-10 -z-10 h-96 w-96 rounded-full bg-cyan-200/50 blur-3xl animate-blob [animation-delay:-7s]" aria-hidden="true" />
      <PageNavigation />
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-[2rem] border border-white bg-white/90 p-8 shadow-2xl shadow-indigo-900/10 backdrop-blur animate-fade-up">
          {message ? (
            <div role="status" className="text-center">
              <MailCheck size={40} className="mx-auto text-green-600" />
              <h1 className="mt-4 text-2xl font-bold text-slate-950">Check your email</h1>
              <p className="mt-3 text-sm leading-6 text-slate-600">{message}</p>
              <Link to="/login" className="mt-6 inline-block font-semibold text-blue-700">Back to sign in</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h1 className="text-2xl font-bold text-slate-950">Forgot your password?</h1>
              <p className="mt-2 text-sm text-slate-600">Enter your account email and we will send you a link to choose a new password.</p>
              <label htmlFor="reset-email" className="mt-6 block text-sm font-medium text-slate-700">Email address</label>
              <input
                id="reset-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
              <button type="submit" disabled={isSending} className="mt-6 w-full rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
                {isSending ? "Sending..." : "Send reset link"}
              </button>
              <p className="mt-6 text-center text-sm text-slate-600">
                Remembered it? <Link to="/login" className="font-semibold text-blue-700">Sign in</Link>
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

export default ForgotPassword;
