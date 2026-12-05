import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api } from "../../api/client";

// Emails a one-time code and reports the sign-up proof once the code is verified.
// The parent clears `isVerified` whenever the email changes.
const OtpVerifier = ({ email, isVerified, onVerified }) => {
  const [step, setStep] = useState("idle"); // idle | sent
  const [code, setCode] = useState("");
  const [message, setMessage] = useState({ text: "", isError: false });
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // A code sent to an older address no longer applies once the field changes.
  const codeIsForCurrentEmail = step === "sent" && sentTo === email.trim();

  const send = async () => {
    setBusy(true);
    setMessage({ text: "", isError: false });
    try {
      const result = await api.post("/auth/otp/send", { email: email.trim() });
      setStep("sent");
      setSentTo(email.trim());
      setCode("");
      setSecondsLeft(result.resendAfterSeconds ?? 60);
      setMessage({ text: result.message, isError: false });
    } catch (error) {
      setMessage({ text: error.message, isError: true });
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    try {
      const result = await api.post("/auth/otp/verify", { email: email.trim(), code });
      onVerified(result.verificationToken);
      setStep("idle");
      setMessage({ text: "", isError: false });
    } catch (error) {
      setMessage({ text: error.message, isError: true });
    } finally {
      setBusy(false);
    }
  };

  if (isVerified) {
    return (
      <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-green-700">
        <CheckCircle2 size={16} /> Verified
      </p>
    );
  }

  return (
    <div className="mt-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
      <p className="mb-2 text-xs font-medium text-blue-900">
        Email verification is required. We will send a 6-digit OTP to this email before your account is created.
      </p>
      {!codeIsForCurrentEmail ? (
        <button
          type="button"
          onClick={send}
          disabled={busy || !email.trim()}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? "Sending..." : "Send OTP to verify email"}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="email-otp" className="sr-only">Email verification code</label>
          <input
            id="email-otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="6-digit code"
            className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-center font-mono tracking-widest"
          />
          <button
            type="button"
            onClick={verify}
            disabled={busy || code.length !== 6}
            className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Verify
          </button>
          <button
            type="button"
            onClick={send}
            disabled={busy || secondsLeft > 0}
            className="text-sm font-semibold text-blue-700 disabled:text-slate-400"
          >
            {secondsLeft > 0 ? `Resend in ${secondsLeft}s` : "Resend code"}
          </button>
        </div>
      )}
      {message.text && (
        <p role={message.isError ? "alert" : "status"} className={`mt-1 text-xs ${message.isError ? "text-red-700" : "text-slate-600"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
};

export default OtpVerifier;
