import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import AppText from "@/components/ui/AppText";
import PressableScale from "@/components/ui/PressableScale";
import { fonts, gradients, palette, radius, shadows } from "@/theme";

const BAR_PADDING = 6;

// Floating bottom bar: a gradient pill slides under the active tab.
// `tabs` lists which routes appear, in order: [{ name, title, icon }].
// Expo Router (SDK 58) gives custom tab bars `emitter` and `navigateToTab(routeKey)`,
// not React Navigation's `navigation` object.
const AnimatedTabBar = ({ state, emitter, navigateToTab, tabs, gradient = gradients.brand }) => {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const visible = tabs.filter((tab) => state.routes.some((route) => route.name === tab.name));
  const activeName = state.routes[state.index]?.name;
  const activeIndex = Math.max(0, visible.findIndex((tab) => tab.name === activeName));
  const itemWidth = visible.length ? (width - BAR_PADDING * 2) / visible.length : 0;

  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withSpring(activeIndex * itemWidth, { damping: 20, stiffness: 200 }));
  }, [activeIndex, itemWidth, x]);
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <View style={[styles.bar, shadows.lg]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} accessibilityRole="tablist">
        {itemWidth > 0 ? (
          <Animated.View style={[styles.pill, { width: itemWidth }, pillStyle]}>
            <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.pillFill} />
          </Animated.View>
        ) : null}
        {visible.map((tab) => {
          const route = state.routes.find((r) => r.name === tab.name);
          const focused = tab.name === activeName;
          const onPress = () => {
            const event = emitter?.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event?.defaultPrevented) navigateToTab(route.key);
          };
          const Icon = tab.icon;
          return (
            <PressableScale
              key={tab.name}
              haptic="selection"
              scaleTo={0.9}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tab.title}
              style={styles.item}
            >
              <Icon size={21} color={focused ? palette.white : palette.slate[500]} strokeWidth={focused ? 2.5 : 2} />
              <AppText
                numberOfLines={1}
                style={[styles.label, { color: focused ? palette.white : palette.slate[500], fontFamily: focused ? fonts.bold : fonts.medium }]}
              >
                {tab.title}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 14 },
  bar: {
    flexDirection: "row",
    padding: BAR_PADDING,
    borderRadius: radius.xl,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.slate[100],
  },
  pill: { position: "absolute", top: BAR_PADDING, bottom: BAR_PADDING, left: BAR_PADDING },
  pillFill: { flex: 1, borderRadius: radius.lg },
  item: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 8, gap: 3 },
  label: { fontSize: 11 },
});

export default AnimatedTabBar;
