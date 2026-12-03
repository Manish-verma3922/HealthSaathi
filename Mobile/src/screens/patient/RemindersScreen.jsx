import { useState } from "react";
import { Alert, Modal, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { AlarmClock, Check, Plus, Trash2, X } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, HeaderIconButton, LoadingState, Notice, PressableScale, ScreenHeader, SectionTitle, TextField } from "@/components/ui";
import PersonChips from "@/components/patient/PersonChips";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { gradients, palette, radius } from "@/theme";

const TIMES = [["08:00", "Morning 8 AM"], ["14:00", "Afternoon 2 PM"], ["18:00", "Evening 6 PM"], ["21:00", "Night 9 PM"]];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const timeLabel = (time) => {
  const [hour, minute] = time.split(":").map(Number);
  return `${((hour + 11) % 12) + 1}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
};
const emptyForm = { medicineName: "", dose: "1 tablet", instructions: "after food", times: ["08:00"], pillsLeft: "", memberId: "" };

// Dose reminders (push notifications at each time) and "running low, reorder" alerts.
const RemindersScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const { data, error, loading, refreshing, refresh, reload } = useApi("/medicine-reminders");
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
  const toggleTime = (time) => setForm((prev) => ({ ...prev, times: prev.times.includes(time) ? prev.times.filter((item) => item !== time) : [...prev.times, time].sort() }));

  const save = async () => {
    if (form.medicineName.trim().length < 2) return setFormError("Enter the medicine name.");
    if (!form.times.length) return setFormError("Choose at least one time.");
    setSaving(true);
    setFormError("");
    try {
      await api.post("/medicine-reminders", { ...form, pillsLeft: form.pillsLeft === "" ? null : Number(form.pillsLeft) }, { token });
      setForm(null);
      reload();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  const log = async (dose, status) => {
    try {
      const result = await api.post(`/medicine-reminders/${dose.reminderId}/log`, { time: dose.time, status }, { token });
      if (result.refillAlert) Alert.alert("Running low", "You will need a refill soon. We sent you a reminder to reorder.");
      reload();
    } catch (err) {
      Alert.alert("Could not save", err.message);
    }
  };

  const remove = (reminder) => Alert.alert(`Delete ${reminder.medicineName}?`, "You will stop getting reminders for it.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => api.delete(`/medicine-reminders/${reminder._id}`, { token }).then(reload).catch((err) => Alert.alert("Could not delete", err.message)) },
  ]);

  const reminders = data?.reminders ?? [];
  const today = data?.today ?? [];
  return (
    <View style={styles.flex}>
      <ScreenHeader title="Medicine reminders" subtitle="Never miss a dose" gradient={gradients.violet}
        right={<HeaderIconButton icon={Plus} label="Add reminder" onPress={() => { setForm(emptyForm); setFormError(""); }} />} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.violet[600]} />}>
        {loading ? <LoadingState rows={3} /> : error ? <ErrorState message={error} onRetry={reload} /> : !reminders.length ? (
          <EmptyState icon={AlarmClock} title="No reminders yet" message="Add your daily medicines and we will notify you at each time." action="Add reminder" onAction={() => setForm(emptyForm)} gradient={gradients.violet} />
        ) : (
          <>
            <SectionTitle>Today</SectionTitle>
            {today.length ? today.map((dose, index) => (
              <Card key={`${dose.reminderId}-${dose.time}`} index={index}>
                <View style={styles.row}>
                  <AppText variant="bodyStrong" style={styles.time}>{timeLabel(dose.time)}</AppText>
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong">{dose.medicineName}</AppText>
                    <AppText variant="caption" color={palette.slate[500]}>{[dose.dose, dose.personName && `for ${dose.personName}`].filter(Boolean).join(" · ")}</AppText>
                  </View>
                  {dose.status === "taken" || dose.status === "skipped" ? (
                    <Badge label={dose.status === "taken" ? "Taken" : "Skipped"} tone={dose.status === "taken" ? "success" : "neutral"} />
                  ) : (
                    <View style={styles.row}>
                      <PressableScale onPress={() => log(dose, "taken")} style={styles.taken} accessibilityLabel={`Mark ${dose.medicineName} at ${dose.time} as taken`}><Check size={18} color={palette.white} /></PressableScale>
                      <PressableScale onPress={() => log(dose, "skipped")} style={styles.skip} accessibilityLabel={`Skip ${dose.medicineName} at ${dose.time}`}><X size={18} color={palette.slate[600]} /></PressableScale>
                    </View>
                  )}
                </View>
              </Card>
            )) : <AppText variant="small" color={palette.slate[500]}>No doses today.</AppText>}

            <SectionTitle>All reminders</SectionTitle>
            {reminders.map((reminder, index) => {
              const low = reminder.pillsLeft !== null && reminder.pillsLeft <= reminder.refillAlertAt;
              return (
                <Card key={reminder._id} index={index}>
                  <View style={styles.row}>
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong">{reminder.medicineName}</AppText>
                      <AppText variant="caption" color={palette.slate[500]}>{`${reminder.times.map(timeLabel).join(", ")} · ${reminder.daysOfWeek.length ? reminder.daysOfWeek.map((day) => DAYS[day]).join(", ") : "Every day"}`}</AppText>
                    </View>
                    <PressableScale onPress={() => remove(reminder)} accessibilityLabel={`Delete ${reminder.medicineName} reminder`} style={styles.iconBtn}><Trash2 size={16} color={palette.slate[400]} /></PressableScale>
                  </View>
                  {reminder.pillsLeft !== null ? (
                    <PressableScale onPress={() => low && router.push(`/patient/medicines?search=${encodeURIComponent(reminder.medicineName)}`)} style={[styles.pills, low && styles.low]} accessibilityLabel="Reorder">
                      <AppText variant="small" color={low ? palette.amber[900] : palette.slate[600]}>{`${Math.floor(reminder.pillsLeft)} left${low ? " — running low, tap to reorder" : ""}`}</AppText>
                    </PressableScale>
                  ) : null}
                </Card>
              );
            })}
          </>
        )}
      </ScrollView>

      <Modal visible={Boolean(form)} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setForm(null)}>
        {form ? (
          <SafeAreaView style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <AppText variant="h2">New reminder</AppText>
              <PressableScale onPress={() => setForm(null)} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></PressableScale>
            </View>
            <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
              <TextField label="Medicine name" value={form.medicineName} onChangeText={set("medicineName")} placeholder="e.g. Metformin 500" />
              <TextField label="Dose" value={form.dose} onChangeText={set("dose")} />
              <TextField label="How to take" value={form.instructions} onChangeText={set("instructions")} />
              <AppText variant="label" color={palette.slate[700]}>Times</AppText>
              <View style={styles.chips}>
                {TIMES.map(([time, label]) => (
                  <PressableScale key={time} onPress={() => toggleTime(time)} style={[styles.chip, form.times.includes(time) && styles.chipOn]} accessibilityLabel={label} accessibilityState={{ selected: form.times.includes(time) }}>
                    <AppText variant="small" color={form.times.includes(time) ? palette.white : palette.slate[700]}>{label}</AppText>
                  </PressableScale>
                ))}
              </View>
              <TextField label="Pills left (optional)" keyboardType="number-pad" value={form.pillsLeft} onChangeText={set("pillsLeft")} hint="We remind you to reorder when 5 are left." />
              <PersonChips value={form.memberId} onChange={set("memberId")} />
              <Notice tone="error">{formError}</Notice>
              <Button title="Save reminder" icon={AlarmClock} gradient={gradients.violet} loading={saving} onPress={save} />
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
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  time: { width: 76 },
  taken: { width: 38, height: 38, borderRadius: 19, backgroundColor: palette.emerald[600], alignItems: "center", justifyContent: "center" },
  skip: { width: 38, height: 38, borderRadius: 19, backgroundColor: palette.slate[100], alignItems: "center", justifyContent: "center" },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: palette.slate[50] },
  pills: { padding: 10, borderRadius: radius.md, backgroundColor: palette.slate[50] },
  low: { backgroundColor: palette.amber[50] },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full, backgroundColor: palette.slate[100] },
  chipOn: { backgroundColor: palette.violet[600] },
  sheet: { flex: 1, backgroundColor: palette.slate[50] },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  sheetBody: { padding: 16, gap: 14, paddingBottom: 60 },
});

export default RemindersScreen;
