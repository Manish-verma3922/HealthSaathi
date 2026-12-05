import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, fonts, gradients, palette, radius } from "@/theme";
import AppText from "./AppText";
import PressableScale from "./PressableScale";

// Tap-to-choose replacement for the website's <select> fields (gender, vehicle type…).
// With `multiple`, `value` is an array and each tap adds or removes that option.
const OptionChips = ({ label, options, value, onChange, error, multiple = false }) => (
  <View>
    {label ? <AppText variant="label" color={palette.slate[700]} style={styles.label}>{label}</AppText> : null}
    <View style={styles.row} accessibilityRole={multiple ? undefined : "radiogroup"}>
      {options.map((option) => {
        const selected = multiple ? (value ?? []).includes(option.value) : option.value === value;
        return (
          <PressableScale
            key={option.value}
            haptic="selection"
            onPress={() => onChange(multiple
              ? (selected ? value.filter((item) => item !== option.value) : [...(value ?? []), option.value])
              : option.value)}
            accessibilityRole={multiple ? "checkbox" : "radio"}
            accessibilityState={multiple ? { checked: selected } : { selected }}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            {selected ? (
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            ) : null}
            <AppText style={[styles.chipText, { color: selected ? palette.white : palette.slate[700] }]}>
              {option.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
    {error ? <AppText variant="caption" color={palette.red[600]} style={styles.error}>{error}</AppText> : null}
  </View>
);

const styles = StyleSheet.create({
  label: { marginBottom: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    overflow: "hidden",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: palette.white,
  },
  chipSelected: { borderColor: "transparent" },
  chipText: { fontFamily: fonts.semibold, fontSize: 14 },
  error: { marginTop: 6 },
});

export default OptionChips;
