import { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { api } from "../../api/client";

const TOPICS = [
  ["general", "General question"],
  ["order", "Medicine order"],
  ["consultation", "Doctor consultation"],
  ["payment", "Payment or refund"],
  ["account", "Account or login"],
  ["partner", "Partnering with us"],
  ["feedback", "Feedback or suggestion"],
  ["complaint", "Complaint / grievance"],
];

const fieldClass = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-normal";

// The Contact Us form, used on the home page and on /contact.
const ContactForm = () => {
  const { token, user } = useAuth();
  const [values, setValues] = useState(() => ({
    name: user?.fullName ?? "",
    email: user?.email ?? "",
    phone: user?.mobile ?? "",
    topic: "general",
    relatedId: "",
    message: "",
  }));
  const [status, setStatus] = useState({ state: "idle", message: "" });
  const set = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setStatus({ state: "sending", message: "" });
    try {
      // Signed-in users are linked to their account so the reply also shows in their notifications.
      const result = await api.post("/contact", values, token ? { token } : {});
      setStatus({ state: "sent", message: result.message, reference: result.reference });
    } catch (error) {
      setStatus({ state: "error", message: error.message });
    }
  };

  return status.state === "sent" ? (
    <div className="py-10 text-center animate-fade-up">
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-xl animate-float">
        <CheckCircle2 size={40} />
      </span>
      <h2 className="mt-6 text-2xl font-extrabold text-slate-950">Message sent</h2>
      <p role="status" className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">{status.message}</p>
      <p className="mt-4 inline-block rounded-xl bg-slate-100 px-4 py-2 font-mono text-lg font-bold tracking-wider text-slate-900">{status.reference}</p>
      <div className="mt-6">
        <button
          type="button"
          onClick={() => {
            setValues((current) => ({ ...current, message: "", relatedId: "" }));
            setStatus({ state: "idle", message: "" });
          }}
          className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700"
        >
          Send another message
        </button>
      </div>
    </div>
  ) : (
    <form onSubmit={submit}>
      <h2 className="text-xl font-extrabold text-slate-950">Send us a message</h2>
      <p className="mt-1 text-sm text-slate-600">We usually reply within one working day.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">
          Your name
          <input required minLength={2} maxLength={120} value={values.name} onChange={set("name")} className={fieldClass} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Email
          <input required type="email" maxLength={254} value={values.email} onChange={set("email")} className={fieldClass} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Phone (optional)
          <input inputMode="tel" maxLength={15} value={values.phone} onChange={set("phone")} className={fieldClass} placeholder="10-digit mobile" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Topic
          <select value={values.topic} onChange={set("topic")} className={fieldClass}>
            {TOPICS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {["order", "consultation", "payment", "complaint"].includes(values.topic) && (
          <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">
            Order or appointment number (optional)
            <input maxLength={40} value={values.relatedId} onChange={set("relatedId")} className={fieldClass} placeholder="e.g. Order #A7C2F1" />
          </label>
        )}
        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-slate-700">
            How can we help?
            <textarea required minLength={10} maxLength={3000} rows={6} value={values.message} onChange={set("message")} className={fieldClass} placeholder="Tell us what happened and what you need." />
          </label>
          <p className="mt-1 text-right text-xs text-slate-400" aria-live="polite">{values.message.length}/3000</p>
        </div>
      </div>
      {status.state === "error" && <p role="alert" className="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{status.message}</p>}
      <button
        type="submit"
        disabled={status.state === "sending"}
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white shadow-lg disabled:opacity-60"
      >
        <Send size={16} /> {status.state === "sending" ? "Sending..." : "Send message"}
      </button>
      <p className="mt-3 text-xs text-slate-500">
        By sending, you agree that we use these details to answer you, as described in our <Link to="/privacy" className="font-semibold text-indigo-700">Privacy Policy</Link>.
      </p>
    </form>
  );
};

export default ContactForm;
