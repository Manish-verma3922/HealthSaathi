import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { AppText, PressableScale } from "@/components/ui";
import { palette, radius } from "@/theme";

// A compact app-style shortcut: gradient icon chip with a short label under it.
// Four fit in a row, so a whole group of features is visible at a glance.
const ServiceTile = ({ item, label = item.short ?? item.title, onPress }) => {
  const router = useRouter();
  const Icon = item.icon;
  return (
    <PressableScale onPress={onPress ?? (() => router.push(item.href))} style={styles.tile} accessibilityLabel={item.title}>
      <View style={styles.iconWrap}>
        <LinearGradient colors={item.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
          <Icon size={22} color={palette.white} strokeWidth={2.2} />
        </LinearGradient>
      </View>
      <AppText variant="caption" align="center" numberOfLines={2} color={palette.slate[700]} style={styles.label}>{label}</AppText>
    </PressableScale>
  );
};

export const TileGrid = ({ children }) => <View style={styles.grid}>{children}</View>;

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  tile: { width: "25%", alignItems: "center", paddingHorizontal: 4 },
  iconWrap: {
    padding: 4,
    borderRadius: radius.lg + 4,
    backgroundColor: palette.white,
    shadowColor: palette.slate[900],
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  icon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: "center", justifyContent: "center" },
  label: { marginTop: 7, lineHeight: 15 },
});

export default ServiceTile;
