import { useState } from "react";
import { Mail, Send } from "lucide-react-native";
import { useRouter } from "expo-router";
import { AppText, Button, Notice, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { colors } from "@/theme";
import AuthLayout from "./AuthLayout";

// Sends the same reset email as the website; the link opens the website's reset page.
const ForgotPasswordScreen = () => {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const { message } = await api.post("/auth/forgot-password", { email: email.trim() });
      setSent(message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Forgot your"
      highlight="password?"
      subtitle="Enter your account email and we'll send you a link to choose a new one."
    >
      <Notice tone="error">{error}</Notice>
      <Notice tone="success">{sent}</Notice>
      {sent ? (
        <>
          <AppText variant="small" color={colors.textMuted}>
            Open the link from your email to set a new password, then come back and sign in.
          </AppText>
          <Button title="Back to sign in" onPress={() => router.back()} />
        </>
      ) : (
        <>
          <TextField
            label="Email address"
            icon={Mail}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="send"
            onSubmitEditing={submit}
          />
          <Button title="Send reset link" icon={Send} loading={submitting} onPress={submit} />
        </>
      )}
    </AuthLayout>
  );
};

export default ForgotPasswordScreen;
