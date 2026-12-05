import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Check, Send } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { fonts, palette, radius } from "@/theme";

// "How long" choices, written so the assistant can read the number of days.
const DURATIONS = [
  { label: "Aaj se", text: "1 din se" },
  { label: "2–3 din", text: "3 din se" },
  { label: "4–7 din", text: "6 din se" },
  { label: "1 hafte se zyada", text: "2 hafte se" },
];

const Chip = ({ label, active, onPress }) => (
  <PressableScale haptic="selection" onPress={onPress} style={[styles.chip, active && styles.chipOn]} accessibilityRole="checkbox" accessibilityState={{ checked: active }} accessibilityLabel={label}>
    {active ? <Check size={14} color={palette.white} /> : null}
    <AppText style={[styles.chipText, active && styles.chipTextOn]}>{label}</AppText>
  </PressableScale>
);

// Tap-to-answer card under the assistant's questions: tick the symptoms you also have and
// pick how long it has lasted, then send it as one message (same as the website).
const QuickReplies = ({ symptoms = [], askDuration = false, onSend, busy }) => {
  const [picked, setPicked] = useState([]);
  const [none, setNone] = useState(false);
  const [duration, setDuration] = useState(null);

  const toggle = (symptom) => {
    setNone(false);
    setPicked((list) => (list.includes(symptom) ? list.filter((item) => item !== symptom) : [...list, symptom]));
  };

  // Only the symptoms the patient has are sent, so "nahi" answers can't be mistaken for symptoms.
  const message = [
    picked.length ? `Ye bhi hai: ${picked.join(", ")}.` : none ? "Inme se aur kuch nahi hai." : "",
    duration ? `${duration.text}.` : "",
  ].filter(Boolean).join(" ");

  return (
    <View style={styles.card}>
      {symptoms.length ? (
        <View>
          <AppText variant="label">Inme se kya kya aur ho raha hai?</AppText>
          <AppText variant="caption" color={palette.slate[500]}>Jo hai us par tap karein</AppText>
          <View style={styles.chips}>
            {symptoms.map((symptom) => <Chip key={symptom} label={symptom} active={picked.includes(symptom)} onPress={() => toggle(symptom)} />)}
            <Chip label="Inme se kuch nahi" active={none} onPress={() => { setPicked([]); setNone((value) => !value); }} />
          </View>
        </View>
      ) : null}

      {askDuration ? (
        <View style={symptoms.length ? styles.durationGap : null}>
          <AppText variant="label">Kab se ho raha hai?</AppText>
          <View style={styles.chips}>
            {DURATIONS.map((item) => <Chip key={item.label} label={item.label} active={duration === item} onPress={() => setDuration(duration === item ? null : item)} />)}
          </View>
        </View>
      ) : null}

      <PressableScale onPress={() => onSend(message)} disabled={!message || busy} style={[styles.send, (!message || busy) && styles.sendOff]} accessibilityLabel="Jawab bhejein">
        <Send size={15} color={palette.white} />
        <AppText style={styles.sendText}>Jawab bhejein</AppText>
      </PressableScale>
      <AppText variant="caption" color={palette.slate[500]} align="center">Ya neeche apne shabdon mein likhein</AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { marginTop: 12, padding: 12, borderRadius: radius.lg, backgroundColor: palette.indigo[50], borderWidth: 1, borderColor: palette.indigo[100], gap: 8 },
  durationGap: { marginTop: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  chipOn: { backgroundColor: palette.indigo[600], borderColor: palette.indigo[600] },
  chipText: { fontFamily: fonts.medium, fontSize: 13, color: palette.slate[700] },
  chipTextOn: { color: palette.white },
  send: { marginTop: 6, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 11, borderRadius: radius.full, backgroundColor: palette.slate[900] },
  sendOff: { backgroundColor: palette.slate[300] },
  sendText: { fontFamily: fonts.bold, fontSize: 14, color: palette.white },
});

export default QuickReplies;
