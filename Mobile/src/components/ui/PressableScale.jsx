import * as Haptics from "expo-haptics";
import { Pressable } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { motion } from "@/theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Mobile version of the site's hover lift: a springy press-in with a light haptic tap.
const PressableScale = ({
  onPress,
  disabled,
  scaleTo = motion.pressScale,
  haptic = "light",
  style,
  children,
  ...props
}) => {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = (event) => {
    if (haptic === "light") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (haptic === "selection") Haptics.selectionAsync().catch(() => {});
    onPress?.(event);
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      disabled={disabled}
      onPress={handlePress}
      onPressIn={() => scale.set(withSpring(scaleTo, motion.spring))}
      onPressOut={() => scale.set(withSpring(1, motion.spring))}
      style={[animatedStyle, style]}
    >
      {children}
    </AnimatedPressable>
  );
};

export default PressableScale;
