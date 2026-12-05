import { useCallback, useEffect, useMemo, useState } from "react";
import { PanResponder, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { X } from "lucide-react-native";
import AppText from "@/components/ui/AppText";
import { fonts, palette, radius } from "@/theme";
import SaathiOrb from "./SaathiOrb";

const ORB = 62;
const EDGE = 14;
// Only the main tab screens show the bubble; inner screens keep their bottom buttons clear.
const VISIBLE_ON = new Set(["/patient", "/patient/medicines", "/patient/doctors", "/patient/lab-tests", "/patient/account", "/patient/services"]);
// The hello bubble shows once per app launch.
let greeted = false;

// The floating AI assistant: a draggable Saathi orb that snaps to the screen edge
// and opens the AI health assistant when tapped.
const FloatingAssistant = () => {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [hello, setHello] = useState(!greeted);
  const [onLeft, setOnLeft] = useState(false);

  const minY = insets.top + 70;
  const maxY = height - insets.bottom - 110 - ORB;
  const x = useSharedValue(width - ORB - EDGE);
  const y = useSharedValue(maxY - 60);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  useEffect(() => {
    if (!hello) return undefined;
    greeted = true;
    const timer = setTimeout(() => setHello(false), 6000);
    return () => clearTimeout(timer);
  }, [hello]);

  const open = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setHello(false);
    router.push("/patient/ai-assistant");
  }, [router]);

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      startX.set(x.value);
      startY.set(y.value);
    },
    onPanResponderMove: (_, g) => {
      x.set(startX.value + g.dx);
      y.set(Math.min(maxY, Math.max(minY, startY.value + g.dy)));
    },
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) {
        x.set(withSpring(startX.value));
        open();
        return;
      }
      // Snap to the nearer side, like chat heads.
      const left = startX.value + g.dx + ORB / 2 < width / 2;
      setOnLeft(left);
      setHello(false);
      x.set(withSpring(left ? EDGE : width - ORB - EDGE, { damping: 16, stiffness: 180 }));
    },
  }), [maxY, minY, open, startX, startY, width, x, y]);

  const orbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));

  if (!VISIBLE_ON.has(pathname)) return null;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.orb, orbStyle]} {...responder.panHandlers} accessible accessibilityRole="button" accessibilityLabel="Open Saathi AI assistant" onAccessibilityTap={open}>
        <SaathiOrb size={ORB} />
        {hello ? (
          <Animated.View entering={FadeIn.duration(400)} exiting={FadeOut.duration(200)} style={[styles.bubble, onLeft ? styles.bubbleRight : styles.bubbleLeft]}>
            <Pressable onPress={open} style={styles.bubbleText} accessibilityLabel="Ask Saathi AI">
              <AppText style={styles.hi}>Hi! I&apos;m Saathi AI</AppText>
              <AppText variant="caption" color={palette.slate[500]}>Tap to ask about any symptom</AppText>
            </Pressable>
            <Pressable onPress={() => setHello(false)} hitSlop={10} accessibilityLabel="Hide tip">
              <X size={14} color={palette.slate[400]} />
            </Pressable>
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  orb: { position: "absolute", left: 0, top: 0, width: ORB, height: ORB },
  bubble: {
    position: "absolute",
    top: 6,
    width: 190,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radius.lg,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.indigo[100],
    shadowColor: palette.indigo[600],
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  bubbleLeft: { right: ORB + 10 },
  bubbleRight: { left: ORB + 10 },
  bubbleText: { flex: 1 },
  hi: { fontFamily: fonts.bold, fontSize: 13, color: palette.slate[900] },
});

export default FloatingAssistant;
