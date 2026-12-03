import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { Bell, LogIn, ShoppingBag } from "lucide-react-native";
import { AppText, GradientText, HeaderIconButton, HeroHeader, Logo, PressableScale, Screen } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import { useApi } from "@/hooks/useApi";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import HeroSlider from "@/components/home/HeroSlider";
import SearchCard from "@/components/home/SearchCard";
import SectionHeading from "@/components/home/SectionHeading";
import ServiceGrid from "@/components/home/ServiceGrid";
import SosBanner from "@/components/home/SosBanner";
import MyHealthToday from "@/components/home/MyHealthToday";
import { useAuth } from "@/context/useAuth";
import { trustPoints } from "@/data/homeContent";
import { fonts, gradients, palette, radius } from "@/theme";

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const HomeScreen = () => {
  const { user } = useAuth();
  const router = useRouter();
  const { itemCount } = useCart();
  const { data: notifications, reload } = useApi(user ? "/notifications" : null);
  useRealtimeEvent("notification:new", reload);
  const firstName = user?.fullName?.split(" ")[0];

  return (
    <Screen edges={[]} contentStyle={styles.content}>
      <HeroHeader paddingBottom={24}>
        <View style={styles.topRow}>
          <Logo light size={38} tagline={false} />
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
          <AppText variant="display" color={palette.white} style={styles.title}>Your health,</AppText>
          <GradientText variant="display" colors={gradients.textLight}>connected.</GradientText>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(180).duration(650)}>
          <SearchCard />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(260).duration(650)} style={styles.trustRow}>
          {trustPoints.map(({ label, icon: Icon }) => (
            <View key={label} style={styles.trust}>
              <Icon size={13} color={palette.emerald[300]} />
              <AppText variant="caption" color="rgba(255,255,255,0.8)">{label}</AppText>
            </View>
          ))}
        </Animated.View>
      </HeroHeader>

      <View style={styles.section}>
        <MyHealthToday />
      </View>

      <Animated.View entering={FadeInDown.delay(320).duration(650)} style={styles.section}>
        <HeroSlider />
      </Animated.View>

      <View style={styles.section}>
        <SectionHeading
          eyebrow="Our services"
          title="Everything your health needs,"
          highlight="connected."
        />
        <View style={styles.gap} />
        <ServiceGrid />
      </View>

      <Animated.View entering={FadeInDown.delay(600).duration(600)} style={styles.section}>
        <SosBanner />
      </Animated.View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 130, overflow: "hidden" },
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
  heading: { marginTop: 24 },
  title: { marginTop: 6 },
  trustRow: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 16 },
  trust: { flexDirection: "row", alignItems: "center", gap: 5 },
  section: { marginTop: 24 },
  gap: { height: 14 },
});

export default HomeScreen;
