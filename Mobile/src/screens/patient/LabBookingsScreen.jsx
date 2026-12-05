import { useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { CalendarDays, ClipboardList, CreditCard, Download, Home, Phone, Receipt, User, XCircle } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, LoadingState, Notice, ScreenHeader } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { usePayments } from "@/payments/PaymentContext";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { fonts, gradients, palette } from "@/theme";
import { formatDateTime, rupees } from "@/utils/format";
import { openProtectedFile } from "@/utils/files";
import { labHasReceipt } from "@/utils/receipts";
import ReviewCard from "@/components/patient/ReviewCard";

const CANCELLABLE = ["payment_pending", "pending", "confirmed", "rescheduled", "collector_assigned", "sample_rejected"];

const LabBookingsScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const { pay } = usePayments();
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const { data, error, loading, refreshing, refresh, reload } = useApi("/lab-bookings");
  useRealtimeEvent("notification:new", reload);
  const bookings = data?.bookings ?? [];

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

  return (
    <View style={styles.flex}>
      <ScreenHeader title="My lab bookings" subtitle="Sample collection and reports" gradient={gradients.violet} />
      <FlatList
        data={loading || error ? [] : bookings}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}
        ListHeaderComponent={<Notice tone="error" style={styles.notice}>{actionError}</Notice>}
        renderItem={({ item, index }) => (
          <Card index={index}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={2}>{item.items?.map((test) => test.name).join(", ")}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{item.lab?.labName}</AppText>
              </View>
              <Badge status={item.status} />
            </View>
            <View style={styles.metaItem}><CalendarDays size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]}>{formatDateTime(item.scheduledAt)}</AppText></View>
            <View style={styles.metaItem}><Home size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]}>{item.collectionType === "home" ? "Home collection" : "Lab visit"}</AppText></View>
            {item.patientName ? <View style={styles.metaItem}><User size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]}>{item.patientName}</AppText></View> : null}
            {item.collector?.name ? (
              <View style={styles.metaItem}><Phone size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]}>Collector: {item.collector.name} {item.collector.mobile}</AppText></View>
            ) : null}
            {item.reason ? <AppText variant="caption" color={palette.slate[500]}>{item.reason}</AppText> : null}
            <View style={styles.row}>
              <AppText style={styles.total}>{rupees(item.total)}</AppText>
              <Badge status={item.paymentStatus} />
            </View>
            <View style={styles.actions}>
              {item.status === "payment_pending" ? (
                <Button title="Pay now" icon={CreditCard} size="sm" fullWidth={false} loading={busy === `pay-${item._id}`} onPress={() => run(`pay-${item._id}`, () => pay({ kind: "lab", id: item._id, token, description: "Lab test" }))} />
              ) : null}
              {item.hasReport ? (
                <Button title="Report" icon={Download} size="sm" gradient={gradients.violet} fullWidth={false} loading={busy === `report-${item._id}`} onPress={() => run(`report-${item._id}`, () => openProtectedFile(`/lab-bookings/${item._id}/report`, token, `lab-report-${item._id}.pdf`))} />
              ) : null}
              {CANCELLABLE.includes(item.status) ? (
                <Button
                  title="Cancel"
                  icon={XCircle}
                  size="sm"
                  variant="secondary"
                  fullWidth={false}
                  loading={busy === `cancel-${item._id}`}
                  onPress={() => Alert.alert("Cancel this booking?", "", [
                    { text: "Keep", style: "cancel" },
                    { text: "Cancel booking", style: "destructive", onPress: () => run(`cancel-${item._id}`, () => api.post(`/lab-bookings/${item._id}/cancel`, {}, { token })) },
                  ])}
                />
              ) : null}
              {labHasReceipt(item) ? (
                <Button title="Receipt" icon={Receipt} size="sm" variant="secondary" fullWidth={false} loading={busy === `receipt-${item._id}`} onPress={() => run(`receipt-${item._id}`, () => openProtectedFile(`/lab-bookings/${item._id}/receipt`, token, `lab-receipt-${item._id}.pdf`))} />
              ) : null}
            </View>
            {item.hasReport && item.lab?._id ? <ReviewCard targetType="lab" target={item.lab._id} title={`How was ${item.lab.labName}?`} /> : null}
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={ClipboardList} title="No lab bookings yet" message="Book a test with home sample collection." action="Browse lab tests" onAction={() => router.push("/patient/lab-tests")} gradient={gradients.violet} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 40 },
  notice: { marginBottom: 12 },
  gap: { height: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  total: { fontFamily: fonts.extrabold, fontSize: 17, color: palette.slate[900] },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});

export default LabBookingsScreen;
