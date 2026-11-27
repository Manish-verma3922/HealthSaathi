import { useEffect } from "react";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

// The site's `animate-blob`: a soft coloured circle drifting slowly behind content.
const FloatingBlob = ({ size = 260, colors, opacity = 0.35, duration = 14000, delay = 0, style }) => {
  const progress = useSharedValue(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    const timer = setTimeout(() => {
      progress.set(withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true));
    }, delay);
    return () => clearTimeout(timer);
  }, [delay, duration, progress, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.value * 40 - 20 },
      { translateY: -progress.value * 50 + 25 },
      { scale: 0.92 + progress.value * 0.2 },
    ],
  }));

  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", width: size, height: size, opacity }, animatedStyle, style]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, borderRadius: size / 2 }} />
    </Animated.View>
  );
};

export default FloatingBlob;
