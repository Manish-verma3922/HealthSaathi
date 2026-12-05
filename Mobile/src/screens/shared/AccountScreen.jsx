import { Alert, Image, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  Activity, AlarmClock, Building2, Droplet, FileHeart, HeartHandshake, HeartPulse, ScrollText, Syringe, Wallet,
  Bell, Bot, CalendarDays, ChevronRight, ClipboardList, LayoutGrid, LogIn, Pencil, LogOut, Mail, Package,
  Phone, Settings, ShieldCheck, Siren, UserPlus, Users,
} from "lucide-react-native";
import { AppText, Button, HeroHeader, PressableScale, Sheet } from "@/components/ui";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { ROLE_HOME } from "@/navigation/roles";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { gradients, palette, radius, roleThemes, shadows } from "@/theme";
import { initials } from "@/utils/format";
import { AccountTools, LanguageRow } from "@/components/account/AccountTools";
import { serviceGroups } from "@/data/homeContent";

// Website pages opened in-app for settings that are rarely changed on a phone.
const PARTNER_SETTINGS = {
  doctor: { path: "/doctor", label: "Availability & profile settings" },
  medical_store: { path: "/store/inventory", label: "Store details & add medicines" },
  delivery_boy: { path: "/profile", label: "Profile & vehicle details" },
  lab_partner: { path: "/lab/dashboard", label: "Lab tests, prices & hours" },
  ambulance_provider: { path: "/ambulance-partner", label: "Vehicles & documents" },
  home_care_provider: { path: "/profile", label: "Profile & certificate" },
  admin: { path: "/admin", label: "Full admin panel" },
};

// The patient's account, grouped like the website's account menu.
const patientGroups = [
  {
    title: "Orders & bookings",
    tint: "blue",
    items: [
      { icon: Package, label: "My orders", href: "/patient/orders" },
      { icon: CalendarDays, label: "My appointments", href: "/patient/appointments" },
      { icon: ScrollText, label: "Order with prescription", href: "/patient/rx-requests" },
      { icon: ClipboardList, label: "Lab bookings & reports", href: "/patient/lab-bookings" },
      { icon: HeartHandshake, label: "Home nursing & physio", href: "/patient/home-care" },
      { icon: Siren, label: "Ambulance trips", href: "/patient/ambulance/history" },
    ],
  },
  {
    title: "My health",
    tint: "emerald",
    items: [
      { icon: FileHeart, label: "Health records & ABHA", href: "/patient/health-records" },
      { icon: AlarmClock, label: "Medicine reminders", href: "/patient/reminders" },
      { icon: Activity, label: "BP & sugar tracker", href: "/patient/vitals" },
      { icon: Syringe, label: "Vaccinations", href: "/patient/vaccinations" },
      { icon: Users, label: "My family", href: "/patient/family" },
      { icon: Bot, label: "Saathi AI assistant", href: "/patient/ai-assistant" },
    ],
  },
  {
    title: "Community care",
    tint: "rose",
    items: [
      { icon: Droplet, label: "Blood donors", href: "/patient/blood" },
      { icon: HeartPulse, label: "Diabetes & BP care plans", href: "/patient/care-plans" },
      { icon: Building2, label: "Ayushman hospitals", href: "/patient/ayushman-hospitals" },
    ],
  },
];

// Four shortcuts under the profile header.
const quickActions = [
  { icon: Package, label: "Orders", href: "/patient/orders", gradient: gradients.teal },
  { icon: CalendarDays, label: "Visits", href: "/patient/appointments", gradient: gradients.blue },
  { icon: AlarmClock, label: "Reminders", href: "/patient/reminders", gradient: gradients.violet },
  { icon: Wallet, label: "Wallet", href: "/patient/wallet", gradient: gradients.indigo },
];

const TINTS = {
  indigo: { bg: palette.indigo[50], fg: palette.indigo[600] },
  blue: { bg: palette.blue[50], fg: palette.blue[600] },
  emerald: { bg: palette.emerald[50], fg: palette.emerald[600] },
  slate: { bg: palette.slate[100], fg: palette.slate[600] },
  rose: { bg: palette.rose[50], fg: palette.rose[600] },
};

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
        <LanguageRow />
        <MenuGroup title="Help & about" tint="slate" items={supportItems("patient")} />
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

  const isPatient = user.role === "patient";
  const accountItems = [
    ...(isPatient ? [{ icon: LayoutGrid, label: "All services", href: "/patient/services" }] : []),
    { icon: Bell, label: "Notifications", href: `/${section}/notifications`, badge: unread },
    ...(isPatient ? [{ icon: Wallet, label: "Wallet & refer", href: "/patient/wallet" }] : []),
    ...(settings ? [{ icon: Settings, label: settings.label, href: webHref(section, settings.path, settings.label) }] : []),
    // Partners can register as blood donors too (the website page, opened in-app).
    ...(!isPatient && user.role !== "admin" ? [{ icon: Droplet, label: "Blood donors", href: webHref(section, "/blood", "Blood donors") }] : []),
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
          {isPatient ? (
            <PressableScale onPress={() => router.push("/patient/profile")} style={styles.editBtn} accessibilityLabel="Edit profile">
              <Pencil size={16} color={palette.white} />
            </PressableScale>
          ) : null}
        </Animated.View>
      </HeroHeader>

      <Sheet>
        <InfoRow icon={Mail} label="Email" value={user.email} />
        <InfoRow icon={Phone} label="Mobile" value={user.mobile} />
      </Sheet>

      {isPatient ? <QuickActions /> : null}
      {isPatient ? patientGroups.map((group) => <MenuGroup key={group.title} {...group} />) : null}
      <MenuGroup title={isPatient ? "Account" : "Work & account"} tint="indigo" items={accountItems} />
      <LanguageRow />
      <AccountTools />
      <MenuGroup title="Help & about" tint="slate" items={supportItems(section)} />

      <Animated.View entering={FadeInDown.delay(260).duration(500)} style={styles.logout}>
        <Button title="Sign out" variant="secondary" icon={LogOut} onPress={confirmLogout} />
      </Animated.View>
    </ScrollView>
  );
};

const webHref = (section, path, title) => `/${section}/web?path=${encodeURIComponent(path)}&title=${encodeURIComponent(title)}`;

// Help centre, contact, about, partner sign-up and every policy page from the website.
const supportItems = (section) => serviceGroups.find((group) => group.title === "Help & about").items.map((item) => {
  const path = decodeURIComponent(item.href.match(/path=([^&]+)/)[1]);
  return { icon: item.icon, label: item.title, href: webHref(section, path, item.title) };
});

const QuickActions = () => {
  const router = useRouter();
  return (
    <Animated.View entering={FadeInDown.delay(100).duration(500)} style={[styles.quick, shadows.sm]}>
      {quickActions.map(({ icon: Icon, label, href, gradient }) => (
        <PressableScale key={label} onPress={() => router.push(href)} style={styles.quickItem} accessibilityLabel={label}>
          <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.quickIcon}>
            <Icon size={20} color={palette.white} />
          </LinearGradient>
          <AppText variant="caption" color={palette.slate[700]}>{label}</AppText>
        </PressableScale>
      ))}
    </Animated.View>
  );
};

const MenuGroup = ({ title, tint = "indigo", items }) => {
  const router = useRouter();
  const colors = TINTS[tint] ?? TINTS.indigo;
  return (
    <Animated.View entering={FadeInDown.delay(150).duration(500)}>
      {title ? <AppText variant="eyebrow" color={palette.slate[500]} style={styles.groupTitle}>{title}</AppText> : null}
      <View style={[styles.menu, !title && styles.menuSpaced]}>
        {items.map(({ icon: Icon, label, href, badge }, index) => (
          <PressableScale key={label} scaleTo={0.98} onPress={() => router.push(href)} style={[styles.menuRow, index > 0 && styles.menuBorder]} accessibilityLabel={label}>
            <View style={[styles.menuIcon, { backgroundColor: colors.bg }]}><Icon size={18} color={colors.fg} /></View>
            <AppText variant="bodyStrong" style={styles.flex}>{label}</AppText>
            {badge ? <View style={styles.badge}><AppText style={styles.badgeText}>{badge}</AppText></View> : null}
            <ChevronRight size={18} color={palette.slate[300]} />
          </PressableScale>
        ))}
      </View>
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
  editBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  quick: { flexDirection: "row", justifyContent: "space-between", marginHorizontal: 16, marginTop: 16, paddingVertical: 14, paddingHorizontal: 8, borderRadius: radius.xl, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[100] },
  quickItem: { flex: 1, alignItems: "center", gap: 6 },
  quickIcon: { width: 46, height: 46, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  groupTitle: { marginHorizontal: 20, marginTop: 22, marginBottom: 8 },
  menuSpaced: { marginTop: 16 },
  menu: { marginHorizontal: 16, borderRadius: radius.xl, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[100], overflow: "hidden" },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  menuBorder: { borderTopWidth: 1, borderTopColor: palette.slate[100] },
  menuIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: palette.indigo[50], alignItems: "center", justifyContent: "center" },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: palette.rose[500], alignItems: "center", justifyContent: "center" },
  badgeText: { color: palette.white, fontSize: 11, fontWeight: "700" },
  logout: { marginHorizontal: 16, marginTop: 16 },
});

export default AccountScreen;
