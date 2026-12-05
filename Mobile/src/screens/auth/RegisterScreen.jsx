import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeInRight, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Link, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, FileCheck2, FileUp, Gift, Lock, Mail, Phone, Send, UserRound, UserPlus } from "lucide-react-native";
import { AppText, Button, DateField, Notice, OptionChips, OtpInput, PressableScale, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { colors, fonts, gradients, palette, radius, shadows } from "@/theme";
import { WEBSITE_URL } from "@/config";
import { pickDocument } from "@/utils/files";
import AuthLayout from "./AuthLayout";
import { NUMBER_FIELDS, REGISTER_ROLES, ROLE_FIELDS } from "./registerFields";

const STEPS = ["Role", "Account", "Details", "Confirm"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PARTNER_ROLES = ["doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider"];

const emptyBasics = { fullName: "", email: "", mobile: "", password: "", confirmPassword: "" };

const RegisterScreen = () => {
  const { register } = useAuth();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState("");
  const [basics, setBasics] = useState(emptyBasics);
  const [profile, setProfile] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  // Partners pick their licence here; it is uploaded right after the account is created.
  const [licenseFile, setLicenseFile] = useState(null);
  const isPartner = PARTNER_ROLES.includes(role);
  // Refer & earn: a friend's code (healthsaathi://register?ref=ASHA4821 fills it in).
  const params = useLocalSearchParams();
  const [referralCode, setReferralCode] = useState(typeof params.ref === "string" ? params.ref.toUpperCase() : "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Email verification, same flow as the website's OtpVerifier.
  const [emailRequired, setEmailRequired] = useState(true);
  const [emailProof, setEmailProof] = useState("");
  const [proofFor, setProofFor] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/auth/otp/config", { signal: controller.signal })
      .then(({ emailRequired: required }) => {
        if (typeof required === "boolean") setEmailRequired(required);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const emailVerified = Boolean(emailProof) && proofFor === basics.email.trim().toLowerCase();
  const roleInfo = REGISTER_ROLES.find((item) => item.value === role);
  const setBasic = (key) => (value) => {
    setBasics((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
  };
  const setProfileField = (key) => (value) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const validateBasics = () => {
    const errors = {};
    if (basics.fullName.trim().length < 2) errors.fullName = "Enter your full name.";
    if (!EMAIL_PATTERN.test(basics.email.trim())) errors.email = "Enter a valid email address.";
    if (!/^\+?[0-9]{8,15}$/.test(basics.mobile.trim())) errors.mobile = "Enter 8 to 15 digits, with an optional leading +.";
    if (basics.password.length < 8) errors.password = "Use at least 8 characters.";
    if (basics.password !== basics.confirmPassword) errors.confirmPassword = "Passwords do not match.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return false;
    if (emailRequired && !emailVerified) {
      setError("Please verify your email with the code first.");
      return false;
    }
    return true;
  };

  const validateDetails = () => {
    const errors = {};
    for (const field of ROLE_FIELDS[role].fields) {
      if (field.required && !String(profile[field.name] ?? "").trim()) errors[field.name] = `${field.label} is required.`;
      if (field.name === "pincode" && profile.pincode && !/^\d{6}$/.test(profile.pincode)) errors.pincode = "Enter a 6-digit pincode.";
    }
    setFieldErrors(errors);
    return !Object.keys(errors).length;
  };

  const goNext = () => {
    setError("");
    if (step === 1 && !validateBasics()) return;
    if (step === 2 && !validateDetails()) return;
    setStep((s) => s + 1);
  };

  const goBack = () => {
    setError("");
    setFieldErrors({});
    setStep((s) => Math.max(0, s - 1));
  };

  const submit = async () => {
    if (!acceptedTerms) {
      setError("Please accept the Terms of Service and Privacy Policy to continue.");
      return;
    }
    if (isPartner && !licenseFile) {
      setError("Please choose your licence document so our team can approve you.");
      return;
    }
    setError("");
    setSubmitting(true);
    const fields = ROLE_FIELDS[role].fields.map((field) => field.name);
    // Multi-choice fields (home care categories) stay lists; everything else is trimmed text.
    const payloadProfile = Object.fromEntries(fields.map((name) => [name, Array.isArray(profile[name]) ? profile[name] : (profile[name] ?? "").toString().trim()]));
    for (const name of NUMBER_FIELDS) {
      if (payloadProfile[name] !== undefined) payloadProfile[name] = Number(payloadProfile[name]);
    }
    try {
      const { token } = await register({
        fullName: basics.fullName.trim(),
        email: basics.email.trim(),
        mobile: basics.mobile.trim(),
        password: basics.password,
        role,
        profile: payloadProfile,
        acceptedTerms: true,
        ...(role === "patient" && referralCode.trim() && { referralCode: referralCode.trim() }),
        ...(emailProof && { verification: { email: emailProof } }),
      });
      if (isPartner && licenseFile) {
        // The account exists now; if this fails they can upload it again from the Account tab.
        await api.post("/auth/me/license", licenseFile, { token })
          .catch(() => api.post("/auth/me/license", licenseFile, { token }))
          .catch(() => Alert.alert("Licence not uploaded", "Your account is ready, but the licence could not be sent. Please upload it again from the Account tab."));
      }
      // Signed in: the root layout moves the user into their role's section.
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Join Health Saathi"
      title="Create your"
      highlight="account"
      subtitle="Doctors, pharmacies, labs and partners are reviewed by our team before they go live."
      footer={(
        <View style={styles.inline}>
          <AppText variant="small" color={colors.textMuted}>Already have an account?</AppText>
          <Link href="/login" asChild>
            <Pressable hitSlop={8}><AppText variant="small" style={styles.link}>Sign in</AppText></Pressable>
          </Link>
        </View>
      )}
    >
      <Stepper step={step} />
      <Notice tone="error">{error}</Notice>

      {/* Each step slides in from the right when it opens. */}
      <Animated.View key={step} entering={FadeInRight.duration(380)} style={styles.stepBody}>
        {step === 0 && (
          <RoleStep
            value={role}
            onSelect={(value) => {
              if (value !== role) {
                setProfile({});
                setLicenseFile(null);
              }
              setRole(value);
              setStep(1);
            }}
          />
        )}

        {step === 1 && (
          <>
            {roleInfo ? <RoleBadge role={roleInfo} onChange={() => setStep(0)} /> : null}
            <TextField label="Full name" icon={UserRound} value={basics.fullName} onChangeText={setBasic("fullName")} error={fieldErrors.fullName} autoCapitalize="words" autoComplete="name" />
            <TextField
              label="Email"
              icon={Mail}
              value={basics.email}
              onChangeText={setBasic("email")}
              error={fieldErrors.email}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              editable={!emailVerified}
              right={emailVerified ? <BadgeCheck size={20} color={palette.emerald[600]} /> : null}
            />
            {emailRequired ? (
              <EmailVerifier
                email={basics.email.trim().toLowerCase()}
                verified={emailVerified}
                onVerified={(proof, forEmail) => {
                  setEmailProof(proof);
                  setProofFor(forEmail);
                  setError("");
                }}
                onChangeEmail={() => {
                  setEmailProof("");
                  setProofFor("");
                }}
              />
            ) : null}
            <TextField label="Mobile number" icon={Phone} value={basics.mobile} onChangeText={setBasic("mobile")} error={fieldErrors.mobile} keyboardType="phone-pad" autoComplete="tel" placeholder="9876543210" />
            <TextField label="Password" icon={Lock} secure value={basics.password} onChangeText={setBasic("password")} error={fieldErrors.password} hint="At least 8 characters." autoComplete="new-password" textContentType="newPassword" />
            <TextField label="Confirm password" icon={Lock} secure value={basics.confirmPassword} onChangeText={setBasic("confirmPassword")} error={fieldErrors.confirmPassword} autoComplete="new-password" textContentType="newPassword" />
            {role === "patient" ? (
              <TextField label="Referral code (optional)" icon={Gift} value={referralCode} onChangeText={(value) => setReferralCode(value.toUpperCase())} autoCapitalize="characters" autoCorrect={false} placeholder="From a friend, e.g. ASHA4821" />
            ) : null}
          </>
        )}

        {step === 2 && role && (
          <>
            <AppText variant="h3">{ROLE_FIELDS[role].title}</AppText>
            {ROLE_FIELDS[role].fields.map((field) => (
              <ProfileField
                key={field.name}
                field={field}
                value={profile[field.name] ?? ""}
                onChange={setProfileField(field.name)}
                error={fieldErrors[field.name]}
              />
            ))}
          </>
        )}

        {step === 3 && roleInfo && (
          <>
            <Summary role={roleInfo} basics={basics} />
            {isPartner ? (
              <Button
                title={licenseFile ? `Licence: ${licenseFile.fileName}` : "Choose licence document (PDF / photo)"}
                variant="secondary"
                icon={licenseFile ? FileCheck2 : FileUp}
                onPress={async () => {
                  try {
                    const file = await pickDocument();
                    if (file) {
                      setLicenseFile(file);
                      setError("");
                    }
                  } catch (err) {
                    setError(err.message);
                  }
                }}
              />
            ) : null}
            <Pressable
              onPress={() => setAcceptedTerms((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acceptedTerms }}
              style={styles.termsRow}
            >
              <View style={[styles.checkbox, acceptedTerms && styles.checkboxOn]}>
                {acceptedTerms ? <Check size={14} color={palette.white} strokeWidth={3} /> : null}
              </View>
              <AppText variant="small" color={palette.slate[700]} style={styles.termsText}>
                I agree to the{" "}
                <AppText variant="small" style={styles.link} onPress={() => WEBSITE_URL && Linking.openURL(`${WEBSITE_URL}/terms`)}>Terms of Service</AppText>
                {" "}and{" "}
                <AppText variant="small" style={styles.link} onPress={() => WEBSITE_URL && Linking.openURL(`${WEBSITE_URL}/privacy`)}>Privacy Policy</AppText>.
              </AppText>
            </Pressable>
          </>
        )}
      </Animated.View>

      {step > 0 && (
        <View style={styles.actions}>
          <Button title="Back" variant="secondary" icon={ArrowLeft} fullWidth={false} onPress={goBack} style={styles.backBtn} />
          {step < 3 ? (
            <Button title="Continue" iconRight={ArrowRight} onPress={goNext} style={styles.flex} />
          ) : (
            <Button title="Create account" icon={UserPlus} loading={submitting} onPress={submit} style={styles.flex} />
          )}
        </View>
      )}
    </AuthLayout>
  );
};

// Progress across the four steps: the gradient bar grows as you move forward.
const Stepper = ({ step }) => {
  const fraction = (step + 1) / STEPS.length;
  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: withTiming(fraction, { duration: 450 }) }] }));
  return (
    <View>
      <View style={styles.stepLabels}>
        {STEPS.map((label, index) => (
          <AppText key={label} variant="caption" color={index <= step ? palette.indigo[600] : palette.slate[400]} style={index === step && { fontFamily: fonts.bold }}>
            {index + 1}. {label}
          </AppText>
        ))}
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.bar, barStyle]}>
          <LinearGradient colors={gradients.text} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
    </View>
  );
};

const RoleStep = ({ value, onSelect }) => (
  <>
    <AppText variant="h3">Who are you?</AppText>
    <View style={styles.roleGrid}>
      {REGISTER_ROLES.map((item, index) => {
        const selected = item.value === value;
        return (
          <Animated.View key={item.value} entering={FadeInDown.delay(index * 60).duration(450)} style={styles.roleCell}>
            <PressableScale
              onPress={() => onSelect(item.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${item.title}. ${item.description}`}
              style={[styles.roleCard, selected && styles.roleCardOn]}
            >
              <LinearGradient colors={[palette.indigo[50], palette.cyan[50]]} style={styles.roleEmoji}>
                <AppText style={styles.emoji}>{item.emoji}</AppText>
              </LinearGradient>
              <AppText variant="bodyStrong">{item.title}</AppText>
              <AppText variant="caption" color={palette.slate[500]}>{item.description}</AppText>
            </PressableScale>
          </Animated.View>
        );
      })}
    </View>
  </>
);

const RoleBadge = ({ role, onChange }) => (
  <View style={styles.roleBadge}>
    <AppText style={styles.emojiSmall}>{role.emoji}</AppText>
    <View style={styles.flex}>
      <AppText variant="caption" color={palette.blue[600]}>Registering as</AppText>
      <AppText variant="bodyStrong" color={palette.blue[700]}>{role.title}</AppText>
    </View>
    <Pressable onPress={onChange} hitSlop={8}><AppText variant="small" style={styles.link}>Change</AppText></Pressable>
  </View>
);

const ProfileField = ({ field, value, onChange, error }) => {
  if (field.type === "date") {
    return <DateField label={field.label} value={value} onChange={onChange} error={error} />;
  }
  if (field.type === "chips" || field.type === "multichips") {
    return <OptionChips label={field.label} options={field.options} value={value} onChange={onChange} error={error} multiple={field.type === "multichips"} />;
  }
  return (
    <TextField
      label={field.label}
      value={value}
      onChangeText={onChange}
      error={error}
      placeholder={field.placeholder}
      multiline={field.type === "multiline"}
      keyboardType={field.type === "number" ? "number-pad" : field.keyboardType}
      autoCapitalize={field.autoCapitalize ?? "sentences"}
      maxLength={field.maxLength}
    />
  );
};

const Summary = ({ role, basics }) => (
  <View style={styles.summary}>
    <AppText variant="h3">Almost done</AppText>
    {[["Role", `${role.emoji}  ${role.title}`], ["Name", basics.fullName], ["Email", basics.email], ["Mobile", basics.mobile]].map(([label, value]) => (
      <View key={label} style={styles.summaryRow}>
        <AppText variant="small" color={palette.slate[500]}>{label}</AppText>
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.summaryValue}>{value}</AppText>
      </View>
    ))}
    {role.value !== "patient" ? (
      <Notice tone="warning">Our team reviews your registration, licence and documents before you can take bookings or orders.</Notice>
    ) : null}
  </View>
);

// Sends a 6-digit code to the email and exchanges it for the proof the register API needs.
const EmailVerifier = ({ email, verified, onVerified, onChangeEmail }) => {
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const [cooldown, setCooldown] = useState(0);
  const timer = useRef(null);

  useEffect(() => () => clearInterval(timer.current), []);
  const startCooldown = (seconds) => {
    clearInterval(timer.current);
    setCooldown(seconds);
    timer.current = setInterval(() => {
      setCooldown((s) => {
        if (s <= 1) clearInterval(timer.current);
        return Math.max(0, s - 1);
      });
    }, 1000);
  };

  const emailValid = useMemo(() => EMAIL_PATTERN.test(email), [email]);
  const codeSentForThisEmail = sentTo && sentTo === email;

  if (verified) {
    return (
      <View style={styles.verified}>
        <BadgeCheck size={18} color={palette.emerald[600]} />
        <AppText variant="small" color={palette.emerald[700]} style={styles.flex}>Email verified</AppText>
        <Pressable onPress={onChangeEmail} hitSlop={8}><AppText variant="small" style={styles.link}>Change email</AppText></Pressable>
      </View>
    );
  }

  const send = async () => {
    if (!emailValid) {
      setMessage({ tone: "error", text: "Enter a valid email address first." });
      return;
    }
    setBusy(true);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await api.post("/auth/otp/send", { email });
      setSentTo(email);
      setCode("");
      setMessage({ tone: "success", text: result.message });
      startCooldown(result.resendAfterSeconds ?? 60);
    } catch (err) {
      if (err.data?.retryAfterSeconds) startCooldown(err.data.retryAfterSeconds);
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (code.length !== 6) {
      setMessage({ tone: "error", text: "Enter the 6-digit code." });
      return;
    }
    setBusy(true);
    try {
      const result = await api.post("/auth/otp/verify", { email, code });
      onVerified(result.verificationToken, email);
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.verifier, shadows.sm]}>
      <Notice tone={message.tone}>{message.text}</Notice>
      {codeSentForThisEmail ? (
        <>
          <AppText variant="label" color={palette.slate[700]}>Enter the code sent to {email}</AppText>
          <OtpInput value={code} onChange={setCode} disabled={busy} />
          <Button title="Verify email" icon={BadgeCheck} loading={busy} onPress={verify} />
          <Button
            title={cooldown ? `Resend code in ${cooldown}s` : "Resend code"}
            variant="ghost"
            size="sm"
            disabled={cooldown > 0 || busy}
            onPress={send}
          />
        </>
      ) : (
        <Button
          title={cooldown ? `Send code in ${cooldown}s` : "Send verification code"}
          variant="secondary"
          icon={Send}
          loading={busy}
          disabled={cooldown > 0}
          onPress={send}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: "row", alignItems: "center", gap: 6 },
  link: { color: palette.indigo[600], fontFamily: fonts.bold },
  stepBody: { gap: 16 },
  stepLabels: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  track: { height: 6, borderRadius: 3, backgroundColor: palette.slate[100], overflow: "hidden" },
  bar: { height: 6, width: "100%", borderRadius: 3, overflow: "hidden", transformOrigin: "left" },
  roleGrid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 },
  roleCell: { width: "50%", padding: 5 },
  roleCard: {
    minHeight: 150,
    padding: 14,
    gap: 6,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: palette.slate[200],
    backgroundColor: palette.white,
  },
  roleCardOn: { borderColor: palette.indigo[500], backgroundColor: palette.indigo[50] },
  roleEmoji: { width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  emoji: { fontSize: 22, lineHeight: 28 },
  emojiSmall: { fontSize: 22, lineHeight: 28 },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: palette.blue[50] },
  verifier: { gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: palette.slate[50], borderWidth: 1, borderColor: palette.slate[200] },
  verified: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: palette.emerald[50] },
  actions: { flexDirection: "row", gap: 10 },
  backBtn: { paddingHorizontal: 4 },
  summary: { gap: 12 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  summaryValue: { flex: 1, textAlign: "right" },
  termsRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  checkbox: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: palette.slate[300], alignItems: "center", justifyContent: "center", marginTop: 1 },
  checkboxOn: { backgroundColor: palette.indigo[600], borderColor: palette.indigo[600] },
  termsText: { flex: 1 },
});

export default RegisterScreen;
