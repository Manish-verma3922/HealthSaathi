import { useState } from "react";
import { Alert, FlatList, Linking, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, CalendarClock, CheckCircle2, MapPin, Navigation, Phone, ShieldAlert } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, HeaderIconButton, LoadingState, Notice, ScreenHeader, SegmentedTabs } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { gradients, palette, roleThemes } from "@/theme";
import { formatDateTime, rupees } from "@/utils/format";

const TABS = [
  { value: "assigned", label: "Upcoming" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];
const VISIT_STATUS = { assigned: ["Upcoming", "info"], completed: ["Done", "success"], cancelled: ["Cancelled", "neutral"] };
const directions = (booking) => (booking.location?.latitude
  ? `https://www.google.com/maps/dir/?api=1&destination=${booking.location.latitude},${booking.location.longitude}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.address)}`);

// A nurse / physiotherapist / caregiver sees the home visits our team assigned and marks them done.
const HomeCarePartnerScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const theme = roleThemes.home_care_provider;
  const [tab, setTab] = useState("assigned");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const { data: summary, reload: reloadSummary } = useApi("/home-care/partner/me", { pollMs: 60000 });
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/home-care/partner/bookings?status=${tab}`, { pollMs: 60000 });
  const { data: notes } = useApi("/notifications");
  useRealtimeEvent("notification:new", () => {
    reload();
    reloadSummary();
  });
  const profile = summary?.profile;
  const bookings = data?.bookings ?? [];

  const run = async (key, task) => {
    setBusy(key);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await task();
      setMessage({ tone: "success", text: result.message });
      await Promise.all([reload(), reloadSummary()]);
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy("");
    }
  };

  const toggleAvailability = () => run("availability", () => api.patch("/home-care/partner/availability", { isAvailable: !profile.isAvailable }, { token }));
  const complete = (booking) => Alert.alert("Mark this visit done?", "Do this after the visit is over and you have collected the payment.", [
    { text: "Not yet", style: "cancel" },
    { text: "Visit done", onPress: () => run(booking._id, () => api.patch(`/home-care/partner/bookings/${booking._id}/complete`, undefined, { token })) },
  ]);

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Your home visits"
        subtitle={profile?.providerName ?? "Home care partner"}
        gradient={theme.gradient}
        back={false}
        right={<HeaderIconButton icon={Bell} label="Notifications" badge={notes?.unreadCount} onPress={() => router.push("/homecare/notifications")} />}
      />
      <FlatList
        data={loading || error ? [] : bookings}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            {profile && !profile.isApproved ? (
              <Card>
                <View style={styles.row}>
                  <ShieldAlert size={20} color={palette.amber[500]} />
                  <AppText variant="bodyStrong" style={styles.flex}>Your account is waiting for verification</AppText>
                </View>
                <AppText variant="small" color={palette.slate[600]}>Our team checks your certificate, usually in 1–2 working days. Make sure it is uploaded from the Profile tab. We will notify you once you are approved.</AppText>
              </Card>
            ) : null}
            {profile?.isApproved ? (
              <Card>
                <AppText variant="bodyStrong">{profile.isAvailable ? "You are taking new visits" : "You are not taking new visits"}</AppText>
                <AppText variant="small" color={palette.slate[600]}>Switch this off when you are on leave, so our team assigns visits to someone else.</AppText>
                <Button
                  title={profile.isAvailable ? "Pause new visits" : "Start taking visits"}
                  size="sm"
                  variant={profile.isAvailable ? "secondary" : "primary"}
                  gradient={gradients.teal}
                  loading={busy === "availability"}
                  onPress={toggleAvailability}
                />
              </Card>
            ) : null}
            {summary ? (
              <View style={styles.stats}>
                <Card style={styles.stat}><AppText variant="caption" color={palette.slate[500]}>Upcoming</AppText><AppText variant="h2">{String(summary.counts?.upcoming ?? 0)}</AppText></Card>
                <Card style={styles.stat}><AppText variant="caption" color={palette.slate[500]}>Completed</AppText><AppText variant="h2">{String(summary.counts?.completed ?? 0)}</AppText></Card>
              </View>
            ) : null}
            <SegmentedTabs options={TABS} value={tab} onChange={setTab} gradient={theme.gradient} />
            <Notice tone={message.tone}>{message.text}</Notice>
          </View>
        )}
        renderItem={({ item, index }) => (
          <Card index={index}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="caption" color={palette.slate[500]}>{`#${String(item._id).slice(-6).toUpperCase()}`}</AppText>
                <AppText variant="bodyStrong">{`${item.serviceName} × ${item.sessions}`}</AppText>
                <AppText variant="small" color={palette.slate[600]}>{`For ${item.patientName || "the patient"} · ${rupees(item.total)} (collect at the visit)`}</AppText>
              </View>
              <Badge label={(VISIT_STATUS[item.status] ?? [item.status])[0]} tone={(VISIT_STATUS[item.status] ?? [])[1] ?? "neutral"} />
            </View>
            <View style={styles.meta}><CalendarClock size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]}>{formatDateTime(item.scheduledAt)}</AppText></View>
            <View style={styles.meta}><MapPin size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]} style={styles.flex}>{item.address}</AppText></View>
            {item.notes ? <AppText variant="caption" color={palette.amber[900]}>{`Patient's note: ${item.notes}`}</AppText> : null}
            {item.status === "assigned" ? (
              <View style={styles.actions}>
                {item.patientMobile ? <Button title="Call patient" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${item.patientMobile}`)} /> : null}
                <Button title="Directions" icon={Navigation} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(directions(item))} />
                <Button title="Mark visit done" icon={CheckCircle2} size="sm" gradient={gradients.teal} fullWidth={false} loading={busy === item._id} onPress={() => complete(item)} />
              </View>
            ) : null}
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={CalendarClock} title={tab === "assigned" ? "No upcoming visits" : "Nothing here yet"} message={tab === "assigned" ? "Our team will assign visits near you and notify you." : "Visits will appear here."} gradient={theme.gradient} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 120 },
  header: { gap: 12, marginBottom: 12 },
  gap: { height: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stats: { flexDirection: "row", gap: 12 },
  stat: { flex: 1 },
});

export default HomeCarePartnerScreen;
