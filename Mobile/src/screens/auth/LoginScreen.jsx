import { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Link, useRouter } from "expo-router";
import { ArrowRight, Lock, ShieldCheck, UserRound } from "lucide-react-native";
import { AppText, Button, Notice, TextField } from "@/components/ui";
import { API_BASE_URL } from "@/config";
import { useAuth } from "@/context/useAuth";
import { colors, fonts, palette } from "@/theme";
import AuthLayout from "./AuthLayout";

const LoginScreen = () => {
  const { login, authError, setAuthError } = useAuth();
  const router = useRouter();
  const passwordRef = useRef(null);
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setAuthError("");
    if (!identity.trim() || !password) {
      setError("Enter your email or mobile number and your password.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await login({ identity, password });
      // The root layout's guards move the user into their role's section.
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to"
      highlight="Health Saathi"
      subtitle="Doctors, medicines, lab tests and ambulance — all in one account."
      footer={(
        <>
          <View style={styles.inline}>
            <AppText variant="small" color={colors.textMuted}>New to Health Saathi?</AppText>
            <Link href="/register" asChild>
              <Pressable hitSlop={8}><AppText variant="small" style={styles.link}>Create an account</AppText></Pressable>
            </Link>
          </View>
          <Link href="/admin-login" asChild>
            <Pressable hitSlop={8} style={styles.inline}>
              <ShieldCheck size={14} color={palette.slate[500]} />
              <AppText variant="caption" color={palette.slate[500]}>Admin sign in</AppText>
            </Pressable>
          </Link>
          {__DEV__ ? <AppText variant="caption" color={palette.slate[400]}>Server: {API_BASE_URL}</AppText> : null}
        </>
      )}
    >
      <Notice tone="warning">{authError}</Notice>
      <Notice tone="error">{error}</Notice>
      <TextField
        label="Email or mobile number"
        icon={UserRound}
        value={identity}
        onChangeText={setIdentity}
        placeholder="you@example.com or 9876543210"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Password"
        icon={Lock}
        secure
        value={password}
        onChangeText={setPassword}
        placeholder="Your password"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Link href="/forgot-password" asChild>
        <Pressable hitSlop={8} style={styles.forgot}>
          <AppText variant="small" style={styles.link}>Forgot password?</AppText>
        </Pressable>
      </Link>
      <Button title="Sign in" iconRight={ArrowRight} loading={submitting} onPress={submit} />
      <Button title="Continue as guest" variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace("/patient"))} />
    </AuthLayout>
  );
};

const styles = StyleSheet.create({
  inline: { flexDirection: "row", alignItems: "center", gap: 6 },
  link: { color: palette.indigo[600], fontFamily: fonts.bold },
  forgot: { alignSelf: "flex-end", marginTop: -6 },
});

export default LoginScreen;
