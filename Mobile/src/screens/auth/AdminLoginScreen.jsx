import { useState } from "react";
import { KeyRound, Lock, Mail, MailCheck, ShieldCheck } from "lucide-react-native";
import { Button, Notice, TextField } from "@/components/ui";
import { useAuth } from "@/context/useAuth";
import { roleThemes } from "@/theme";
import AuthLayout from "./AuthLayout";

// Admins sign in with email + password + their secret access code, then a 6-digit code
// emailed to them (same as /admin/login on the site).
const AdminLoginScreen = () => {
  const { adminLogin, verifyAdminLogin } = useAuth();
  const [form, setForm] = useState({ email: "", password: "", accessCode: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    if (!form.email.trim() || !form.password || !form.accessCode.trim()) {
      setError("Enter your email, password and admin access code.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const result = await adminLogin(form);
      if (result?.otpRequired) {
        setChallenge({ id: result.challenge, message: result.message });
        setSubmitting(false);
      }
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  const verify = async () => {
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await verifyAdminLogin({ challenge: challenge.id, code });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
      if (/expired|again/i.test(err.message)) setChallenge(null);
    }
  };

  if (challenge) {
    return (
      <AuthLayout eyebrow="Restricted" title="Check your" highlight="email" subtitle={`${challenge.message} It expires in 10 minutes.`} glow={roleThemes.admin.gradient}>
        <Notice tone="error">{error}</Notice>
        <TextField
          label="Sign-in code"
          icon={MailCheck}
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          returnKeyType="go"
          onSubmitEditing={verify}
        />
        <Button title="Verify and sign in" icon={ShieldCheck} gradient={roleThemes.admin.gradient} loading={submitting} onPress={verify} />
        <Button title="Start again" variant="secondary" onPress={() => { setChallenge(null); setCode(""); setError(""); }} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Restricted"
      title="Admin"
      highlight="sign in"
      subtitle="For Health Saathi administrators only."
      glow={roleThemes.admin.gradient}
    >
      <Notice tone="error">{error}</Notice>
      <TextField label="Admin email" icon={Mail} value={form.email} onChangeText={set("email")} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <TextField label="Password" icon={Lock} secure value={form.password} onChangeText={set("password")} autoComplete="current-password" />
      <TextField
        label="Access code"
        icon={KeyRound}
        secure
        value={form.accessCode}
        onChangeText={set("accessCode")}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button title="Sign in as admin" icon={ShieldCheck} gradient={roleThemes.admin.gradient} loading={submitting} onPress={submit} />
    </AuthLayout>
  );
};

export default AdminLoginScreen;
