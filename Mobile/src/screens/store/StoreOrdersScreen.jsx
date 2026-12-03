import { useState } from "react";
import { Alert, FlatList, Linking, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, Bike, Check, FileText, MapPin, Phone, Store, X, ScrollText } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, HeaderIconButton, InfoRow, LoadingState, Notice, ScreenHeader, SegmentedTabs } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { fonts, gradients, palette, roleThemes } from "@/theme";
import { formatDateTime, rupees } from "@/utils/format";
import { openProtectedFile } from "@/utils/files";

const TABS = {
  new: ["requested"],
  active: ["accepted", "assigned", "picked_up"],
  done: ["delivered", "rejected", "cancelled"],
};
const REJECT_REASONS = ["Some medicines are out of stock.", "The prescription is not valid for these medicines.", "We can't deliver to this address right now."];

const StoreOrdersScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const theme = roleThemes.medical_store;
  const [tab, setTab] = useState("new");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const { data, error, loading, refreshing, refresh, reload } = useApi("/store/orders", { pollMs: 30000 });
  const { data: notes } = useApi("/notifications");
  // Prescriptions customers sent for a price list (quoted from the full store page).
  const { data: rx } = useApi("/store/rx-requests?status=open", { pollMs: 60000 });
  const rxWaiting = (rx?.requests ?? []).filter((request) => request.status === "requested").length;
  useRealtimeEvent("notification:new", reload);

  const all = data?.orders ?? [];
  const counts = Object.fromEntries(Object.entries(TABS).map(([key, statuses]) => [key, all.filter((order) => statuses.includes(order.status)).length]));
  const shown = all.filter((order) => TABS[tab].includes(order.status));

  const act = async (order, action, body) => {
    setBusy(`${action}-${order._id}`);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await api.patch(`/store/orders/${order._id}/${action}`, body, { token });
      setMessage({ tone: "success", text: result.message });
      await reload();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy("");
    }
  };

  const reject = (order) =>
    Alert.alert("Reject this order?", "Choose the reason the customer will see.", [
      ...REJECT_REASONS.map((reason) => ({ text: reason, onPress: () => act(order, "reject", { reason }) })),
      { text: "Back", style: "cancel" },
    ]);

  // A store that is not verified yet has no pharmacy linked.
  if (error && /No pharmacy is linked/i.test(error)) {
    return (
      <View style={styles.flex}>
        <ScreenHeader title="Orders" gradient={theme.gradient} back={false} />
        <EmptyState icon={Store} title="Verification in progress" message={error} gradient={theme.gradient} />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Store orders"
        subtitle="Accept orders to send them for delivery"
        gradient={theme.gradient}
        back={false}
        right={<HeaderIconButton icon={Bell} label="Notifications" badge={notes?.unreadCount} onPress={() => router.push("/store/notifications")} />}
      />
      <FlatList
        data={loading || error ? [] : shown}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            <SegmentedTabs
              options={[{ value: "new", label: "New", count: counts.new }, { value: "active", label: "Active", count: counts.active }, { value: "done", label: "Done" }]}
              value={tab}
              onChange={setTab}
              gradient={theme.gradient}
            />
            <Notice tone={message.tone}>{message.text}</Notice>
            {rxWaiting ? (
              <Button
                title={`${rxWaiting} prescription${rxWaiting > 1 ? "s" : ""} to quote`}
                icon={ScrollText}
                variant="secondary"
                onPress={() => router.push(`/store/web?path=${encodeURIComponent("/store/orders")}&title=${encodeURIComponent("Prescriptions to quote")}`)}
              />
            ) : null}
          </View>
        )}
        renderItem={({ item, index }) => (
          <Card index={index}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">Order #{String(item._id).slice(-6).toUpperCase()}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{formatDateTime(item.createdAt)} · {item.patientName || item.customer?.fullName}</AppText>
              </View>
              <Badge status={item.status} />
            </View>
            {item.items.map((line) => <InfoRow key={String(line.medicine)} label={`${line.name} × ${line.quantity}`} value={rupees(line.lineTotal)} />)}
            <View style={styles.row}>
              <AppText style={styles.total}>{rupees(item.subtotal)}</AppText>
              <Badge label={item.paymentMethod === "cod" ? "Cash on delivery" : "Paid online"} tone={item.paymentMethod === "cod" ? "warning" : "success"} />
            </View>
            {item.delivery?.address ? <View style={styles.meta}><MapPin size={14} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[600]} style={styles.flex} numberOfLines={2}>{item.delivery.address}</AppText></View> : null}
            {item.deliveryPartner ? (
              <View style={styles.meta}>
                <Bike size={14} color={palette.orange[500]} />
                <AppText variant="small" color={palette.slate[700]} style={styles.flex}>Rider: {item.deliveryPartner.fullName}</AppText>
                <Button title="Call" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${item.deliveryPartner.mobile}`)} />
              </View>
            ) : item.status === "accepted" ? <AppText variant="caption" color={palette.amber[900]}>Waiting for a free delivery partner…</AppText> : null}
            {item.rejectionReason ? <AppText variant="caption" color={palette.slate[500]}>{item.rejectionReason}</AppText> : null}
            <View style={styles.actions}>
              {item.prescription ? (
                <Button
                  title="Prescription"
                  icon={FileText}
                  size="sm"
                  variant="secondary"
                  fullWidth={false}
                  loading={busy === `rx-${item._id}`}
                  onPress={async () => {
                    setBusy(`rx-${item._id}`);
                    try {
                      await openProtectedFile(`/prescriptions/${item.prescription}/file`, token, `prescription-${item._id}`);
                    } catch (err) {
                      setMessage({ tone: "error", text: err.message });
                    } finally {
                      setBusy("");
                    }
                  }}
                />
              ) : null}
              {item.status === "requested" ? (
                <>
                  <Button title="Accept" icon={Check} size="sm" gradient={gradients.teal} fullWidth={false} loading={busy === `accept-${item._id}`} onPress={() => act(item, "accept")} />
                  <Button title="Reject" icon={X} size="sm" variant="secondary" fullWidth={false} loading={busy === `reject-${item._id}`} onPress={() => reject(item)} />
                </>
              ) : null}
              {item.customer?.mobile && TABS.active.includes(item.status) ? (
                <Button title="Call customer" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${item.customer.mobile}`)} />
              ) : null}
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={Store} title={tab === "new" ? "No new orders" : tab === "active" ? "No active orders" : "No completed orders"} message="You'll get a notification when a customer orders." gradient={theme.gradient} />
        }
      />
    </View>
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
});

export default StoreOrdersScreen;
