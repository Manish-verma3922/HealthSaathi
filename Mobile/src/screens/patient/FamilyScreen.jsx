import { useState } from "react";
import { Alert, Modal, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Phone, Trash2, UserPlus, Users, X } from "lucide-react-native";
import { AppText, Button, Card, DateField, EmptyState, ErrorState, HeaderIconButton, LoadingState, Notice, OptionChips, PressableScale, ScreenHeader, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { gradients, palette, radius } from "@/theme";
import { formatDate, initials, titleCase } from "@/utils/format";

const RELATIONS = ["spouse", "father", "mother", "son", "daughter", "brother", "sister", "grandparent", "other"];
const empty = { fullName: "", relation: "", gender: "", dateOfBirth: "", mobile: "" };

// Family members you can book doctors, tests and medicines for.
const FamilyScreen = () => {
  const { token } = useAuth();
  const { data, error, loading, reload } = useApi("/family");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const members = data?.members ?? [];
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    if (form.fullName.trim().length < 2) return setFormError("Enter the full name.");
    if (!form.relation) return setFormError("Choose the relation.");
    setSaving(true);
    setFormError("");
    try {
      await api.post("/family", {
        fullName: form.fullName.trim(),
        relation: form.relation,
        ...(form.gender && { gender: form.gender }),
        ...(form.dateOfBirth && { dateOfBirth: form.dateOfBirth }),
        ...(form.mobile.trim() && { mobile: form.mobile.trim() }),
      }, { token });
      setForm(null);
      reload();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  const remove = (member) =>
    Alert.alert(`Remove ${member.fullName}?`, "Past bookings stay in your history.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => {
        try {
          await api.delete(`/family/${member._id}`, { token });
          reload();
        } catch (err) {
          Alert.alert("Could not remove", err.message);
        }
      } },
    ]);

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="My family"
        subtitle={data ? `${members.length} of ${data.max} members` : "Book care for your loved ones"}
        gradient={gradients.rose}
        right={<HeaderIconButton icon={UserPlus} label="Add family member" onPress={() => { setForm(empty); setFormError(""); }} />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {loading ? <LoadingState rows={3} /> : error ? <ErrorState message={error} onRetry={reload} /> : members.length ? members.map((member, index) => (
          <Card key={member._id} index={index}>
            <View style={styles.row}>
              <LinearGradient colors={gradients.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
                <AppText variant="h3" color={palette.white}>{initials(member.fullName)}</AppText>
              </LinearGradient>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{member.fullName}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>
                  {[titleCase(member.relation), member.gender && titleCase(member.gender), member.dateOfBirth && `Born ${formatDate(member.dateOfBirth)}`].filter(Boolean).join(" · ")}
                </AppText>
                {member.mobile ? <View style={styles.inline}><Phone size={12} color={palette.slate[400]} /><AppText variant="caption" color={palette.slate[500]}>{member.mobile}</AppText></View> : null}
              </View>
              <PressableScale onPress={() => remove(member)} accessibilityLabel={`Remove ${member.fullName}`} style={styles.iconBtn}>
                <Trash2 size={17} color={palette.slate[400]} />
              </PressableScale>
            </View>
          </Card>
        )) : (
          <EmptyState icon={Users} title="No family members yet" message="Add parents, children or your spouse to book doctors, tests and medicines for them." action="Add a member" onAction={() => setForm(empty)} gradient={gradients.rose} />
        )}
      </ScrollView>

      <Modal visible={Boolean(form)} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setForm(null)}>
        {form ? (
          <SafeAreaView style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <AppText variant="h2">Add family member</AppText>
              <PressableScale onPress={() => setForm(null)} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></PressableScale>
            </View>
            <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
              <TextField label="Full name" value={form.fullName} onChangeText={set("fullName")} autoCapitalize="words" />
              <OptionChips label="Relation" options={RELATIONS.map((value) => ({ value, label: titleCase(value) }))} value={form.relation} onChange={set("relation")} />
              <OptionChips label="Gender (optional)" options={["male", "female", "other"].map((value) => ({ value, label: titleCase(value) }))} value={form.gender} onChange={set("gender")} />
              <DateField label="Date of birth (optional)" value={form.dateOfBirth} onChange={set("dateOfBirth")} />
              <TextField label="Mobile (optional)" keyboardType="phone-pad" value={form.mobile} onChangeText={set("mobile")} maxLength={13} />
              <Notice tone="error">{formError}</Notice>
              <Button title="Add member" icon={UserPlus} gradient={gradients.rose} loading={saving} onPress={save} />
            </ScrollView>
          </SafeAreaView>
        ) : null}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  avatar: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: palette.slate[50] },
  sheet: { flex: 1, backgroundColor: palette.slate[50] },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: palette.slate[100], borderRadius: radius.sm },
  sheetBody: { padding: 16, gap: 16, paddingBottom: 60 },
});

export default FamilyScreen;
