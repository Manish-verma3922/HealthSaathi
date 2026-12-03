import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Activity, AlarmClock, AlertTriangle, CalendarDays, Droplet, HeartHandshake, ScrollText, Syringe, Wallet } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { gradients, palette, radius, shadows } from "@/theme";
import SectionHeading from "./SectionHeading";

const FLAG = {
  normal: { label: "Normal", bg: palette.emerald[50], fg: palette.emerald[700] },
  watch: { label: "Slightly high", bg: palette.amber[50], fg: palette.amber[900] },
  high: { label: "High", bg: "#ffedd5", fg: "#9a3412" },
  very_high: { label: "Very high", bg: palette.red[50], fg: palette.red[800] },
  low: { label: "Low", bg: "#e0f2fe", fg: "#0c4a6e" },
};

const shortDate = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
const dayOnly = (value) => (value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");

const Tile = ({ icon: Icon, gradient, label, value, hint, flag, href, index }) => {
  const router = useRouter();
  const badge = flag ? FLAG[flag] : null;
  return (
    <Animated.View entering={FadeInDown.delay(120 + index * 70).duration(500)}>
      <PressableScale onPress={() => router.push(href)} style={[styles.tile, shadows.sm]} accessibilityLabel={label}>
        <View style={styles.tileTop}>
          <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
            <Icon size={18} color={palette.white} />
          </LinearGradient>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: badge.bg }]}>
              <AppText variant="caption" color={badge.fg}>{badge.label}</AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="eyebrow" color={palette.slate[500]} style={styles.label}>{label}</AppText>
        <AppText variant="bodyStrong" numberOfLines={1}>{value}</AppText>
        {hint ? <AppText variant="caption" color={palette.slate[500]} numberOfLines={2}>{hint}</AppText> : null}
      </PressableScale>
    </Animated.View>
  );
};

// Logged-in patients see today's doses, latest BP/sugar, next appointment and more on the home tab.
const MyHealthToday = () => {
  const { user } = useAuth();
  const router = useRouter();
  const isPatient = user?.role === "patient";
  const { data } = useApi(isPatient ? "/my-health" : null);
  if (!isPatient || !data) return null;

  const { doses, vitals, appointment, nextVaccine, wallet, rxRequests, homeCare, lowStock, hasChildren } = data;
  const tiles = [
    {
      icon: AlarmClock, gradient: gradients.violet, label: "Today's doses", href: "/patient/reminders",
      value: doses.total ? `${doses.taken} of ${doses.total} taken` : "No reminders",
      hint: doses.next ? `Next: ${doses.next.medicineName} at ${doses.next.time}` : doses.total ? "All done for today 🎉" : "Add a reminder",
    },
    {
      icon: Activity, gradient: gradients.rose, label: "Blood pressure", href: "/patient/vitals", flag: vitals.bp?.flag,
      value: vitals.bp ? `${vitals.bp.systolic}/${vitals.bp.diastolic}` : "Not recorded",
      hint: vitals.bp ? shortDate(vitals.bp.takenAt) : "Note your first reading",
    },
    {
      icon: Droplet, gradient: gradients.amber, label: "Blood sugar", href: "/patient/vitals", flag: vitals.sugar?.flag,
      value: vitals.sugar ? `${vitals.sugar.value} mg/dL` : "Not recorded",
      hint: vitals.sugar ? shortDate(vitals.sugar.takenAt) : "Track fasting & after meal",
    },
    {
      icon: CalendarDays, gradient: gradients.blue, label: "Next appointment", href: "/patient/appointments",
      value: appointment ? `Dr. ${appointment.doctor?.name ?? ""}`.trim() : "None booked",
      hint: appointment ? shortDate(appointment.scheduledAt) : "Find a doctor",
    },
    hasChildren && {
      icon: Syringe, gradient: gradients.teal, label: "Next vaccine", href: "/patient/vaccinations",
      value: nextVaccine ? nextVaccine.name : "All up to date",
      hint: nextVaccine ? `${nextVaccine.personName} · due ${dayOnly(nextVaccine.dueDate)}${nextVaccine.overdue ? ` · ${nextVaccine.overdue} overdue` : ""}` : "",
    },
    rxRequests.open > 0 && {
      icon: ScrollText, gradient: gradients.emerald, label: "Prescription orders", href: "/patient/rx-requests",
      value: rxRequests.quoted ? `${rxRequests.quoted} quote${rxRequests.quoted > 1 ? "s" : ""} ready` : `${rxRequests.open} waiting`,
      hint: rxRequests.quoted ? "Review and accept" : "Pharmacist is preparing",
    },
    homeCare && {
      icon: HeartHandshake, gradient: gradients.rose, label: "Home care", href: "/patient/home-care",
      value: homeCare.serviceName, hint: `${shortDate(homeCare.scheduledAt)} · ${homeCare.status}`,
    },
    {
      icon: Wallet, gradient: gradients.indigo, label: "Wallet", href: "/patient/wallet",
      value: `₹${wallet.balance ?? 0}`, hint: "Refer friends, earn credit",
    },
  ].filter(Boolean);

  return (
    <View>
      <SectionHeading eyebrow="My health today" title="Here's" highlight="your day." />
      {lowStock?.length ? (
        <PressableScale onPress={() => router.push("/patient/reminders")} style={styles.alert} accessibilityLabel="Medicines running low">
          <AlertTriangle size={16} color={palette.amber[900]} />
          <AppText variant="small" color={palette.amber[900]} style={styles.alertText}>
            Running low: {lowStock.map((item) => `${item.medicineName} (${item.pillsLeft} left)`).join(", ")}
          </AppText>
        </PressableScale>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {tiles.map((tile, index) => <Tile key={tile.label} {...tile} index={index} />)}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  tile: {
    width: 168,
    minHeight: 150,
    padding: 14,
    gap: 3,
    borderRadius: radius.xl,
    backgroundColor: palette.white,
    borderWidth: 1,
    borderColor: palette.slate[100],
  },
  tileTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  icon: { width: 38, height: 38, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full },
  label: { marginTop: 2 },
  alert: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: palette.amber[50],
    borderWidth: 1,
    borderColor: palette.amber[200],
  },
  alertText: { flex: 1 },
});

export default MyHealthToday;
