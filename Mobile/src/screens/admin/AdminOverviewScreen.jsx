import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Ambulance, Bell, Bike, FlaskConical, LayoutDashboard, MapPinned, Package, ShieldAlert, Stethoscope, Store, Users } from "lucide-react-native";
import { AppText, Button, Card, ErrorState, HeaderIconButton, LoadingState, ScreenHeader, SectionTitle } from "@/components/ui";
import { useApi } from "@/hooks/useApi";
import { fonts, gradients, palette, radius, roleThemes, shadows } from "@/theme";
import { statusLabel } from "@/utils/status";

const ROLE_LABELS = {
  patient: "Patients",
  doctor: "Doctors",
  medical_store: "Stores",
  delivery_boy: "Riders",
  lab_partner: "Labs",
  ambulance_provider: "Ambulance",
  home_care_provider: "Home care",
  admin: "Admins",
};

const webAdmin = (title = "Admin panel") => `/admin/web?path=${encodeURIComponent("/admin")}&title=${encodeURIComponent(title)}`;

const AdminOverviewScreen = () => {
  const router = useRouter();
  const theme = roleThemes.admin;
  const { data, error, loading, refreshing, refresh, reload } = useApi("/admin/overview", { pollMs: 60000 });
  const { data: notes } = useApi("/notifications");

  if (loading) return <View style={styles.flex}><ScreenHeader title="Overview" gradient={theme.gradient} back={false} /><LoadingState rows={4} /></View>;
  if (error) return <View style={styles.flex}><ScreenHeader title="Overview" gradient={theme.gradient} back={false} /><ErrorState message={error} onRetry={reload} /></View>;

  const pending = data.pending ?? {};
  const approvals = [
    { key: "doctors", label: "Doctors", icon: Stethoscope, count: pending.doctors, href: "/admin/approvals?tab=doctors" },
    { key: "riders", label: "Delivery partners", icon: Bike, count: pending.riders, href: "/admin/approvals?tab=riders" },
    { key: "ambulanceProviders", label: "Ambulance providers", icon: Ambulance, count: pending.ambulanceProviders, href: "/admin/approvals?tab=providers" },
    { key: "stores", label: "Medical stores", icon: Store, count: pending.stores, href: webAdmin("Approve stores") },
    { key: "labs", label: "Labs", icon: FlaskConical, count: pending.labs, href: webAdmin("Approve labs") },
    { key: "ambulances", label: "Ambulance vehicles", icon: Ambulance, count: pending.ambulances, href: webAdmin("Review ambulances") },
  ];
  const orderStatuses = Object.entries(data.orders ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Overview"
        subtitle="Health Saathi at a glance"
        gradient={theme.gradient}
        back={false}
        right={<HeaderIconButton icon={Bell} label="Notifications" badge={notes?.unreadCount} onPress={() => router.push("/admin/notifications")} />}
      />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}>
        <View style={styles.tiles}>
          <Stat index={0} icon={Package} label="Orders today" value={data.ordersToday} gradient={gradients.teal} />
          <Stat index={1} icon={MapPinned} label="Service areas" value={data.activeServiceAreas} gradient={gradients.blue} />
          <Stat index={2} icon={Ambulance} label="Active ambulance trips" value={data.ambulance?.activeTrips ?? 0} gradient={gradients.red} />
          <Stat index={3} icon={ShieldAlert} label="Open safety alerts" value={data.ambulance?.openSafetyAlerts ?? 0} gradient={[palette.amber[500], palette.orange[500]]} />
        </View>

        {data.ambulance?.openSafetyAlerts ? (
          <Button title="Review safety alerts" icon={ShieldAlert} gradient={gradients.red} onPress={() => router.push(webAdmin("Safety alerts"))} />
        ) : null}

        <SectionTitle>Waiting for approval</SectionTitle>
        <Card>
          {approvals.map(({ key, label, icon: Icon, count, href }) => (
            <View key={key} style={styles.approvalRow}>
              <View style={styles.approvalIcon}><Icon size={18} color={palette.indigo[600]} /></View>
              <AppText variant="bodyStrong" style={styles.flex}>{label}</AppText>
              <View style={[styles.count, count ? styles.countOn : null]}><AppText style={[styles.countText, count ? styles.countTextOn : null]}>{count ?? 0}</AppText></View>
              <Button title="Open" size="sm" variant="secondary" fullWidth={false} onPress={() => router.push(href)} />
            </View>
          ))}
        </Card>

        <SectionTitle>Users</SectionTitle>
        <Card style={styles.grid}>
          {Object.entries(ROLE_LABELS).map(([role, label]) => (
            <View key={role} style={styles.gridCell}>
              <AppText style={styles.gridValue}>{data.users?.[role] ?? 0}</AppText>
              <AppText variant="caption" color={palette.slate[500]}>{label}</AppText>
            </View>
          ))}
        </Card>

        <SectionTitle>Orders by status</SectionTitle>
        <Card>
          {orderStatuses.length ? orderStatuses.map(([status, count]) => (
            <View key={status} style={styles.barRow}>
              <AppText variant="small" style={styles.barLabel}>{statusLabel(status)}</AppText>
              <View style={styles.barTrack}>
                <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.barFill, { width: `${Math.max(4, (count / orderStatuses[0][1]) * 100)}%` }]} />
              </View>
              <AppText variant="bodyStrong" style={styles.barCount}>{count}</AppText>
            </View>
          )) : <AppText variant="small" color={palette.slate[500]}>No orders yet.</AppText>}
        </Card>

        <Button title="Open full admin panel" icon={LayoutDashboard} gradient={theme.gradient} onPress={() => router.push(webAdmin())} />
        <Button title="Users & accounts" icon={Users} variant="secondary" onPress={() => router.push(webAdmin("Users"))} />
      </ScrollView>
    </View>
  );
};

const Stat = ({ icon: Icon, label, value, gradient, index }) => (
  <Animated.View entering={FadeInDown.delay(index * 70).duration(450)} style={styles.tileWrap}>
    <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.tile, shadows.md]}>
      <Icon size={20} color="rgba(255,255,255,0.9)" />
      <AppText style={styles.tileValue}>{value ?? 0}</AppText>
      <AppText variant="caption" color="rgba(255,255,255,0.85)">{label}</AppText>
    </LinearGradient>
  </Animated.View>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 130 },
  tiles: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 },
  tileWrap: { width: "50%", padding: 5 },
  tile: { padding: 14, borderRadius: radius.xl, gap: 4, minHeight: 110 },
  tileValue: { fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 34, color: palette.white },
  approvalRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  approvalIcon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: palette.indigo[50], alignItems: "center", justifyContent: "center" },
  count: { minWidth: 28, height: 24, paddingHorizontal: 8, borderRadius: 12, backgroundColor: palette.slate[100], alignItems: "center", justifyContent: "center" },
  countOn: { backgroundColor: palette.amber[400] },
  countText: { fontFamily: fonts.bold, fontSize: 12, color: palette.slate[600] },
  countTextOn: { color: palette.amber[900] },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 0 },
  gridCell: { width: "33.33%", paddingVertical: 8, alignItems: "center" },
  gridValue: { fontFamily: fonts.extrabold, fontSize: 22, color: palette.slate[900] },
  barRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  barLabel: { width: 110 },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: palette.slate[100], overflow: "hidden" },
  barFill: { height: 10, borderRadius: 5 },
  barCount: { width: 36, textAlign: "right" },
});

export default AdminOverviewScreen;
