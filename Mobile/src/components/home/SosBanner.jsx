import { useEffect } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { Phone, Siren } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { fonts, palette, radius, shadows } from "@/theme";

// Emergency strip with the site's `animate-ping-slow` pulse around the siren.
const SosBanner = () => {
  const ping = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (!reducedMotion) ping.set(withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false));
  }, [ping, reducedMotion]);
  const pingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + ping.value * 0.9 }],
    opacity: 0.7 * (1 - ping.value),
  }));

  return (
    <LinearGradient colors={[palette.red[600], palette.rose[600]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, shadows.md]}>
      <View style={styles.sirenWrap}>
        <Animated.View style={[styles.ping, pingStyle]} />
        <View style={styles.siren}><Siren size={22} color={palette.red[600]} /></View>
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" color={palette.white}>Medical emergency?</AppText>
        <AppText variant="caption" color="rgba(255,255,255,0.85)">Call the national ambulance line right away.</AppText>
      </View>
      <PressableScale
        haptic="light"
        onPress={() => Linking.openURL("tel:108")}
        style={styles.call}
        accessibilityLabel="Call 108 ambulance"
      >
        <Phone size={15} color={palette.red[600]} strokeWidth={2.6} />
        <AppText style={styles.callText}>108</AppText>
      </PressableScale>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, padding: 14, borderRadius: radius.xl },
  sirenWrap: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  ping: { position: "absolute", width: 44, height: 44, borderRadius: 22, backgroundColor: palette.white },
  siren: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.white, alignItems: "center", justifyContent: "center" },
  text: { flex: 1 },
  call: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.full, backgroundColor: palette.white },
  callText: { fontFamily: fonts.extrabold, fontSize: 15, color: palette.red[600] },
});

export default SosBanner;
