import { useCallback, useEffect, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Check, FileCheck2, FileUp, Languages, LogOut, ShieldAlert, Trash2, X } from "lucide-react-native";
import { AppText, Button, Notice, PressableScale, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { LANGUAGES, setLanguage, useLanguage } from "@/i18n/translate";
import { gradients, palette, radius, textVariants } from "@/theme";
import { openProtectedFile, pickDocument } from "@/utils/files";

const PARTNER_ROLES = ["doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider"];

const Row = ({ icon: Icon, label, value, onPress, tone = palette.indigo[600], accessibilityLabel }) => (
  <PressableScale scaleTo={0.98} onPress={onPress} style={styles.row} accessibilityLabel={accessibilityLabel ?? label}>
    <View style={[styles.icon, { backgroundColor: tone === palette.red[600] ? palette.red[50] : palette.indigo[50] }]}>
      <Icon size={18} color={tone} />
    </View>
    <View style={styles.flex}>
      <AppText variant="bodyStrong" color={tone === palette.red[600] ? palette.red[700] : undefined}>{label}</AppText>
      {value ? <AppText variant="caption" color={palette.slate[500]}>{value}</AppText> : null}
    </View>
  </PressableScale>
);

// Language for the whole app (Google Translate); shown to guests too.
export const LanguageRow = () => {
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((item) => item.code === language) ?? LANGUAGES[0];
  return (
    <View style={styles.group}>
      <Row icon={Languages} label="Language" value={current.label} onPress={() => setOpen(true)} accessibilityLabel="Change language" />
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <AppText variant="h3">Choose language</AppText>
            <PressableScale onPress={() => setOpen(false)} accessibilityLabel="Close language list"><X size={22} color={palette.slate[500]} /></PressableScale>
          </View>
          <ScrollView>
            {LANGUAGES.map((item) => (
              <PressableScale
                key={item.code}
                scaleTo={0.98}
                style={styles.languageRow}
                accessibilityLabel={item.label}
                onPress={() => {
                  setLanguage(item.code);
                  setOpen(false);
                }}
              >
                {/* Plain Text: language names stay in their own script and are never translated. */}
                <Text style={[textVariants.bodyStrong, styles.flex, { color: palette.slate[900] }]}>{item.label}</Text>
                {item.code === language ? <Check size={20} color={palette.emerald[600]} /> : null}
              </PressableScale>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

// Partners upload their licence; an admin checks it before approving the account.
const LicenseRow = () => {
  const { token } = useAuth();
  const [state, setState] = useState({ loading: true, license: null, label: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.get("/auth/me/license", { token })
      .then((result) => !cancelled && setState({ loading: false, license: result.license, label: result.label }))
      .catch(() => !cancelled && setState((current) => ({ ...current, loading: false })));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const upload = async () => {
    try {
      const file = await pickDocument();
      if (!file) return;
      setBusy(true);
      const result = await api.post("/auth/me/license", file, { token });
      setState((current) => ({ ...current, license: result.license }));
      Alert.alert("Licence uploaded", result.message);
    } catch (error) {
      Alert.alert("Could not upload", error.message);
    } finally {
      setBusy(false);
    }
  };

  const { license, label, loading } = state;
  const choose = () => {
    if (!license) return upload();
    return Alert.alert("Licence document", `${label}\n\nUploaded: ${license.fileName}`, [
      { text: "Close", style: "cancel" },
      { text: "View", onPress: () => openProtectedFile("/auth/me/license/file", token, license.fileName).catch((error) => Alert.alert("Could not open", error.message)) },
      { text: "Replace", onPress: upload },
    ]);
  };
  return (
    <Row
      icon={license ? FileCheck2 : busy ? FileUp : ShieldAlert}
      label={busy ? "Uploading licence…" : "Licence document"}
      value={loading ? "Loading…" : license ? `Uploaded: ${license.fileName}` : `Not uploaded. ${label || "Upload it"} to get approved.`}
      tone={license ? palette.emerald[600] : palette.indigo[600]}
      onPress={busy ? undefined : choose}
    />
  );
};

// Signed-in extras: licence (partners), sign out everywhere, delete account.
export const AccountTools = () => {
  const { user, token, logoutEverywhere, deleteAccount } = useAuth();
  const [deleting, setDeleting] = useState(null); // null | { blockers } while the dialog is open
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const closeDialog = useCallback(() => {
    setDeleting(null);
    setPassword("");
    setConfirmText("");
    setError("");
  }, []);

  if (!user || user.role === "admin") return null;

  const signOutEverywhere = () =>
    Alert.alert("Sign out on all devices?", "Every phone and browser signed in to this account will be signed out, including this one.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out everywhere",
        style: "destructive",
        onPress: () => logoutEverywhere().catch((requestError) => Alert.alert("Could not sign out", requestError.message)),
      },
    ]);

  const startDelete = async () => {
    try {
      const check = await api.get("/auth/me/deletion-check", { token });
      setDeleting({ blockers: check.blockers });
    } catch (requestError) {
      Alert.alert("Could not check your account", requestError.message);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    setError("");
    try {
      await deleteAccount(password);
      closeDialog();
    } catch (requestError) {
      setError(requestError.data?.blockers?.join("\n") || requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.group}>
      {PARTNER_ROLES.includes(user.role) ? <LicenseRow /> : null}
      <Row icon={LogOut} label="Sign out on all devices" value="If you lost a phone or used someone else's" onPress={signOutEverywhere} />
      <Row icon={Trash2} label="Delete my account" value="Erase your profile and health data" onPress={startDelete} tone={palette.red[600]} />

      <Modal visible={Boolean(deleting)} transparent animationType="slide" onRequestClose={closeDialog}>
        <Pressable style={styles.backdrop} onPress={closeDialog} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <AppText variant="h3">Delete my account</AppText>
            <PressableScale onPress={closeDialog} accessibilityLabel="Close delete dialog"><X size={22} color={palette.slate[500]} /></PressableScale>
          </View>
          {deleting?.blockers?.length ? (
            <View style={styles.dialogBody}>
              <AppText variant="bodyStrong">Please finish these first:</AppText>
              {deleting.blockers.map((item) => <AppText key={item} variant="small">• {item}</AppText>)}
              <Button title="OK" variant="secondary" onPress={closeDialog} />
            </View>
          ) : (
            <View style={styles.dialogBody}>
              <AppText variant="small" color={palette.slate[600]}>
                Your profile, health records, uploaded prescriptions and family members are erased permanently. Invoices and
                consultation notes the law requires us to keep are stored without your name.
              </AppText>
              <Notice tone="error">{error}</Notice>
              <TextField label="Your password" secure value={password} onChangeText={setPassword} autoComplete="current-password" />
              <TextField label="Type DELETE to confirm" value={confirmText} onChangeText={setConfirmText} autoCapitalize="characters" autoCorrect={false} />
              <Button
                title="Permanently delete"
                icon={Trash2}
                gradient={gradients.red}
                loading={busy}
                disabled={!password || confirmText.trim() !== "DELETE"}
                onPress={confirmDelete}
              />
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { marginHorizontal: 16, marginTop: 16, borderRadius: radius.xl, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[100], overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  icon: { width: 38, height: 38, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)" },
  sheet: { maxHeight: "80%", backgroundColor: palette.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingBottom: 32 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  languageRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  dialogBody: { padding: 16, gap: 12 },
});
