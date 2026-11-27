import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ArrowUpRight } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { serviceHighlights } from "@/data/homeContent";
import { palette, radius, shadows } from "@/theme";

// Two-column version of the website's service cards; they fade up one after another.
const ServiceGrid = () => {
  const router = useRouter();
  return (
    <View style={styles.grid}>
      {serviceHighlights.map((service, index) => {
        const Icon = service.icon;
        return (
          <Animated.View key={service.title} entering={FadeInDown.delay(200 + index * 80).duration(550)} style={styles.cell}>
            <PressableScale onPress={() => router.push(service.href)} style={[styles.card, shadows.sm]} accessibilityLabel={service.title}>
              <View style={[styles.glow, { backgroundColor: service.gradient[0] }]} />
              <LinearGradient colors={service.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.icon, shadows.md]}>
                <Icon size={22} color={palette.white} />
              </LinearGradient>
              <AppText variant="bodyStrong" style={styles.title}>{service.title}</AppText>
              <AppText variant="caption" color={palette.slate[500]} style={styles.description}>{service.description}</AppText>
              <LinearGradient colors={service.gradient} style={styles.arrow}>
                <ArrowUpRight size={14} color={palette.white} strokeWidth={2.6} />
              </LinearGradient>
            </PressableScale>
          </Animated.View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 11 },
  cell: { width: "50%", padding: 5 },
  card: {
    flex: 1,
    minHeight: 170,
    padding: 14,
    borderRadius: radius.xl,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.slate[100],
    overflow: "hidden",
  },
  glow: { position: "absolute", width: 110, height: 110, borderRadius: 55, right: -40, top: -40, opacity: 0.1 },
  icon: { width: 46, height: 46, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  title: { marginTop: 12 },
  description: { marginTop: 4, flex: 1 },
  arrow: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", marginTop: 10, alignSelf: "flex-end" },
});

export default ServiceGrid;
