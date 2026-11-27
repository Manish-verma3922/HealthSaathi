import { StyleSheet } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react-native";
import { palette, radius } from "@/theme";
import AppText from "./AppText";

const tones = {
  error: { bg: palette.red[50], border: palette.red[200], text: palette.red[800], Icon: AlertCircle },
  success: { bg: palette.emerald[50], border: "#a7f3d0", text: palette.emerald[700], Icon: CheckCircle2 },
  warning: { bg: palette.amber[50], border: palette.amber[200], text: palette.amber[900], Icon: TriangleAlert },
  info: { bg: palette.indigo[50], border: palette.indigo[100], text: palette.indigo[700], Icon: Info },
};

// Inline message box (errors, confirmations), animated in and out.
const Notice = ({ tone = "info", children, style }) => {
  if (!children) return null;
  const t = tones[tone];
  return (
    <Animated.View
      entering={FadeInDown.duration(300)}
      exiting={FadeOut.duration(150)}
      accessibilityRole={tone === "error" ? "alert" : "text"}
      accessibilityLiveRegion="polite"
      style={[styles.box, { backgroundColor: t.bg, borderColor: t.border }, style]}
    >
      <t.Icon size={18} color={t.text} style={styles.icon} />
      <AppText variant="small" color={t.text} style={styles.text}>{children}</AppText>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  box: { flexDirection: "row", gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1 },
  icon: { marginTop: 1 },
  text: { flex: 1 },
});

export default Notice;
