import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useCanGoBack, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { AppText, GradientText, HeroHeader, Logo, Screen, Sheet } from "@/components/ui";
import { gradients, palette, radius } from "@/theme";

// Shared frame for sign-in screens: dark animated hero with the logo, then a white form sheet.
const AuthLayout = ({ eyebrow, title, highlight, subtitle, glow = gradients.brand, children, footer, back = true }) => {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return (
    <Screen edges={[]} keyboard contentStyle={styles.content}>
      <HeroHeader glow={glow} paddingBottom={64}>
        <View style={styles.topRow}>
          {back && canGoBack ? (
            <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={styles.back}>
              <ArrowLeft size={20} color={palette.white} />
            </Pressable>
          ) : null}
          <Logo light size={40} />
        </View>
        <Animated.View entering={FadeInDown.delay(60).duration(650)} style={styles.heading}>
          {eyebrow ? <AppText variant="eyebrow" color={palette.cyan[300]}>{eyebrow}</AppText> : null}
          <AppText variant="display" color={palette.white} style={styles.title}>{title}</AppText>
          {highlight ? <GradientText variant="display" colors={gradients.textLight}>{highlight}</GradientText> : null}
          {subtitle ? <AppText variant="body" color="rgba(255,255,255,0.75)" style={styles.subtitle}>{subtitle}</AppText> : null}
        </Animated.View>
      </HeroHeader>
      <Sheet>{children}</Sheet>
      {footer ? (
        <Animated.View entering={FadeInDown.delay(250).duration(500)} style={styles.footer}>{footer}</Animated.View>
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  back: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  heading: { marginTop: 28 },
  title: { marginTop: 8 },
  subtitle: { marginTop: 10 },
  footer: { marginTop: 20, paddingHorizontal: 24, alignItems: "center", gap: 10 },
});

export default AuthLayout;
