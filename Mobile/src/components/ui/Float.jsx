import { useEffect } from "react";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

// The site's `animate-float`: content bobbing gently up and down.
const Float = ({ distance = 10, duration = 3000, children, style }) => {
  const progress = useSharedValue(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    progress.set(withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [duration, progress, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -progress.value * distance }] }));
  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
};

export default Float;
