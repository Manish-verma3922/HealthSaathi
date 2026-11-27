import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { palette, radius, shadows } from "@/theme";
import PressableScale from "./PressableScale";

// White rounded card (the site's rounded-3xl cards). Pressable when `onPress` is given;
// `index` staggers its fade-up when it appears in a list.
const Card = ({ children, onPress, style, index, accessibilityLabel }) => {
  const body = onPress ? (
    <PressableScale onPress={onPress} scaleTo={0.98} accessibilityLabel={accessibilityLabel} style={[styles.card, shadows.sm, style]}>
      {children}
    </PressableScale>
  ) : (
    <View style={[styles.card, shadows.sm, style]}>{children}</View>
  );
  if (index === undefined) return body;
  return <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 55).duration(450)}>{body}</Animated.View>;
};

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 10,
    borderRadius: radius.xl,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.slate[100],
  },
});

export default Card;
