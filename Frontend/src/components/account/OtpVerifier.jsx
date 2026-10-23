import { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api } from "../../api/client";
import { sendPhoneCode } from "../../utils/firebasePhone";

const labels = { email: "email", mobile: "mobile number" };

// Sends a one-time code to an email or mobile number and reports the proof once verified.
// With provider="firebase" (mobile only), Firebase sends and checks the SMS code.
// The parent clears `isVerified` whenever the value changes.
const OtpVerifier = ({ channel, value, isVerified, onVerified, provider = "server" }) => {
  const usesFirebase = channel === "mobile" && provider === "firebase";
  const firebaseCheck = useRef(null);
  const recaptchaId = `${channel}-recaptcha`;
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

  // A code sent to an older value no longer applies once the field changes.
  const codeIsForCurrentValue = step === "sent" && sentTo === value.trim();

  const send = async () => {
    setBusy(true);
    setMessage({ text: "", isError: false });
    try {
      if (usesFirebase) {
        firebaseCheck.current = await sendPhoneCode(value.trim(), recaptchaId);
      }
      const result = usesFirebase
        ? { message: "We sent a 6-digit code by SMS.", resendAfterSeconds: 60 }
        : await api.post("/auth/otp/send", { channel, target: value.trim() });
      setStep("sent");
      setSentTo(value.trim());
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
      const result = usesFirebase
        ? await api.post("/auth/otp/firebase", { target: value.trim(), idToken: await firebaseCheck.current(code) })
        : await api.post("/auth/otp/verify", { channel, target: value.trim(), code });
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
    <div className="mt-2">
      {usesFirebase && <div id={recaptchaId} />}
      {!codeIsForCurrentValue ? (
        <button
          type="button"
          onClick={send}
          disabled={busy || !value.trim()}
          className="text-sm font-semibold text-blue-700 hover:text-blue-900 disabled:text-slate-400"
        >
          {busy ? "Sending..." : `Send OTP to verify ${labels[channel]}`}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${channel}-otp`} className="sr-only">{`${labels[channel]} verification code`}</label>
          <input
            id={`${channel}-otp`}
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
