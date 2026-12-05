import { PatientTokenBadge } from "@/components/clinic/ClinicQueue";
import { useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Building2, CalendarClock, CalendarDays, CreditCard, FileText, MessageCircle, Pill, Receipt, Video, XCircle } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, LoadingState, Notice, ScreenHeader, SegmentedTabs } from "@/components/ui";
import DoctorAvatar from "@/components/patient/DoctorAvatar";
import ReviewCard from "@/components/patient/ReviewCard";
import RescheduleSheet, { canReschedule } from "@/components/patient/RescheduleSheet";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { usePayments } from "@/payments/PaymentContext";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { gradients, palette } from "@/theme";
import { formatDateTime, rupees } from "@/utils/format";
import { openProtectedFile } from "@/utils/files";
import { appointmentHasReceipt } from "@/utils/receipts";

const OPEN = ["payment_pending", "requested", "confirmed"];

const AppointmentsScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const { pay } = usePayments();
  const [tab, setTab] = useState("upcoming");
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [rescheduling, setRescheduling] = useState(null);
  // When the screen opened; visits less than an hour away can no longer be moved.
  const [openedAt] = useState(() => Date.now());
  const { data, error, loading, refreshing, refresh, reload } = useApi("/appointments");
  useRealtimeEvent("notification:new", reload);

  const all = data?.appointments ?? [];
  const upcoming = all.filter((item) => OPEN.includes(item.status));
  const past = all.filter((item) => !OPEN.includes(item.status)).reverse();
  const shown = tab === "upcoming" ? upcoming : past;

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

  const cancel = (item) =>
    Alert.alert("Cancel appointment?", `${formatDateTime(item.scheduledAt)} with ${item.doctor?.name}`, [
      { text: "Keep", style: "cancel" },
      { text: "Cancel appointment", style: "destructive", onPress: () => run(`cancel-${item._id}`, () => api.patch(`/appointments/${item._id}/cancel`, undefined, { token })) },
    ]);

  return (
    <View style={styles.flex}>
      <ScreenHeader title="My appointments" subtitle="Clinic visits and online consultations" gradient={gradients.blue} />
      <FlatList
        data={loading || error ? [] : shown}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            <SegmentedTabs
              options={[{ value: "upcoming", label: "Upcoming", count: upcoming.length }, { value: "past", label: "Past", count: past.length }]}
              value={tab}
              onChange={setTab}
              gradient={gradients.blue}
            />
            <Notice tone="error">{actionError}</Notice>
            <Notice tone="success">{notice}</Notice>
          </View>
        )}
        renderItem={({ item, index }) => {
          const online = item.consultationMode === "online";
          const chatOpen = ["confirmed", "completed"].includes(item.status) || (item.isInstant && item.status === "requested");
          return (
            <Card index={index}>
              <View style={styles.row}>
                <DoctorAvatar doctor={item.doctor} size={52} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>{item.doctor?.name ?? "Doctor"}</AppText>
                  <AppText variant="caption" color={palette.indigo[600]}>{item.doctor?.specialization}</AppText>
                  {item.patientName ? <AppText variant="caption" color={palette.slate[500]}>For {item.patientName}</AppText> : null}
                </View>
                <Badge status={item.status} />
              </View>
              <View style={styles.meta}>
                <View style={styles.metaItem}><CalendarDays size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]}>{formatDateTime(item.scheduledAt)}</AppText></View>
                <View style={styles.metaItem}>{online ? <Video size={14} color={palette.slate[400]} /> : <Building2 size={14} color={palette.slate[400]} />}<AppText variant="small" color={palette.slate[700]}>{online ? "Online" : "Clinic"} · {rupees(item.fee)}</AppText></View>
              </View>
              {!online && item.status === "confirmed" ? <PatientTokenBadge appointmentId={item._id} /> : null}
              {item.statusReason ? <AppText variant="caption" color={palette.slate[500]}>{item.statusReason}</AppText> : null}
              <View style={styles.actions}>
                {item.status === "payment_pending" ? (
                  <Button title="Pay now" icon={CreditCard} size="sm" fullWidth={false} loading={busy === `pay-${item._id}`} onPress={() => run(`pay-${item._id}`, () => pay({ kind: "appointment", id: item._id, token, description: `Consultation with ${item.doctor?.name}` }))} />
                ) : null}
                {chatOpen ? (
                  <Button title="Open chat" icon={MessageCircle} size="sm" fullWidth={false} gradient={gradients.blue} onPress={() => router.push(`/patient/consultation/${item._id}`)} />
                ) : null}
                {item.ePrescription?.file ? (
                  <Button title="Prescription" icon={FileText} size="sm" variant="secondary" fullWidth={false} loading={busy === `rx-${item._id}`} onPress={() => run(`rx-${item._id}`, () => openProtectedFile(`/prescriptions/${item.ePrescription.file}/file`, token, `prescription-${item._id}.pdf`))} />
                ) : null}
                {appointmentHasReceipt(item) ? (
                  <Button title="Receipt" icon={Receipt} size="sm" variant="secondary" fullWidth={false} loading={busy === `receipt-${item._id}`} onPress={() => run(`receipt-${item._id}`, () => openProtectedFile(`/appointments/${item._id}/receipt`, token, `consultation-receipt-${item._id}.pdf`))} />
                ) : null}
                {item.ePrescription?.issuedAt ? (
                  <Button title="Order medicines" icon={Pill} size="sm" fullWidth={false} gradient={gradients.teal} onPress={() => router.push(`/patient/prescription-order/${item._id}`)} />
                ) : null}
                {canReschedule(item, openedAt) ? (
                  <Button title="Reschedule" icon={CalendarClock} size="sm" variant="secondary" fullWidth={false} onPress={() => { setNotice(""); setRescheduling(item); }} />
                ) : null}
                {OPEN.includes(item.status) ? (
                  <Button title="Cancel" icon={XCircle} size="sm" variant="secondary" fullWidth={false} loading={busy === `cancel-${item._id}`} onPress={() => cancel(item)} />
                ) : null}
              </View>
              {item.status === "completed" && item.doctor?._id ? (
                <ReviewCard targetType="doctor" target={item.doctor._id} title={`How was your consultation with ${item.doctor.name}?`} />
              ) : null}
            </Card>
          );
        }}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={CalendarDays} title={tab === "upcoming" ? "No upcoming appointments" : "No past appointments"} message="Book a clinic visit or an online consultation." action="Find a doctor" onAction={() => router.push("/patient/doctors")} gradient={gradients.blue} />
        }
      />
      <RescheduleSheet
        key={rescheduling?._id ?? "none"}
        appointment={rescheduling}
        onClose={() => setRescheduling(null)}
        onMoved={(result) => {
          setRescheduling(null);
          setNotice(result?.message || "Appointment moved. The doctor will confirm the new time.");
          reload();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 40 },
  header: { gap: 12, marginBottom: 12 },
  gap: { height: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  meta: { gap: 6 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});

export default AppointmentsScreen;
