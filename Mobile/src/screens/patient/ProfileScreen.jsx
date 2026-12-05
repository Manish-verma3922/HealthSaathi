import { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { Camera, Save, Trash2 } from "lucide-react-native";
import { AppText, Button, DateField, ErrorState, LoadingState, Notice, OptionChips, PressableScale, ScreenHeader, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { gradients, palette, radius } from "@/theme";
import { initials } from "@/utils/format";

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];
// The backend accepts photos up to ~400 KB of data.
const MAX_PHOTO_LENGTH = 400_000;

const toValues = (profile) => ({
  dateOfBirth: profile?.dateOfBirth ? String(profile.dateOfBirth).slice(0, 10) : "",
  gender: profile?.gender ?? "",
  address: profile?.address ?? "",
  city: profile?.city ?? "",
  state: profile?.state ?? "",
  pincode: profile?.pincode ?? "",
});

// The website's profile page for patients: photo, name, date of birth, gender and address.
const ProfileScreen = () => {
  const { token, user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [values, setValues] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    api.get("/auth/me", { token })
      .then(({ user: account, profile }) => {
        if (cancelled) return;
        setFullName(account?.fullName ?? "");
        setValues(toValues(profile));
      })
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);
  const retry = () => {
    setLoadError("");
    setAttempt((count) => count + 1);
  };

  const set = (name) => (value) => setValues((current) => ({ ...current, [name]: value }));

  const save = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    if (values.pincode && !/^\d{6}$/.test(values.pincode)) {
      setSaving(false);
      setError("Pincode must be 6 digits.");
      return;
    }
    const changes = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ""));
    try {
      const { user: account, profile } = await api.patch("/auth/me", { fullName: fullName.trim(), profile: changes }, { token });
      updateUser(account);
      setValues(toValues(profile));
      setNotice("Profile saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const savePhoto = async (profileImage) => {
    setSavingPhoto(true);
    setError("");
    setNotice("");
    try {
      const { user: account } = await api.patch("/auth/me", { profileImage }, { token });
      updateUser(account);
      setNotice(profileImage ? "Photo updated." : "Photo removed.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingPhoto(false);
    }
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.3, base64: true });
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset?.base64) return;
    const data = `data:image/jpeg;base64,${asset.base64}`;
    if (data.length > MAX_PHOTO_LENGTH) {
      setError("This photo is too large. Crop it closer or choose a smaller photo.");
      return;
    }
    savePhoto(data);
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Edit profile" subtitle="Your name, photo and address" gradient={gradients.indigo} />
      {loadError ? <ErrorState message={loadError} onRetry={retry} /> : !values ? <LoadingState /> : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.photoRow}>
            {user?.profileImage ? (
              <Image source={{ uri: user.profileImage }} style={styles.avatar} accessibilityIgnoresInvertColors />
            ) : (
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
                <AppText variant="h1" color={palette.white}>{initials(fullName || user?.fullName)}</AppText>
              </LinearGradient>
            )}
            <View style={styles.photoActions}>
              <Button title={user?.profileImage ? "Change photo" : "Add photo"} icon={Camera} size="sm" fullWidth={false} loading={savingPhoto} onPress={pickPhoto} />
              {user?.profileImage ? (
                <PressableScale onPress={() => savePhoto("")} style={styles.remove} accessibilityLabel="Remove photo">
                  <Trash2 size={14} color={palette.red[600]} />
                  <AppText variant="caption" color={palette.red[600]}>Remove</AppText>
                </PressableScale>
              ) : null}
            </View>
          </View>

          <Notice tone="error">{error}</Notice>
          <Notice tone="success">{notice}</Notice>

          <TextField label="Full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" />
          <TextField label="Email" value={user?.email ?? ""} editable={false} hint="Email and mobile can't be changed here." />
          <TextField label="Mobile" value={user?.mobile ?? ""} editable={false} />
          <DateField label="Date of birth" value={values.dateOfBirth} onChange={set("dateOfBirth")} />
          <OptionChips label="Gender" options={GENDERS} value={values.gender} onChange={set("gender")} />
          <TextField label="Address" value={values.address} onChangeText={set("address")} multiline />
          <View style={styles.row}>
            <View style={styles.flex}><TextField label="City" value={values.city} onChangeText={set("city")} /></View>
            <View style={styles.flex}><TextField label="State" value={values.state} onChangeText={set("state")} /></View>
          </View>
          <TextField label="Pincode" value={values.pincode} onChangeText={(text) => set("pincode")(text.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" />

          <Button title="Save profile" icon={Save} loading={saving} disabled={!fullName.trim()} onPress={save} />
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 60, gap: 14 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  photoActions: { gap: 8, alignItems: "flex-start" },
  remove: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm },
  row: { flexDirection: "row", gap: 10 },
});

export default ProfileScreen;
