import { useState } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CheckCircle2, Plus, Trash2, X } from "lucide-react-native";
import { AppText, Button, Card, DateField, Notice, PressableScale, TextField } from "@/components/ui";
import { gradients, palette } from "@/theme";

const emptyItem = { name: "", dosage: "", frequency: "", durationDays: "", instructions: "" };

// Finish a consultation, optionally writing an e-prescription (PDF goes to the patient).
const CompleteSheet = ({ appointment, onClose, onSubmit }) => {
  const [diagnosis, setDiagnosis] = useState("");
  const [note, setNote] = useState("");
  const [followUpOn, setFollowUpOn] = useState("");
  const [items, setItems] = useState([{ ...emptyItem }]);
  // Follow-ups can be booked up to a year ahead.
  const [maxFollowUp] = useState(() => new Date(Date.now() + 365 * 86_400_000));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const setItem = (index, key) => (value) => setItems((prev) => prev.map((item, i) => (i === index ? { ...item, [key]: value } : item)));

  const submit = async () => {
    setSaving(true);
    setError("");
    const filled = items.filter((item) => Object.values(item).some((value) => String(value).trim()));
    const hasPrescription = filled.length || diagnosis.trim() || followUpOn;
    try {
      await onSubmit({
        note: note.trim(),
        ...(hasPrescription && {
          prescription: {
            diagnosis: diagnosis.trim(),
            items: filled.map((item) => ({ ...item, durationDays: item.durationDays ? Number(item.durationDays) : undefined })),
            ...(followUpOn && { followUpOn }),
          },
        }),
      });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.flex}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <AppText variant="h2">Complete consultation</AppText>
            <AppText variant="small" color={palette.slate[500]}>{appointment.patientName || appointment.patient?.fullName}</AppText>
          </View>
          <PressableScale onPress={onClose} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></PressableScale>
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <TextField label="Diagnosis (optional)" value={diagnosis} onChangeText={setDiagnosis} placeholder="e.g. Viral fever" />
          <AppText variant="h3">Medicines</AppText>
          {items.map((item, index) => (
            <Card key={index} style={styles.item}>
              <View style={styles.row}>
                <AppText variant="label" style={styles.flex}>Medicine {index + 1}</AppText>
                {items.length > 1 ? (
                  <PressableScale onPress={() => setItems((prev) => prev.filter((_, i) => i !== index))} accessibilityLabel="Remove medicine">
                    <Trash2 size={18} color={palette.slate[400]} />
                  </PressableScale>
                ) : null}
              </View>
              <TextField placeholder="Name, e.g. Paracetamol 650" value={item.name} onChangeText={setItem(index, "name")} accessibilityLabel="Medicine name" />
              <View style={styles.row}>
                <TextField style={styles.flex} placeholder="Dose, e.g. 1 tab" value={item.dosage} onChangeText={setItem(index, "dosage")} accessibilityLabel="Dosage" />
                <TextField style={styles.flex} placeholder="e.g. 1-0-1" value={item.frequency} onChangeText={setItem(index, "frequency")} accessibilityLabel="Frequency" />
              </View>
              <View style={styles.row}>
                <TextField style={styles.days} placeholder="Days" keyboardType="number-pad" value={item.durationDays} onChangeText={setItem(index, "durationDays")} accessibilityLabel="Days" />
                <TextField style={styles.flex} placeholder="After food…" value={item.instructions} onChangeText={setItem(index, "instructions")} accessibilityLabel="Instructions" />
              </View>
            </Card>
          ))}
          <Button title="Add medicine" icon={Plus} variant="secondary" size="sm" onPress={() => setItems((prev) => [...prev, { ...emptyItem }])} />
          <DateField label="Follow-up on (optional)" value={followUpOn} onChange={setFollowUpOn} maximumDate={maxFollowUp} />
          <TextField label="Note for the patient (optional)" multiline value={note} onChangeText={setNote} />
          <Notice tone="error">{error}</Notice>
          <Button title="Complete & send" icon={CheckCircle2} gradient={gradients.teal} loading={saving} onPress={submit} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  body: { padding: 16, gap: 14, paddingBottom: 60 },
  item: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  days: { width: 90 },
});

export default CompleteSheet;
