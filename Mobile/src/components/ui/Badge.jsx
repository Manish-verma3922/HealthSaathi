import { StyleSheet, View } from "react-native";
import { fonts, palette, radius } from "@/theme";
import { statusLabel, statusTone } from "@/utils/status";
import AppText from "./AppText";

const tones = {
  info: { bg: palette.indigo[50], fg: palette.indigo[700], dot: palette.indigo[500] },
  success: { bg: palette.emerald[50], fg: palette.emerald[700], dot: palette.emerald[500] },
  warning: { bg: palette.amber[50], fg: palette.amber[900], dot: palette.amber[500] },
  danger: { bg: palette.red[50], fg: palette.red[700], dot: palette.red[500] },
  neutral: { bg: palette.slate[100], fg: palette.slate[700], dot: palette.slate[400] },
};

// Small rounded pill. Give `status` for backend statuses, or `label` + `tone`.
const Badge = ({ status, label, tone, icon: Icon, style }) => {
  const t = tones[tone ?? statusTone(status)] ?? tones.neutral;
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }, style]}>
      {Icon ? <Icon size={12} color={t.fg} /> : <View style={[styles.dot, { backgroundColor: t.dot }]} />}
      <AppText style={[styles.text, { color: t.fg }]} numberOfLines={1}>{label ?? statusLabel(status)}</AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.full },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 15 },
});

export default Badge;
