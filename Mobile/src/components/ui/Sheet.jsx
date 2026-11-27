import { StyleSheet } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { palette, radius, shadows } from "@/theme";

// White rounded panel that slides up over a HeroHeader.
const Sheet = ({ children, style, delay = 80, overlap = 28 }) => (
  <Animated.View
    entering={FadeInDown.delay(delay).duration(600).springify().damping(18)}
    style={[styles.sheet, shadows.lg, { marginTop: -overlap }, style]}
  >
    {children}
  </Animated.View>
);

const styles = StyleSheet.create({
  sheet: {
    marginHorizontal: 16,
    padding: 20,
    borderRadius: radius.xl,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.slate[100],
    gap: 16,
  },
});

export default Sheet;
