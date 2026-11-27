import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Check, Minus, Plus, Search, X } from "lucide-react-native";
import { colors, fonts, gradients, palette, radius, shadows } from "@/theme";
import { formatTime, upcomingDays } from "@/utils/format";
import AppText from "./AppText";
import PressableScale from "./PressableScale";

// Search box that reports its text after a short pause (so lists don't refetch on every key).
export const SearchBar = ({ value, onChangeText, placeholder = "Search", delay = 350, style }) => {
  const [text, setText] = useState(value ?? "");
  useEffect(() => {
    const timer = setTimeout(() => {
      if (text !== value) onChangeText(text);
    }, delay);
    return () => clearTimeout(timer);
    // Only the typed text should restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <View style={[styles.search, shadows.sm, style]}>
      <Search size={18} color={palette.slate[400]} />
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={palette.slate[400]}
        returnKeyType="search"
        autoCorrect={false}
        style={styles.searchInput}
        accessibilityLabel={placeholder}
      />
      {text ? (
        <Pressable onPress={() => { setText(""); onChangeText(""); }} hitSlop={10} accessibilityLabel="Clear search">
          <X size={16} color={palette.slate[400]} />
        </Pressable>
      ) : null}
    </View>
  );
};

// − qty + stepper.
export const QuantityStepper = ({ value, onChange, max = 20, small = false }) => (
  <View style={[styles.stepper, small && styles.stepperSmall]}>
    <PressableScale haptic="selection" onPress={() => onChange(value - 1)} accessibilityLabel="Decrease quantity" style={styles.stepBtn}>
      <Minus size={small ? 14 : 16} color={palette.indigo[700]} strokeWidth={2.6} />
    </PressableScale>
    <AppText style={styles.stepValue} accessibilityLabel={`Quantity ${value}`}>{value}</AppText>
    <PressableScale haptic="selection" disabled={value >= max} onPress={() => onChange(value + 1)} accessibilityLabel="Increase quantity" style={[styles.stepBtn, value >= max && styles.disabled]}>
      <Plus size={small ? 14 : 16} color={palette.indigo[700]} strokeWidth={2.6} />
    </PressableScale>
  </View>
);

// Horizontal strip of the next days for booking screens. value: "YYYY-MM-DD"
export const DateStrip = ({ value, onChange, days = 14 }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates}>
    {upcomingDays(days).map((day) => {
      const selected = day.iso === value;
      return (
        <PressableScale
          key={day.iso}
          haptic="selection"
          onPress={() => onChange(day.iso)}
          accessibilityRole="button"
          accessibilityState={{ selected }}
          accessibilityLabel={`${day.weekday} ${day.day} ${day.month}`}
          style={[styles.date, selected && styles.dateOn]}
        >
          {selected ? <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
          <AppText style={[styles.dateWeek, selected && styles.white]}>{day.weekday}</AppText>
          <AppText style={[styles.dateDay, selected && styles.white]}>{day.day}</AppText>
          <AppText style={[styles.dateWeek, selected && styles.white]}>{day.month}</AppText>
        </PressableScale>
      );
    })}
  </ScrollView>
);

// Grid of time slots: [{ startsAt, isAvailable }]
export const SlotGrid = ({ slots, value, onChange }) => (
  <View style={styles.slots}>
    {slots.map((slot) => {
      const key = new Date(slot.startsAt).toISOString();
      const selected = key === value;
      return (
        <PressableScale
          key={key}
          haptic="selection"
          disabled={!slot.isAvailable}
          onPress={() => onChange(key)}
          accessibilityRole="button"
          accessibilityState={{ selected, disabled: !slot.isAvailable }}
          style={[styles.slot, selected && styles.slotOn, !slot.isAvailable && styles.slotOff]}
        >
          <AppText style={[styles.slotText, selected && styles.white, !slot.isAvailable && styles.slotTextOff]}>{formatTime(slot.startsAt)}</AppText>
        </PressableScale>
      );
    })}
  </View>
);

// Vertical progress steps. steps: string[] of labels, current: index of the latest done step.
export const Timeline = ({ steps, current, failed = false }) => (
  <View style={styles.timeline}>
    {steps.map((label, index) => {
      const done = index <= current;
      const last = index === steps.length - 1;
      return (
        <Animated.View key={label} entering={FadeInDown.delay(index * 70).duration(400)} style={styles.tRow}>
          <View style={styles.tRail}>
            <View style={[styles.tDot, done && (failed && index === current ? styles.tDotFail : styles.tDotOn)]}>
              {done ? <Check size={12} color={palette.white} strokeWidth={3} /> : null}
            </View>
            {!last ? <View style={[styles.tLine, index < current && styles.tLineOn]} /> : null}
          </View>
          <AppText variant={done ? "bodyStrong" : "body"} color={done ? colors.text : palette.slate[400]} style={styles.tLabel}>{label}</AppText>
        </Animated.View>
      );
    })}
  </View>
);

// Label/value row used in summaries.
export const InfoRow = ({ label, value, strong = false }) => (
  <View style={styles.infoRow}>
    <AppText variant="small" color={palette.slate[500]}>{label}</AppText>
    <AppText variant={strong ? "h3" : "bodyStrong"} style={styles.infoValue} numberOfLines={2}>{value}</AppText>
  </View>
);

export const SectionTitle = ({ children, action, onAction }) => (
  <View style={styles.sectionTitle}>
    <AppText variant="h3">{children}</AppText>
    {action ? (
      <Pressable onPress={onAction} hitSlop={8}><AppText variant="small" style={styles.link}>{action}</AppText></Pressable>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 50, paddingHorizontal: 14, borderRadius: radius.lg, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  stepper: { flexDirection: "row", alignItems: "center", gap: 6, padding: 4, borderRadius: radius.full, backgroundColor: palette.indigo[50] },
  stepperSmall: { padding: 2 },
  stepBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: palette.white, alignItems: "center", justifyContent: "center" },
  stepValue: { minWidth: 22, textAlign: "center", fontFamily: fonts.bold, fontSize: 15, color: palette.indigo[700] },
  disabled: { opacity: 0.4 },
  dates: { gap: 8, paddingHorizontal: 2 },
  date: { overflow: "hidden", width: 62, paddingVertical: 10, alignItems: "center", borderRadius: radius.lg, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  dateOn: { borderColor: "transparent" },
  dateWeek: { fontFamily: fonts.medium, fontSize: 11, color: palette.slate[500] },
  dateDay: { fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 26, color: palette.slate[900] },
  white: { color: palette.white },
  slots: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slot: { overflow: "hidden", minWidth: "30%", flexGrow: 1, paddingVertical: 10, alignItems: "center", borderRadius: radius.md, backgroundColor: palette.white, borderWidth: 1.5, borderColor: palette.indigo[100] },
  slotOn: { backgroundColor: palette.indigo[600], borderColor: palette.indigo[600] },
  slotOff: { backgroundColor: palette.slate[50], borderColor: palette.slate[100] },
  slotText: { fontFamily: fonts.semibold, fontSize: 13, color: palette.indigo[700] },
  slotTextOff: { color: palette.slate[400], textDecorationLine: "line-through" },
  timeline: { gap: 0 },
  tRow: { flexDirection: "row", gap: 12, minHeight: 40 },
  tRail: { alignItems: "center", width: 22 },
  tDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: palette.slate[300], backgroundColor: palette.white, alignItems: "center", justifyContent: "center" },
  tDotOn: { backgroundColor: palette.emerald[500], borderColor: palette.emerald[500] },
  tDotFail: { backgroundColor: palette.red[500], borderColor: palette.red[500] },
  tLine: { flex: 1, width: 2, backgroundColor: palette.slate[200], marginVertical: 2 },
  tLineOn: { backgroundColor: palette.emerald[500] },
  tLabel: { paddingTop: 1 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  infoValue: { flex: 1, textAlign: "right" },
  sectionTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  link: { color: palette.indigo[600], fontFamily: fonts.bold },
});
