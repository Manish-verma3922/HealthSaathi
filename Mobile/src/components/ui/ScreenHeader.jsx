import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useCanGoBack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { gradients, palette, radius } from "@/theme";
import AppText from "./AppText";
import FloatingBlob from "./FloatingBlob";
import PressableScale from "./PressableScale";

// Compact gradient header for inner screens: back button, title, optional subtitle and right action.
const ScreenHeader = ({ title, subtitle, right, gradient = gradients.brand, back = true, children }) => {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 10 }]}>
      <LinearGradient colors={[palette.slate[950], "#1e1b4b"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[`${gradient[0]}aa`, `${gradient[gradient.length - 1]}55`, "transparent"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <FloatingBlob size={180} colors={[palette.pink[500], palette.indigo[500]]} opacity={0.22} style={{ right: -60, top: -60 }} />
      <View style={styles.row}>
        {back && canGoBack ? (
          <PressableScale onPress={() => router.back()} accessibilityLabel="Go back" style={styles.iconBtn}>
            <ArrowLeft size={20} color={palette.white} />
          </PressableScale>
        ) : null}
        <View style={styles.titles}>
          <AppText variant="h2" color={palette.white} numberOfLines={1}>{title}</AppText>
          {subtitle ? <AppText variant="small" color="rgba(255,255,255,0.72)" numberOfLines={2}>{subtitle}</AppText> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
};

export const HeaderIconButton = ({ icon: Icon, onPress, label, badge }) => (
  <PressableScale onPress={onPress} accessibilityLabel={label} style={styles.iconBtn}>
    <Icon size={20} color={palette.white} />
    {badge ? (
      <View style={styles.badge}>
        <AppText style={styles.badgeText}>{badge > 99 ? "99+" : badge}</AppText>
      </View>
    ) : null}
  </PressableScale>
);

const styles = StyleSheet.create({
  wrap: { overflow: "hidden", paddingHorizontal: 16, paddingBottom: 18 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  titles: { flex: 1 },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: palette.rose[500], alignItems: "center", justifyContent: "center" },
  badgeText: { color: palette.white, fontSize: 10, lineHeight: 12, fontWeight: "700" },
});

export default ScreenHeader;
