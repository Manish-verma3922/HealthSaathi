import { StyleSheet, View } from "react-native";
import { palette, radius } from "@/theme";
import AppText from "./AppText";
import PressableScale from "./PressableScale";

// A tappable row with an on/off switch, e.g. "Only medicines in stock".
const ToggleRow = ({ label, value, onChange, dot = false }) => (
  <PressableScale onPress={() => onChange(!value)} style={[styles.row, value && styles.rowOn]} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label}>
    {dot ? <View style={styles.dot} /> : null}
    <AppText variant="label" style={styles.flex}>{label}</AppText>
    <View style={[styles.track, value && styles.trackOn]}><View style={[styles.knob, value && styles.knobOn]} /></View>
  </PressableScale>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.slate[200] },
  rowOn: { borderColor: palette.emerald[500], backgroundColor: palette.emerald[50] },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: palette.emerald[500] },
  track: { width: 42, height: 24, borderRadius: 12, padding: 3, backgroundColor: palette.slate[200] },
  trackOn: { backgroundColor: palette.emerald[500] },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: palette.white },
  knobOn: { transform: [{ translateX: 18 }] },
});

export default ToggleRow;
