import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { gradients, palette, radius, shadows } from "@/theme";
import AppText from "./AppText";

// The site's "H" mark with the Health Saathi wordmark.
const Logo = ({ size = 44, light = false, showText = true, tagline = true }) => (
  <View style={styles.row} accessibilityRole="header" accessibilityLabel="Health Saathi">
    <LinearGradient
      colors={gradients.brand}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.mark, shadows.md, { width: size, height: size, borderRadius: size * 0.3 }]}
    >
      <AppText variant="h2" color={palette.white} style={{ fontSize: size * 0.48, lineHeight: size * 0.6 }}>H</AppText>
    </LinearGradient>
    {showText ? (
      <View>
        <AppText variant="h3" color={light ? palette.white : palette.slate[800]}>Health Saathi</AppText>
        {tagline ? (
          <AppText variant="caption" color={light ? "rgba(255,255,255,0.7)" : palette.slate[500]}>
            Your Healthcare Companion
          </AppText>
        ) : null}
      </View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  mark: { alignItems: "center", justifyContent: "center", borderRadius: radius.md },
});

export default Logo;
