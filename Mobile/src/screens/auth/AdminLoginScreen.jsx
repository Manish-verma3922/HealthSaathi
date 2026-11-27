import { useState } from "react";
import { KeyRound, Lock, Mail, ShieldCheck } from "lucide-react-native";
import { Button, Notice, TextField } from "@/components/ui";
import { useAuth } from "@/context/useAuth";
import { roleThemes } from "@/theme";
import AuthLayout from "./AuthLayout";

// Admins sign in with email + password + their secret access code (same as /admin/login on the site).
const AdminLoginScreen = () => {
  const { adminLogin } = useAuth();
  const [form, setForm] = useState({ email: "", password: "", accessCode: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    if (!form.email.trim() || !form.password || !form.accessCode.trim()) {
      setError("Enter your email, password and admin access code.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await adminLogin(form);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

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
