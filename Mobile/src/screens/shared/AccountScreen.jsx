import { Alert, Image, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  Bell, Bot, CalendarDays, ChevronRight, ClipboardList, FileText, Globe, HelpCircle, LogIn, LogOut, Mail, Package,
  Phone, Settings, ShieldCheck, Siren, UserPlus, Users,
} from "lucide-react-native";
import { AppText, Button, HeroHeader, PressableScale, Sheet } from "@/components/ui";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { ROLE_HOME } from "@/navigation/roles";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { palette, radius, roleThemes } from "@/theme";
import { initials } from "@/utils/format";

// Website pages opened in-app for settings that are rarely changed on a phone.
const PARTNER_SETTINGS = {
  doctor: { path: "/doctor", label: "Availability & profile settings" },
  medical_store: { path: "/store/inventory", label: "Store details & add medicines" },
  delivery_boy: { path: "/profile", label: "Profile & vehicle details" },
  lab_partner: { path: "/lab/dashboard", label: "Lab tests, prices & hours" },
  ambulance_provider: { path: "/ambulance-partner", label: "Vehicles & documents" },
  admin: { path: "/admin", label: "Full admin panel" },
};

const patientMenu = [
  { icon: Package, label: "My orders", href: "/patient/orders" },
  { icon: CalendarDays, label: "My appointments", href: "/patient/appointments" },
  { icon: ClipboardList, label: "Lab bookings & reports", href: "/patient/lab-bookings" },
  { icon: Siren, label: "Ambulance trips", href: "/patient/ambulance/history" },
  { icon: Users, label: "My family", href: "/patient/family" },
  { icon: Bot, label: "AI health assistant", href: "/patient/ai-assistant" },
];

// Profile tab for every role; guests get sign-in / sign-up instead.
const AccountScreen = () => {
  const { user, logout } = useAuth();
  const router = useRouter();
  const { data: notifications, reload } = useApi(user ? "/notifications" : null);
  useRealtimeEvent("notification:new", reload);

  if (!user) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <HeroHeader>
          <Animated.View entering={FadeInDown.duration(600)}>
            <AppText variant="eyebrow" color={palette.cyan[300]}>Your account</AppText>
            <AppText variant="h1" color={palette.white} style={styles.heroTitle}>Sign in to Health Saathi</AppText>
            <AppText variant="body" color="rgba(255,255,255,0.75)" style={styles.heroBody}>
              Book doctors, order medicines and keep your family&apos;s records in one place.
            </AppText>
          </Animated.View>
        </HeroHeader>
        <Sheet>
          <Button title="Sign in" icon={LogIn} onPress={() => router.push("/login")} />
          <Button title="Create an account" variant="secondary" icon={UserPlus} onPress={() => router.push("/register")} />
        </Sheet>
        <MenuGroup items={[
          { icon: HelpCircle, label: "Help centre", href: webHref("patient", "/help", "Help centre") },
          { icon: FileText, label: "Terms & privacy", href: webHref("patient", "/terms", "Terms of Service") },
        ]} />
      </ScrollView>
    );
  }

  const theme = roleThemes[user.role] ?? roleThemes.patient;
  const section = (ROLE_HOME[user.role] ?? "/patient").slice(1);
  const unread = notifications?.unreadCount ?? 0;
  const settings = PARTNER_SETTINGS[user.role];

  const confirmLogout = () =>
    Alert.alert("Sign out?", "You will need to sign in again to use your account.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => logout() },
    ]);

  const menu = [
    { icon: Bell, label: "Notifications", href: `/${section}/notifications`, badge: unread },
    ...(user.role === "patient" ? patientMenu : []),
    ...(settings ? [{ icon: Settings, label: settings.label, href: webHref(section, settings.path, settings.label) }] : []),
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <HeroHeader glow={theme.gradient} paddingBottom={64}>
        <Animated.View entering={FadeInDown.duration(600)} style={styles.profileRow}>
          {user.profileImage ? (
            <Image source={{ uri: user.profileImage }} style={styles.avatar} accessibilityIgnoresInvertColors />
          ) : (
            <LinearGradient colors={theme.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
              <AppText variant="h2" color={palette.white}>{initials(user.fullName)}</AppText>
            </LinearGradient>
          )}
          <View style={styles.profileText}>
            <AppText variant="h2" color={palette.white} numberOfLines={1}>{user.fullName}</AppText>
            <View style={styles.rolePill}>
              <ShieldCheck size={13} color={palette.white} />
              <AppText variant="caption" color={palette.white}>{theme.label}</AppText>
            </View>
          </View>
        </Animated.View>
      </HeroHeader>

      <Sheet>
        <InfoRow icon={Mail} label="Email" value={user.email} />
        <InfoRow icon={Phone} label="Mobile" value={user.mobile} />
      </Sheet>

      <MenuGroup items={menu} />
      <MenuGroup items={[
        { icon: HelpCircle, label: "Help centre", href: webHref(section, "/help", "Help centre") },
        { icon: Globe, label: "Terms & privacy", href: webHref(section, "/terms", "Terms of Service") },
      ]} />

      <Animated.View entering={FadeInDown.delay(260).duration(500)} style={styles.logout}>
        <Button title="Sign out" variant="secondary" icon={LogOut} onPress={confirmLogout} />
      </Animated.View>
    </ScrollView>
  );
};

const webHref = (section, path, title) => `/${section}/web?path=${encodeURIComponent(path)}&title=${encodeURIComponent(title)}`;

const MenuGroup = ({ items }) => {
  const router = useRouter();
  return (
    <Animated.View entering={FadeInDown.delay(150).duration(500)} style={styles.menu}>
      {items.map(({ icon: Icon, label, href, badge }, index) => (
        <PressableScale key={label} scaleTo={0.98} onPress={() => router.push(href)} style={[styles.menuRow, index > 0 && styles.menuBorder]} accessibilityLabel={label}>
          <View style={styles.menuIcon}><Icon size={18} color={palette.indigo[600]} /></View>
          <AppText variant="bodyStrong" style={styles.flex}>{label}</AppText>
          {badge ? <View style={styles.badge}><AppText style={styles.badgeText}>{badge}</AppText></View> : null}
          <ChevronRight size={18} color={palette.slate[300]} />
        </PressableScale>
      ))}
    </Animated.View>
  );
};

const InfoRow = ({ icon: Icon, label, value }) => (
  <View style={styles.infoRow}>
    <View style={styles.menuIcon}><Icon size={18} color={palette.indigo[600]} /></View>
    <View style={styles.flex}>
      <AppText variant="caption" color={palette.slate[500]}>{label}</AppText>
      <AppText variant="bodyStrong" numberOfLines={1}>{value || "—"}</AppText>
    </View>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 130 },
  heroTitle: { marginTop: 6 },
  heroBody: { marginTop: 8 },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "rgba(255,255,255,0.35)" },
  profileText: { flex: 1, gap: 6 },
  rolePill: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, backgroundColor: "rgba(255,255,255,0.16)" },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  menu: { marginHorizontal: 16, marginTop: 16, borderRadius: radius.xl, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[100], overflow: "hidden" },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  menuBorder: { borderTopWidth: 1, borderTopColor: palette.slate[100] },
  menuIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: palette.indigo[50], alignItems: "center", justifyContent: "center" },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: palette.rose[500], alignItems: "center", justifyContent: "center" },
  badgeText: { color: palette.white, fontSize: 11, fontWeight: "700" },
  logout: { marginHorizontal: 16, marginTop: 16 },
});

export default AccountScreen;
