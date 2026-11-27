import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { fonts, gradients, palette, radius } from "@/theme";
import AppText from "./AppText";
import PressableScale from "./PressableScale";

// Segmented control with a sliding gradient pill. options: [{ value, label, count? }]
export const SegmentedTabs = ({ options, value, onChange, gradient = gradients.brand, style }) => {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const itemWidth = options.length ? (width - 8) / options.length : 0;
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withSpring(index * itemWidth, { damping: 20, stiffness: 220 }));
  }, [index, itemWidth, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={[styles.wrap, style]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} accessibilityRole="tablist">
      {itemWidth > 0 ? (
        <Animated.View style={[styles.pill, { width: itemWidth }, pill]}>
          <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.pillFill} />
        </Animated.View>
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            haptic="selection"
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={styles.item}
          >
            <AppText numberOfLines={1} style={[styles.label, { color: selected ? palette.white : palette.slate[600] }]}>
              {option.label}{option.count ? ` · ${option.count}` : ""}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
};

// Horizontally scrolling filter chips. options: [{ value, label }]
export const ChipRow = ({ options, value, onChange, style }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, style]}>
    {options.map((option) => {
      const selected = option.value === value;
      return (
        <PressableScale
          key={option.value}
          haptic="selection"
          onPress={() => onChange(option.value)}
          accessibilityRole="button"
          accessibilityState={{ selected }}
          style={[styles.chip, selected && styles.chipOn]}
        >
          {selected ? <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
          <AppText style={[styles.chipText, { color: selected ? palette.white : palette.slate[700] }]}>{option.label}</AppText>
        </PressableScale>
      );
    })}
  </ScrollView>
);

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", padding: 4, borderRadius: radius.lg, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  pill: { position: "absolute", top: 4, bottom: 4, left: 4 },
  pillFill: { flex: 1, borderRadius: radius.md },
  item: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 10 },
  label: { fontFamily: fonts.bold, fontSize: 13 },
  chips: { gap: 8, paddingHorizontal: 16 },
  chip: { overflow: "hidden", paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  chipOn: { borderColor: "transparent" },
  chipText: { fontFamily: fonts.semibold, fontSize: 13 },
});
