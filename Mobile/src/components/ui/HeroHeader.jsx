import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { gradients, palette } from "@/theme";
import FloatingBlob from "./FloatingBlob";

// The site's dark hero band (slate-950 + coloured glow + drifting blobs + fine grid).
const HeroHeader = ({ glow = gradients.brand, children, style, paddingBottom = 56 }) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 16, paddingBottom }, style]}>
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={[`${glow[0]}99`, `${glow[1]}55`, "transparent"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <GridLines />
      <FloatingBlob size={220} colors={[palette.pink[500], palette.indigo[500]]} opacity={0.28} style={{ left: -70, top: -60 }} />
      <FloatingBlob size={200} colors={[palette.cyan[500], palette.emerald[500]]} opacity={0.22} delay={1200} style={{ right: -70, bottom: -50 }} />
      {children}
    </View>
  );
};

// Faint 44px grid like `.bg-grid-dark`.
const GridLines = () => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {Array.from({ length: 12 }, (_, i) => (
      <View key={`v${i}`} style={[styles.lineV, { left: i * 44 }]} />
    ))}
    {Array.from({ length: 10 }, (_, i) => (
      <View key={`h${i}`} style={[styles.lineH, { top: i * 44 }]} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  wrap: { overflow: "hidden", paddingHorizontal: 20 },
  lineV: { position: "absolute", top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.06)" },
  lineH: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.06)" },
});

export default HeroHeader;
