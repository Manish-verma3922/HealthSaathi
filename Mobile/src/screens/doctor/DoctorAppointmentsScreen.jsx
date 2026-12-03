import { DoctorQueueCard } from "@/components/clinic/ClinicQueue";
import { useState } from "react";
import { Alert, FlatList, Linking, RefreshControl, StyleSheet, Switch, View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, Building2, CalendarDays, Check, CheckCircle2, HeartPulse, MessageCircle, Phone, Stethoscope, Video, X, Zap } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, HeaderIconButton, LoadingState, Notice, ScreenHeader, SegmentedTabs } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { gradients, palette, radius, roleThemes } from "@/theme";
import { formatDateTime, rupees } from "@/utils/format";
import CompleteSheet from "./CompleteSheet";

const TABS = {
  requests: ["requested"],
  upcoming: ["confirmed"],
  past: ["completed", "rejected", "cancelled"],
};
const REJECT_REASONS = ["I'm not available at this time.", "Please book a clinic visit instead.", "Please choose another doctor for this problem."];

const DoctorAppointmentsScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const [tab, setTab] = useState("requests");
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const [completing, setCompleting] = useState(null);
  // Polling also tells the server the doctor is still online for "Consult now".
  const { data, error, loading, refreshing, refresh, reload } = useApi("/doctor/appointments", { pollMs: 30000 });
  const { data: availability, reload: reloadAvailability } = useApi("/doctor/availability");
  const { data: notes } = useApi("/notifications");
  useRealtimeEvent("notification:new", reload);

  const all = data?.appointments ?? [];
  const counts = Object.fromEntries(Object.entries(TABS).map(([key, statuses]) => [key, all.filter((item) => statuses.includes(item.status)).length]));
  const shown = all.filter((item) => TABS[tab].includes(item.status));
  if (tab === "past") shown.reverse();

  const run = async (key, task) => {
    setBusy(key);
    setActionError("");
    try {
      await task();
      await reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy("");
    }
  };

  const act = (item, action, body) => run(`${action}-${item._id}`, () => api.patch(`/doctor/appointments/${item._id}/${action}`, body, { token }));

  const reject = (item) =>
    Alert.alert("Decline this request?", "Choose a reason the patient will see.", [
      ...REJECT_REASONS.map((reason) => ({ text: reason, onPress: () => act(item, "reject", { reason }) })),
      { text: "Back", style: "cancel" },
    ]);

  const toggleOnline = (value) => run("online", async () => {
    await api.patch("/doctor/instant", { isAvailable: value }, { token });
    await reloadAvailability();
  });

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Appointments"
        subtitle="Requests, upcoming visits and consultations"
        gradient={roleThemes.doctor.gradient}
        back={false}
        right={<HeaderIconButton icon={Bell} label="Notifications" badge={notes?.unreadCount} onPress={() => router.push("/doctor/notifications")} />}
      />
      <FlatList
        data={loading || error ? [] : shown}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            {availability && !availability.isListed ? (
              <Notice tone="warning">Your profile is being verified by our team. Patients can book you once it&apos;s approved.</Notice>
            ) : null}
            <DoctorQueueCard />
            <Card style={styles.onlineCard}>
              <Zap size={20} color={availability?.instantAvailable ? palette.emerald[600] : palette.slate[400]} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">Consult now</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{availability?.instantAvailable ? "You're online — patients can consult you instantly." : "Go online to take instant consultations."}</AppText>
              </View>
              <Switch
                value={Boolean(availability?.instantAvailable)}
                onValueChange={toggleOnline}
                disabled={busy === "online" || !availability?.isListed}
                trackColor={{ true: palette.emerald[500], false: palette.slate[300] }}
                accessibilityLabel="Consult now availability"
              />
            </Card>
            <SegmentedTabs
              options={[
                { value: "requests", label: "Requests", count: counts.requests },
                { value: "upcoming", label: "Upcoming", count: counts.upcoming },
                { value: "past", label: "Past" },
              ]}
              value={tab}
              onChange={setTab}
              gradient={roleThemes.doctor.gradient}
            />
            <Notice tone="error">{actionError}</Notice>
          </View>
        )}
        renderItem={({ item, index }) => {
          const online = item.consultationMode === "online";
          const name = item.patientName || item.patient?.fullName || "Patient";
          const health = item.patientHealth;
          return (
            <Card index={index}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{name}</AppText>
                  <AppText variant="caption" color={palette.slate[500]}>{item.isInstant ? "Instant consultation" : formatDateTime(item.scheduledAt)}</AppText>
                </View>
                <Badge status={item.status} />
              </View>
              <View style={styles.meta}>
                <View style={styles.metaItem}>{online ? <Video size={14} color={palette.slate[400]} /> : <Building2 size={14} color={palette.slate[400]} />}<AppText variant="small" color={palette.slate[700]}>{online ? "Online" : "Clinic visit"} · {rupees(item.fee)}</AppText></View>
                {!item.isInstant ? <View style={styles.metaItem}><CalendarDays size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]}>{formatDateTime(item.scheduledAt)}</AppText></View> : null}
              </View>
              {item.patientNote ? <View style={styles.note}><AppText variant="caption" color={palette.slate[500]}>Reason</AppText><AppText variant="small">{item.patientNote}</AppText></View> : null}
              {health && (health.allergies?.length || health.conditions?.length) ? (
                <View style={styles.health}>
                  <HeartPulse size={14} color={palette.rose[600]} />
                  <AppText variant="caption" color={palette.rose[600]} style={styles.flex}>
                    {[health.allergies?.length && `Allergies: ${[].concat(health.allergies).join(", ")}`, health.conditions?.length && `Conditions: ${[].concat(health.conditions).join(", ")}`].filter(Boolean).join(" · ")}
                  </AppText>
                </View>
              ) : null}
              {item.statusReason && tab === "past" ? <AppText variant="caption" color={palette.slate[500]}>{item.statusReason}</AppText> : null}
              <View style={styles.actions}>
                {item.status === "requested" ? (
                  <>
                    <Button title="Accept" icon={Check} size="sm" gradient={gradients.teal} fullWidth={false} loading={busy === `confirm-${item._id}`} onPress={() => act(item, "confirm")} />
                    <Button title="Decline" icon={X} size="sm" variant="secondary" fullWidth={false} loading={busy === `reject-${item._id}`} onPress={() => reject(item)} />
                  </>
                ) : null}
                {item.status === "confirmed" ? (
                  <>
                    <Button title="Complete" icon={CheckCircle2} size="sm" gradient={gradients.teal} fullWidth={false} onPress={() => setCompleting(item)} />
                    <Button title="Cancel" icon={X} size="sm" variant="secondary" fullWidth={false} loading={busy === `cancel-${item._id}`} onPress={() => Alert.alert("Cancel this appointment?", "The patient will be told.", [{ text: "Back", style: "cancel" }, { text: "Cancel appointment", style: "destructive", onPress: () => act(item, "cancel", { reason: "The doctor had to cancel this appointment." }) }])} />
                  </>
                ) : null}
                {["requested", "confirmed", "completed"].includes(item.status) && (online || item.isInstant || item.status !== "requested") ? (
                  <Button title="Chat" icon={MessageCircle} size="sm" variant="secondary" fullWidth={false} onPress={() => router.push(`/doctor/consultation/${item._id}`)} />
                ) : null}
                {item.patient?.mobile && item.status === "confirmed" ? (
                  <Button title="Call" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${item.patient.mobile}`)} />
                ) : null}
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={Stethoscope} title={tab === "requests" ? "No new requests" : tab === "upcoming" ? "Nothing scheduled" : "No past appointments"} message="New bookings appear here and you'll get a notification." gradient={roleThemes.doctor.gradient} />
        }
      />
      {completing ? (
        <CompleteSheet
          appointment={completing}
          onClose={() => setCompleting(null)}
          onSubmit={async (body) => {
            await api.patch(`/doctor/appointments/${completing._id}/complete`, body, { token });
            setCompleting(null);
            reload();
          }}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 130 },
  header: { gap: 12, marginBottom: 12 },
  gap: { height: 12 },
  onlineCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  meta: { gap: 6 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  note: { padding: 10, borderRadius: radius.md, backgroundColor: palette.amber[50], gap: 2 },
  health: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});

export default DoctorAppointmentsScreen;
