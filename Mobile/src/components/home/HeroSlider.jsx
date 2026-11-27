import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { ArrowRight } from "lucide-react-native";
import { AppText, Float, PressableScale } from "@/components/ui";
import { heroSlides } from "@/data/homeContent";
import { fonts, palette, radius, shadows } from "@/theme";

const SLIDE_MS = 5000;
const GUTTER = 16;

// Swipeable version of the website's auto-playing hero; pauses while the user drags.
const HeroSlider = () => {
  const { width: windowWidth } = useWindowDimensions();
  // Measure the real space we get (the window can be wider, e.g. a web scrollbar), so slides never overflow.
  const [measured, setMeasured] = useState(0);
  const width = measured || windowWidth;
  const router = useRouter();
  const scrollRef = useRef(null);
  const [active, setActive] = useState(0);
  const [dragging, setDragging] = useState(false);
  const cardWidth = width - GUTTER * 2;

  useEffect(() => {
    if (dragging) return undefined;
    const timer = setTimeout(() => {
      const next = (active + 1) % heroSlides.length;
      scrollRef.current?.scrollTo({ x: next * width, animated: true });
      setActive(next);
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [active, dragging, width]);

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => {
        const next = Math.floor(event.nativeEvent.layout.width);
        if (next && next !== measured) setMeasured(next);
      }}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => setDragging(true)}
        onMomentumScrollEnd={(event) => {
          setActive(Math.round(event.nativeEvent.contentOffset.x / width));
          setDragging(false);
        }}
        accessibilityLabel="Health Saathi services"
      >
        {heroSlides.map((slide) => {
          const Icon = slide.icon;
          return (
            <View key={slide.eyebrow} style={{ width, paddingHorizontal: GUTTER }}>
              <LinearGradient
                colors={slide.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.card, shadows.lg, { width: cardWidth }]}
              >
                <View style={styles.circleLg} />
                <View style={styles.circleSm} />
                <View style={styles.cardTop}>
                  <View style={styles.eyebrow}>
                    <AppText variant="eyebrow" color={palette.white}>{slide.eyebrow}</AppText>
                  </View>
                  <Float distance={8}>
                    <View style={styles.iconWrap}>
                      <Icon size={30} color={palette.white} strokeWidth={2.2} />
                    </View>
                  </Float>
                </View>
                <AppText variant="h1" color={palette.white} style={styles.title}>{slide.title}</AppText>
                <AppText variant="h2" color="rgba(255,255,255,0.85)">{slide.highlight}</AppText>
                <AppText variant="small" color="rgba(255,255,255,0.8)" style={styles.description} numberOfLines={3}>
                  {slide.description}
                </AppText>
                <PressableScale onPress={() => router.push(slide.cta.href)} style={styles.cta} accessibilityLabel={slide.cta.label}>
                  <AppText style={[styles.ctaText, { color: slide.gradient[0] }]}>{slide.cta.label}</AppText>
                  <ArrowRight size={16} color={slide.gradient[0]} strokeWidth={2.6} />
                </PressableScale>
              </LinearGradient>
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.dots}>
        {heroSlides.map((slide, index) => (
          <Dot key={slide.eyebrow} active={index === active} running={index === active && !dragging} />
        ))}
      </View>
    </View>
  );
};

// The active dot stretches and fills over SLIDE_MS, like the website's progress bar.
const Dot = ({ active, running }) => {
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(0);
    if (running) fill.set(withTiming(1, { duration: SLIDE_MS, easing: Easing.linear }));
  }, [running, fill]);

  const dotStyle = useAnimatedStyle(() => ({ width: withTiming(active ? 28 : 8, { duration: 300 }) }));
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: active ? fill.value : 0 }] }));

  return (
    <Animated.View style={[styles.dot, dotStyle]}>
      <Animated.View style={[styles.dotFill, fillStyle]} />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: { width: "100%", overflow: "hidden" },
  card: { minHeight: 250, padding: 20, borderRadius: radius.xl, overflow: "hidden" },
  circleLg: { position: "absolute", width: 220, height: 220, borderRadius: 110, right: -70, top: -70, backgroundColor: "rgba(255,255,255,0.10)" },
  circleSm: { position: "absolute", width: 120, height: 120, borderRadius: 60, right: 40, bottom: -50, backgroundColor: "rgba(255,255,255,0.08)" },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 },
  eyebrow: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full, backgroundColor: "rgba(255,255,255,0.18)" },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  title: { fontSize: 24, lineHeight: 30 },
  description: { marginTop: 8 },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.full,
    backgroundColor: palette.white,
  },
  ctaText: { fontFamily: fonts.bold, fontSize: 14 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 14 },
  dot: { height: 8, borderRadius: 4, backgroundColor: palette.slate[300], overflow: "hidden" },
  dotFill: { flex: 1, backgroundColor: palette.indigo[600], transformOrigin: "left" },
});

export default HeroSlider;
