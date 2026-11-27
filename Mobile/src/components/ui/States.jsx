import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { CloudOff, Inbox } from "lucide-react-native";
import { gradients, palette, radius } from "@/theme";
import AppText from "./AppText";
import Button from "./Button";
import Float from "./Float";

// Shimmering placeholder cards while a list loads.
export const LoadingState = ({ rows = 4, height = 96 }) => {
  const shimmer = useSharedValue(0.45);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (!reducedMotion) shimmer.set(withRepeat(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [shimmer, reducedMotion]);
  const style = useAnimatedStyle(() => ({ opacity: shimmer.value }));
  return (
    <View style={styles.loading} accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, index) => (
        <Animated.View key={index} style={[styles.skeleton, { height }, style]}>
          <View style={styles.skelCircle} />
          <View style={styles.skelLines}>
            <View style={[styles.skelLine, { width: "70%" }]} />
            <View style={[styles.skelLine, { width: "45%" }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
};

export const EmptyState = ({ icon: Icon = Inbox, title, message, action, onAction, gradient = gradients.brand }) => (
  <Animated.View entering={FadeIn.duration(400)} style={styles.empty}>
    <Float distance={8}>
      <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.emptyIcon}>
        <Icon size={30} color={palette.white} />
      </LinearGradient>
    </Float>
    <AppText variant="h3" align="center">{title}</AppText>
    {message ? <AppText variant="small" color={palette.slate[500]} align="center">{message}</AppText> : null}
    {action ? <Button title={action} onPress={onAction} fullWidth={false} style={styles.emptyBtn} /> : null}
  </Animated.View>
);

export const ErrorState = ({ message, onRetry }) => (
  <EmptyState
    icon={CloudOff}
    title="Something went wrong"
    message={message}
    action={onRetry ? "Try again" : undefined}
    onAction={onRetry}
    gradient={[palette.rose[500], palette.orange[500]]}
  />
);

const styles = StyleSheet.create({
  loading: { gap: 12, padding: 16 },
  skeleton: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: radius.xl, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[100] },
  skelCircle: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: palette.slate[200] },
  skelLines: { flex: 1, gap: 10 },
  skelLine: { height: 12, borderRadius: 6, backgroundColor: palette.slate[200] },
  empty: { alignItems: "center", gap: 10, paddingHorizontal: 32, paddingVertical: 48 },
  emptyIcon: { width: 72, height: 72, borderRadius: 24, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  emptyBtn: { marginTop: 8 },
});
