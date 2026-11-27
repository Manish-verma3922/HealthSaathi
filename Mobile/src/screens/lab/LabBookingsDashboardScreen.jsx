import { useState } from "react";
import { Alert, FlatList, Linking, Modal, RefreshControl, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Bell, CalendarDays, Check, CheckCircle2, Download, FileUp, FlaskConical, Home, Phone, TestTube, UserCheck, X } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, HeaderIconButton, LoadingState, Notice, PressableScale, ScreenHeader, SegmentedTabs, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { fonts, gradients, palette, roleThemes } from "@/theme";
import { formatDateTime, rupees } from "@/utils/format";
import { openProtectedFile, pickDocument } from "@/utils/files";

const TABS = {
  new: ["pending"],
  active: ["confirmed", "rescheduled", "collector_assigned", "sample_collected", "processing", "report_ready", "sample_rejected"],
  done: ["completed", "rejected", "cancelled"],
};

const LabBookingsDashboardScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const theme = roleThemes.lab_partner;
  const [tab, setTab] = useState("new");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const [collectorFor, setCollectorFor] = useState(null);
  const { data, error, loading, refreshing, refresh, reload } = useApi("/lab-partner/bookings", { pollMs: 30000 });
  const { data: status } = useApi("/lab-partner/status");
  const { data: notes } = useApi("/notifications");
  useRealtimeEvent("notification:new", reload);

  const all = data?.bookings ?? [];
  const counts = Object.fromEntries(Object.entries(TABS).map(([key, statuses]) => [key, all.filter((item) => statuses.includes(item.status)).length]));
  const shown = all.filter((item) => TABS[tab].includes(item.status));

  const run = async (key, task) => {
    setBusy(key);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await task();
      if (result?.message) setMessage({ tone: "success", text: result.message });
      await reload();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy("");
    }
  };

  const move = (booking, nextStatus, extra = {}) =>
    run(`${nextStatus}-${booking._id}`, () => api.patch(`/lab-partner/bookings/${booking._id}`, { status: nextStatus, ...extra }, { token }));

  // Steps that need a reason for the patient.
  const withReason = (booking, nextStatus, title, reasons) =>
    Alert.alert(title, "The patient will see this reason.", [
      ...reasons.map((note) => ({ text: note, onPress: () => move(booking, nextStatus, { note }) })),
      { text: "Back", style: "cancel" },
    ]);

  const uploadReport = (booking) =>
    Alert.alert("Upload report", "Confirm the pathologist has verified this report. It will be sent to the patient.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Choose PDF",
        onPress: () => run(`report-${booking._id}`, async () => {
          const file = await pickDocument();
          if (!file) return null;
          return api.post(`/lab-partner/bookings/${booking._id}/report`, { ...file, confirmVerified: true }, { token });
        }),
      },
    ]);

  const lab = status?.lab;

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Lab bookings"
        subtitle={lab?.labName ?? "Collections and reports"}
        gradient={theme.gradient}
        back={false}
        right={<HeaderIconButton icon={Bell} label="Notifications" badge={notes?.unreadCount} onPress={() => router.push("/lab/notifications")} />}
      />
      <FlatList
        data={loading || error ? [] : shown}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            {lab && !lab.isListed ? <Notice tone="warning">Your lab is being verified. Patients can book you once it&apos;s approved and you&apos;ve set test prices.</Notice> : null}
            {status && !status.offerings?.length ? (
              <Notice tone="info">Add the tests you offer and their prices from Profile → Lab tests, prices & hours.</Notice>
            ) : null}
            <SegmentedTabs
              options={[{ value: "new", label: "New", count: counts.new }, { value: "active", label: "Active", count: counts.active }, { value: "done", label: "Done" }]}
              value={tab}
              onChange={setTab}
              gradient={theme.gradient}
            />
            <Notice tone={message.tone}>{message.text}</Notice>
          </View>
        )}
        renderItem={({ item, index }) => {
          const home = item.collectionType === "home";
          const key = (s) => busy === `${s}-${item._id}`;
          return (
            <Card index={index}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{item.patientName || item.patient?.fullName}</AppText>
                  <AppText variant="caption" color={palette.slate[500]} numberOfLines={2}>{item.items?.map((test) => test.name).join(", ")}</AppText>
                </View>
                <Badge status={item.status} />
              </View>
              <View style={styles.meta}><CalendarDays size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]}>{formatDateTime(item.scheduledAt)}</AppText></View>
              <View style={styles.meta}><Home size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]} style={styles.flex} numberOfLines={2}>{home ? `Home collection · ${item.address}` : "Lab visit"}</AppText></View>
              {item.collector?.name ? <View style={styles.meta}><UserCheck size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[700]}>Collector: {item.collector.name} · {item.collector.mobile}</AppText></View> : null}
              {item.patientNote ? <AppText variant="caption" color={palette.amber[900]}>Note: {item.patientNote}</AppText> : null}
              <View style={styles.row}>
                <AppText style={styles.total}>{rupees(item.total)}</AppText>
                <Badge label={item.paymentStatus === "paid" ? "Paid" : "Collect payment"} tone={item.paymentStatus === "paid" ? "success" : "warning"} />
              </View>
              <View style={styles.actions}>
                {item.status === "pending" ? (
                  <>
                    <Button title="Confirm" icon={Check} size="sm" gradient={gradients.teal} fullWidth={false} loading={key("confirmed")} onPress={() => move(item, "confirmed")} />
                    <Button title="Reject" icon={X} size="sm" variant="secondary" fullWidth={false} loading={key("rejected")} onPress={() => withReason(item, "rejected", "Reject this booking?", ["The slot is no longer available.", "We can't collect at this address.", "This test is not available right now."])} />
                  </>
                ) : null}
                {["confirmed", "rescheduled"].includes(item.status) && home ? (
                  <Button title="Assign collector" icon={UserCheck} size="sm" gradient={theme.gradient} fullWidth={false} onPress={() => setCollectorFor(item)} />
                ) : null}
                {["confirmed", "collector_assigned"].includes(item.status) ? (
                  <Button title="Sample collected" icon={TestTube} size="sm" gradient={gradients.teal} fullWidth={false} loading={key("sample_collected")} onPress={() => move(item, "sample_collected")} />
                ) : null}
                {item.status === "sample_collected" ? (
                  <Button title="Processing" icon={FlaskConical} size="sm" variant="secondary" fullWidth={false} loading={key("processing")} onPress={() => move(item, "processing")} />
                ) : null}
                {["sample_collected", "processing"].includes(item.status) ? (
                  <>
                    <Button title="Upload report" icon={FileUp} size="sm" gradient={theme.gradient} fullWidth={false} loading={busy === `report-${item._id}`} onPress={() => uploadReport(item)} />
                    <Button title="Sample rejected" icon={X} size="sm" variant="secondary" fullWidth={false} loading={key("sample_rejected")} onPress={() => withReason(item, "sample_rejected", "Reject the sample?", ["The sample was insufficient.", "The sample was damaged in transit.", "The sample was haemolysed."])} />
                  </>
                ) : null}
                {item.status === "report_ready" ? (
                  <Button title="Mark completed" icon={CheckCircle2} size="sm" gradient={gradients.teal} fullWidth={false} loading={key("completed")} onPress={() => move(item, "completed")} />
                ) : null}
                {item.hasReport ? (
                  <Button title="Report" icon={Download} size="sm" variant="secondary" fullWidth={false} loading={busy === `open-${item._id}`} onPress={() => run(`open-${item._id}`, () => openProtectedFile(`/lab-bookings/${item._id}/report`, token, `report-${item._id}.pdf`))} />
                ) : null}
                {["confirmed", "rescheduled", "collector_assigned", "sample_rejected"].includes(item.status) ? (
                  <Button title="Cancel" size="sm" variant="secondary" fullWidth={false} loading={key("cancelled")} onPress={() => withReason(item, "cancelled", "Cancel this booking?", ["The patient asked to cancel.", "We could not reach the patient.", "We can't do this test right now."])} />
                ) : null}
                {item.patient?.mobile ? <Button title="Call" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${item.patient.mobile}`)} /> : null}
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={FlaskConical} title={tab === "new" ? "No new bookings" : tab === "active" ? "Nothing in progress" : "No completed bookings"} message="New bookings appear here and you'll get a notification." gradient={theme.gradient} />
        }
      />
      {collectorFor ? (
        <CollectorSheet
          onClose={() => setCollectorFor(null)}
          onSubmit={async (collector) => {
            await api.patch(`/lab-partner/bookings/${collectorFor._id}`, { status: "collector_assigned", collector }, { token });
            setCollectorFor(null);
            reload();
          }}
        />
      ) : null}
    </View>
  );
};

const CollectorSheet = ({ onClose, onSubmit }) => {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSubmit({ name: name.trim(), mobile: mobile.trim() });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.row}>
          <AppText variant="h2">Assign collector</AppText>
          <PressableScale onPress={onClose} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></PressableScale>
        </View>
        <TextField label="Collector name" value={name} onChangeText={setName} autoCapitalize="words" />
        <TextField label="Collector mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" maxLength={10} />
        <Notice tone="error">{error}</Notice>
        <Button title="Assign" icon={UserCheck} gradient={roleThemes.lab_partner.gradient} loading={saving} onPress={save} />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 130 },
  header: { gap: 12, marginBottom: 12 },
  gap: { height: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  total: { fontFamily: fonts.extrabold, fontSize: 17, color: palette.slate[900] },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sheet: { flex: 1, padding: 16, gap: 16 },
});

export default LabBookingsDashboardScreen;
