import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Sparkles } from "lucide-react-native";
import { palette } from "@/theme";

// Saathi, the assistant's face: a glossy orb with a slowly swirling gradient, a dark glass
// face whose two eyes blink and glance around, soft pulse rings and a sparkle badge.
// Used as the floating assistant button, on the home card and in the chat itself.
const SWIRL = [palette.indigo[500], palette.cyan[500], palette.emerald[500], palette.violet[500], palette.indigo[500]];

const SaathiOrb = ({ size = 60, rings = true, sparkle = true, style }) => {
  const reducedMotion = useReducedMotion();
  const spin = useSharedValue(0);
  const breathe = useSharedValue(0);
  const blink = useSharedValue(1);
  const look = useSharedValue(0);
  const ring = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    spin.set(withRepeat(withTiming(1, { duration: 6000, easing: Easing.linear }), -1, false));
    breathe.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true));
    ring.set(withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false));
    blink.set(withRepeat(withSequence(
      withDelay(2600, withTiming(0.1, { duration: 90 })),
      withTiming(1, { duration: 110 }),
      withDelay(180, withTiming(0.1, { duration: 80 })),
      withTiming(1, { duration: 110 }),
    ), -1, false));
    look.set(withRepeat(withSequence(
      withDelay(1500, withTiming(1, { duration: 350 })),
      withDelay(900, withTiming(-1, { duration: 500 })),
      withDelay(900, withTiming(0, { duration: 350 })),
    ), -1, false));
  }, [blink, breathe, look, reducedMotion, ring, spin]);

  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + breathe.value * 0.05 }] }));
  const eyeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: look.value * size * 0.05 }, { scaleY: blink.value }] }));
  const ringA = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - ring.value), transform: [{ scale: 1 + ring.value * 0.55 }] }));
  const ringB = useAnimatedStyle(() => {
    const t = (ring.value + 0.5) % 1;
    return { opacity: 0.35 * (1 - t), transform: [{ scale: 1 + t * 0.55 }] };
  });

  const face = size * 0.64;
  const eyeW = size * 0.085;
  const eyeH = size * 0.17;

  return (
    <View style={[{ width: size, height: size }, styles.center, style]} pointerEvents="none">
      {rings ? (
        <>
          <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, ringA]} />
          <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, ringB]} />
        </>
      ) : null}
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2 }, styles.body, bodyStyle]}>
        {/* The swirl is larger than the orb and spins behind its round mask. */}
        <Animated.View style={[{ position: "absolute", width: size * 1.6, height: size * 1.6, left: -size * 0.3, top: -size * 0.3 }, spinStyle]}>
          <LinearGradient colors={SWIRL} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <LinearGradient colors={["rgba(255,255,255,0.55)", "rgba(255,255,255,0)"]} start={{ x: 0.2, y: 0 }} end={{ x: 0.6, y: 0.6 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.face, { width: face, height: face, borderRadius: face / 2 }]}>
          <Animated.View style={[styles.eyes, { gap: size * 0.11 }, eyeStyle]}>
            <View style={[styles.eye, { width: eyeW, height: eyeH, borderRadius: eyeW / 2 }]} />
            <View style={[styles.eye, { width: eyeW, height: eyeH, borderRadius: eyeW / 2 }]} />
          </Animated.View>
          <View style={[styles.smile, { width: size * 0.16, height: size * 0.08, borderBottomLeftRadius: size * 0.08, borderBottomRightRadius: size * 0.08, borderWidth: Math.max(1.5, size * 0.03), marginTop: size * 0.04 }]} />
        </View>
      </Animated.View>
      {sparkle ? (
        <View style={[styles.sparkle, { width: size * 0.36, height: size * 0.36, borderRadius: size * 0.18, right: -size * 0.04, top: -size * 0.04 }]}>
          <Sparkles size={size * 0.2} color={palette.amber[500]} fill={palette.amber[400]} />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", borderWidth: 2, borderColor: palette.cyan[500], backgroundColor: "rgba(99,102,241,0.12)" },
  body: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: palette.indigo[600],
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  face: {
    backgroundColor: "rgba(2,6,23,0.82)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  eyes: { flexDirection: "row", alignItems: "center" },
  eye: { backgroundColor: palette.cyan[300], shadowColor: palette.cyan[300], shadowOpacity: 0.9, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
  smile: { borderTopWidth: 0, borderColor: palette.emerald[300] },
  sparkle: {
    position: "absolute",
    backgroundColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});

export default SaathiOrb;
