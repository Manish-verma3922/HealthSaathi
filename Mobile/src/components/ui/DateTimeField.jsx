import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Clock } from "lucide-react-native";
import { colors, fonts, palette, radius } from "@/theme";
import AppText from "./AppText";
import Button from "./Button";

const formatDisplay = (date) =>
  date.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// Date and time picker (e.g. when a train arrives). `value` is a Date or null.
// Android shows the date dialog, then the time dialog; iOS shows one spinner.
const DateTimeField = ({ label, value, onChange, minimumDate = new Date(), placeholder = "Select date and time" }) => {
  // null (closed) | "date" | "time" | "datetime" (iOS)
  const [step, setStep] = useState(null);
  const current = value ?? new Date();

  const open = () => setStep((s) => (s ? null : Platform.OS === "ios" ? "datetime" : "date"));

  const handleChange = (event, picked) => {
    if (Platform.OS !== "android") {
      if (picked) onChange(picked);
      return;
    }
    if (event.type !== "set" || !picked) return setStep(null);
    if (step === "date") {
      // Keep the chosen day with the current (or earlier chosen) time, then ask for the time.
      const next = new Date(picked);
      next.setHours(current.getHours(), current.getMinutes(), 0, 0);
      onChange(next);
      return setStep("time");
    }
    const next = new Date(current);
    next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
    onChange(next);
    return setStep(null);
  };

  return (
    <View>
      {label ? <AppText variant="label" color={palette.slate[700]} style={styles.label}>{label}</AppText> : null}
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${label || "Date and time"}: ${value ? formatDisplay(value) : "not set"}`}
        style={styles.box}
      >
        <Clock size={18} color={palette.slate[400]} />
        <AppText style={[styles.value, !value && { color: palette.slate[400] }]}>
          {value ? formatDisplay(value) : placeholder}
        </AppText>
      </Pressable>
      {step ? (
        <View>
          <DateTimePicker
            value={current}
            mode={step}
            display={Platform.OS === "ios" ? "spinner" : "default"}
            minimumDate={step === "time" ? undefined : minimumDate}
            onChange={handleChange}
          />
          {Platform.OS === "ios" ? <Button title="Done" variant="secondary" size="sm" onPress={() => setStep(null)} /> : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  label: { marginBottom: 7 },
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: palette.white,
  },
  value: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
});

export default DateTimeField;
