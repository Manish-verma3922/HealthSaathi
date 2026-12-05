import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { Bell, ChevronRight, LayoutGrid, LogIn, ShoppingBag } from "lucide-react-native";
import { AppText, GradientText, HeaderIconButton, HeroHeader, Logo, PressableScale, Screen } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import { useApi } from "@/hooks/useApi";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import HeroSlider from "@/components/home/HeroSlider";
import SearchCard from "@/components/home/SearchCard";
import SosBanner from "@/components/home/SosBanner";
import MyHealthToday from "@/components/home/MyHealthToday";
import AiAssistantCard from "@/components/home/AiAssistantCard";
import ServiceTile, { TileGrid } from "@/components/home/ServiceTile";
import { useAuth } from "@/context/useAuth";
import { popularServices, serviceGroups, trustPoints } from "@/data/homeContent";
import { fonts, gradients, palette, radius, shadows } from "@/theme";

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const ALL_SERVICES = { key: "all", title: "All services", short: "All services", icon: LayoutGrid, href: "/patient/services", gradient: [palette.slate[700], palette.slate[900]] };
const helpLinks = serviceGroups.find((group) => group.title === "Help & about").items.filter((item) => ["help", "contact", "about", "partners"].includes(item.key));

// Patient home: search, the most used services, Saathi AI, today's health, offers and SOS.
// Everything else is one tap away in "All services".
const HomeScreen = () => {
  const { user } = useAuth();
  const router = useRouter();
  const { itemCount } = useCart();
  const { data: notifications, reload } = useApi(user ? "/notifications" : null);
  useRealtimeEvent("notification:new", reload);
  const firstName = user?.fullName?.split(" ")[0];

  return (
    <Screen edges={[]} contentStyle={styles.content}>
      <HeroHeader paddingBottom={70}>
        <View style={styles.topRow}>
          <Logo light size={36} tagline={false} />
          {!user ? (
            <PressableScale onPress={() => router.push("/login")} style={styles.signIn} accessibilityLabel="Sign in">
              <LogIn size={15} color={palette.white} />
              <AppText style={styles.signInText}>Sign in</AppText>
            </PressableScale>
          ) : (
            <View style={styles.headerActions}>
              <HeaderIconButton icon={ShoppingBag} label="Cart" badge={itemCount} onPress={() => router.push("/patient/cart")} />
              <HeaderIconButton icon={Bell} label="Notifications" badge={notifications?.unreadCount} onPress={() => router.push("/patient/notifications")} />
            </View>
          )}
        </View>

        <Animated.View entering={FadeInDown.delay(80).duration(650)} style={styles.heading}>
          <AppText variant="small" color="rgba(255,255,255,0.75)">
            {greeting()}{firstName ? `, ${firstName}` : ""} 👋
          </AppText>
          <View style={styles.titleRow}>
            <AppText variant="h1" color={palette.white} style={styles.titleGap}>Your health,</AppText>
            <GradientText variant="h1" colors={gradients.textLight}>connected.</GradientText>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(180).duration(650)}>
          <SearchCard />
        </Animated.View>
      </HeroHeader>

      {/* Shortcuts card overlaps the hero, like a wallet app's home. */}
      <Animated.View entering={FadeInDown.delay(240).duration(600)} style={[styles.shortcuts, shadows.lg]}>
        <TileGrid>
          {popularServices.map((item) => <ServiceTile key={item.key} item={item} />)}
          <ServiceTile item={ALL_SERVICES} />
        </TileGrid>
        <View style={styles.trustRow}>
          {trustPoints.map(({ label, icon: Icon }) => (
            <View key={label} style={styles.trust}>
              <Icon size={12} color={palette.emerald[600]} />
              <AppText variant="caption" color={palette.slate[500]}>{label}</AppText>
            </View>
          ))}
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(320).duration(600)} style={styles.section}>
        <AiAssistantCard />
      </Animated.View>

      <View style={styles.section}>
        <MyHealthToday />
      </View>

      <Animated.View entering={FadeInDown.delay(380).duration(650)} style={styles.section}>
        <HeroSlider />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(440).duration(600)} style={styles.section}>
        <SosBanner />
      </Animated.View>

      <View style={styles.section}>
        <PressableScale onPress={() => router.push("/patient/services")} style={[styles.allRow, shadows.sm]} accessibilityLabel="See all services">
          <View style={styles.allIcon}><LayoutGrid size={18} color={palette.indigo[600]} /></View>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">All services</AppText>
            <AppText variant="caption" color={palette.slate[500]}>Every Health Saathi feature in one place</AppText>
          </View>
          <ChevronRight size={18} color={palette.slate[400]} />
        </PressableScale>
        <View style={styles.footerLinks}>
          {helpLinks.map((item) => (
            <PressableScale key={item.key} onPress={() => router.push(item.href)} style={styles.footerLink} accessibilityLabel={item.title}>
              <AppText variant="caption" color={palette.slate[600]}>{item.title}</AppText>
            </PressableScale>
          ))}
        </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 130, overflow: "hidden" },
  flex: { flex: 1 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  signIn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  signInText: { fontFamily: fonts.bold, fontSize: 13, color: palette.white },
  headerActions: { flexDirection: "row", gap: 8 },
  heading: { marginTop: 18, marginBottom: 14 },
  titleRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: 4 },
  titleGap: { marginRight: 7 },
  shortcuts: {
    marginTop: -48,
    marginHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    paddingHorizontal: 6,
    borderRadius: radius.xl,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.slate[100],
  },
  trustRow: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 12, marginTop: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: palette.slate[100] },
  trust: { flexDirection: "row", alignItems: "center", gap: 4 },
  section: { marginTop: 22 },
  allRow: { marginHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[100] },
  allIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: palette.indigo[50], alignItems: "center", justifyContent: "center" },
  footerLinks: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 14, paddingHorizontal: 16 },
  footerLink: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full, backgroundColor: palette.slate[100] },
});

export default HomeScreen;
