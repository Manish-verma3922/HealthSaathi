import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { CalendarDays } from "lucide-react-native";
import { colors, fonts, palette, radius } from "@/theme";
import AppText from "./AppText";
import Button from "./Button";

const toIsoDate = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const formatDisplay = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

// Date of birth picker. `value` and `onChange` use "YYYY-MM-DD", like the website's <input type="date">.
const DateField = ({ label, value, onChange, error, maximumDate = new Date(), placeholder = "Select date" }) => {
  const [open, setOpen] = useState(false);
  const current = value ? new Date(`${value}T00:00:00`) : new Date(2000, 0, 1);

  const handleChange = (event, date) => {
    if (Platform.OS === "android") setOpen(false);
    if (event.type === "set" && date) onChange(toIsoDate(date));
  };

  return (
    <View>
      {label ? <AppText variant="label" color={palette.slate[700]} style={styles.label}>{label}</AppText> : null}
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={`${label || "Date"}: ${value ? formatDisplay(value) : "not set"}`}
        style={[styles.box, error && { borderColor: palette.red[500] }]}
      >
        <CalendarDays size={18} color={palette.slate[400]} />
        <AppText style={[styles.value, !value && { color: palette.slate[400] }]}>
          {value ? formatDisplay(value) : placeholder}
        </AppText>
      </Pressable>
      {error ? <AppText variant="caption" color={palette.red[600]} style={styles.error}>{error}</AppText> : null}
      {open ? (
        <View>
          <DateTimePicker
            value={current}
            mode="date"
            display={Platform.OS === "ios" ? "spinner" : "default"}
            maximumDate={maximumDate}
            onChange={handleChange}
          />
          {Platform.OS === "ios" ? <Button title="Done" variant="secondary" size="sm" onPress={() => setOpen(false)} /> : null}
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
  error: { marginTop: 6 },
});

export default DateField;
