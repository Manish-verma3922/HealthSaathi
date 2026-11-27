import { useState } from "react";
import { Alert, Linking, Modal, RefreshControl, ScrollView, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Bell, Bike, Check, MapPin, Navigation, PackageCheck, Phone, Radio, Store, X } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, HeaderIconButton, InfoRow, LoadingState, Notice, OptionChips, OtpInput, PressableScale, ScreenHeader, SectionTitle } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { useLiveLocation } from "@/hooks/useLiveLocation";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { fonts, gradients, palette, radius, roleThemes } from "@/theme";
import { deliveryLabel, distanceLabel, formatTime, relativeTime, rupees } from "@/utils/format";

const navigateTo = (point) => {
  if (!point?.latitude) return;
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${point.latitude},${point.longitude}&travelmode=driving`);
};

// What the rider sees about location sharing.
const liveText = (live) => {
  if (live.error) return live.error;
  const when = live.last ? `Location shared ${relativeTime(live.last)}` : "Sharing your location…";
  return live.background
    ? `${when} · keeps working in Google Maps`
    : `${when} · keep this app open (live tracking in the background needs the installed app)`;
};

const DeliveryDashboardScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const theme = roleThemes.delivery_boy;
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const [delivering, setDelivering] = useState(null);

  const { data: status, reload: reloadStatus } = useApi("/delivery/status");
  const online = Boolean(status?.profile?.isOnline);
  const { data: available, refreshing, refresh, reload: reloadAvailable } = useApi(online ? "/delivery/orders/available" : null, { pollMs: 20000 });
  const { data: mine, reload: reloadMine } = useApi("/delivery/orders/mine", { pollMs: 30000 });
  const { data: notes } = useApi("/notifications");
  const live = useLiveLocation("/delivery/location", online, 15000, {
    title: "Health Saathi · You are online",
    body: "Sharing your live location for deliveries. Go offline in the app to stop.",
  });

  const reloadAll = () => Promise.all([reloadStatus(), reloadMine(), online ? reloadAvailable() : null]);
  useRealtimeEvent("notification:new", reloadAll);

  const active = (mine?.orders ?? []).filter((order) => ["assigned", "picked_up"].includes(order.status));
  const done = (mine?.orders ?? []).filter((order) => order.status === "delivered").slice(0, 10);
  const nearby = available?.orders ?? [];

  const run = async (key, task) => {
    setBusy(key);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await task();
      if (result?.message) setMessage({ tone: "success", text: result.message });
      await reloadAll();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy("");
    }
  };

  if (!status) return <View style={styles.flex}><ScreenHeader title="Deliveries" gradient={theme.gradient} back={false} /><LoadingState rows={3} /></View>;

  const approved = status.profile?.isApproved !== false;

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Deliveries"
        subtitle={status.serviceArea?.name ? `Service area: ${status.serviceArea.name}` : "Pick up and deliver medicines"}
        gradient={theme.gradient}
        back={false}
        right={<HeaderIconButton icon={Bell} label="Notifications" badge={notes?.unreadCount} onPress={() => router.push("/delivery/notifications")} />}
      />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { refresh(); reloadAll(); }} tintColor={theme.accent} />}>
        {!approved ? <Notice tone="warning">Your documents are being verified. You can take orders once our team approves you.</Notice> : null}
        {status?.cashMessage ? <Notice tone="warning">{status.cashMessage}</Notice> : null}

        <Card style={styles.onlineCard}>
          <View style={[styles.pulse, { backgroundColor: online ? palette.emerald[500] : palette.slate[300] }]}>
            <Radio size={18} color={palette.white} />
          </View>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{online ? "You're online" : "You're offline"}</AppText>
            <AppText variant="caption" color={palette.slate[500]}>
              {online ? liveText(live) : "Go online to receive delivery requests."}
            </AppText>
          </View>
          <Switch
            value={online}
            disabled={!approved || busy === "online"}
            onValueChange={(value) => run("online", () => api.patch("/delivery/availability", { isOnline: value }, { token }))}
            trackColor={{ true: palette.emerald[500], false: palette.slate[300] }}
            accessibilityLabel="Online for deliveries"
          />
        </Card>
        <Notice tone={message.tone}>{message.text}</Notice>

        {active.length ? <SectionTitle>Current delivery</SectionTitle> : null}
        {active.map((order, index) => {
          const pickedUp = order.status === "picked_up";
          const stop = pickedUp ? order.delivery?.destination : order.pharmacy;
          return (
            <Card key={order._id} index={index} style={styles.activeCard}>
              <View style={styles.row}>
                <AppText variant="bodyStrong">Order #{String(order._id).slice(-6).toUpperCase()}</AppText>
                <Badge status={order.status} />
              </View>
              <View style={styles.stop}>
                <Store size={16} color={palette.emerald[600]} />
                <View style={styles.flex}>
                  <AppText variant="small" color={palette.slate[500]}>Pickup</AppText>
                  <AppText variant="bodyStrong">{order.pharmacy?.name}</AppText>
                  <AppText variant="caption" color={palette.slate[500]}>{order.pharmacy?.address}</AppText>
                </View>
                {order.pharmacy?.phone ? <PressableScale onPress={() => Linking.openURL(`tel:${order.pharmacy.phone}`)} accessibilityLabel="Call pharmacy" style={styles.circle}><Phone size={16} color={palette.emerald[700]} /></PressableScale> : null}
              </View>
              <View style={styles.stop}>
                <MapPin size={16} color={palette.indigo[600]} />
                <View style={styles.flex}>
                  <AppText variant="small" color={palette.slate[500]}>Deliver to {order.patientName || order.customer?.fullName}</AppText>
                  <AppText variant="bodyStrong" numberOfLines={3}>{deliveryLabel(order.delivery)}</AppText>
                </View>
                {order.customer?.mobile ? <PressableScale onPress={() => Linking.openURL(`tel:${order.customer.mobile}`)} accessibilityLabel="Call customer" style={styles.circle}><Phone size={16} color={palette.indigo[700]} /></PressableScale> : null}
              </View>
              <InfoRow label={order.paymentMethod === "cod" ? "Collect cash" : "Paid online"} value={rupees(order.total ?? order.subtotal)} strong />
              <View style={styles.actions}>
                <Button title="Navigate" icon={Navigation} size="sm" variant="secondary" fullWidth={false} onPress={() => navigateTo(stop)} />
                {!pickedUp ? (
                  <>
                    <Button title="Picked up" icon={PackageCheck} size="sm" gradient={theme.gradient} fullWidth={false} loading={busy === `pickup-${order._id}`} onPress={() => run(`pickup-${order._id}`, () => api.patch(`/delivery/orders/${order._id}/pickup`, undefined, { token }))} />
                    <Button title="Decline" icon={X} size="sm" variant="secondary" fullWidth={false} loading={busy === `decline-${order._id}`} onPress={() => Alert.alert("Decline this delivery?", "It will go to another rider.", [{ text: "Back", style: "cancel" }, { text: "Decline", style: "destructive", onPress: () => run(`decline-${order._id}`, () => api.patch(`/delivery/orders/${order._id}/decline`, undefined, { token })) }])} />
                  </>
                ) : (
                  <Button title="Delivered" icon={Check} size="sm" gradient={gradients.teal} fullWidth={false} onPress={() => setDelivering(order)} />
                )}
              </View>
            </Card>
          );
        })}

        {online && !active.length ? (
          <>
            <SectionTitle>Nearby orders</SectionTitle>
            {available?.message && !nearby.length ? <Notice tone="info">{available.message}</Notice> : null}
            {nearby.length ? nearby.map((order, index) => (
              <Card key={order._id} index={index}>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong">{order.pharmacy?.name}</AppText>
                    <AppText variant="caption" color={palette.slate[500]}>{order.pharmacy?.address}</AppText>
                  </View>
                  {order.distance != null ? <Badge label={distanceLabel(order.distance)} tone="info" /> : null}
                </View>
                <AppText variant="small" color={palette.slate[600]}>{order.items.length} item{order.items.length === 1 ? "" : "s"} · {rupees(order.total ?? order.subtotal)} · accepted {formatTime(order.acceptedAt)}</AppText>
                <Button title="Accept delivery" icon={Bike} gradient={theme.gradient} loading={busy === `accept-${order._id}`} onPress={() => run(`accept-${order._id}`, () => api.patch(`/delivery/orders/${order._id}/accept`, undefined, { token }))} />
              </Card>
            )) : !available?.message ? <EmptyState icon={Bike} title="No orders right now" message="Stay online — new orders near you appear here and you'll be notified." gradient={theme.gradient} /> : null}
          </>
        ) : null}

        {done.length ? (
          <>
            <SectionTitle>Recently delivered</SectionTitle>
            {done.map((order) => (
              <Card key={order._id} style={styles.doneCard}>
                <AppText variant="small" style={styles.flex} numberOfLines={1}>#{String(order._id).slice(-6).toUpperCase()} · {order.pharmacy?.name}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{relativeTime(order.deliveredAt)}</AppText>
              </Card>
            ))}
          </>
        ) : null}
      </ScrollView>

      {delivering ? (
        <DeliverSheet
          order={delivering}
          onClose={() => setDelivering(null)}
          onSubmit={async (body) => {
            const result = await api.patch(`/delivery/orders/${delivering._id}/deliver`, body, { token });
            setDelivering(null);
            setMessage({ tone: "success", text: result.message });
            reloadAll();
          }}
        />
      ) : null}
    </View>
  );
};

// Ask the customer for their 4-digit code (and confirm cash for COD) to complete the delivery.
const DeliverSheet = ({ order, onClose, onSubmit }) => {
  const [code, setCode] = useState("");
  const [cash, setCash] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const cod = order.paymentMethod === "cod";
  const total = order.total ?? order.subtotal;

  const submit = async () => {
    if (code.length !== 4) return setError("Enter the 4-digit code from the customer.");
    if (cod && cash !== "yes") return setError(`Collect ${rupees(total)} in cash and confirm it first.`);
    setSaving(true);
    setError("");
    try {
      await onSubmit({ code, ...(cod && { cashCollected: true }) });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
    return undefined;
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.row}>
          <AppText variant="h2">Complete delivery</AppText>
          <PressableScale onPress={onClose} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></PressableScale>
        </View>
        <AppText variant="small" color={palette.slate[600]}>Ask {order.patientName || order.customer?.fullName || "the customer"} for the delivery code shown in their app.</AppText>
        <View style={styles.codeWrap}><OtpInput length={4} value={code} onChange={setCode} /></View>
        {cod ? (
          <OptionChips label={`Collected ${rupees(total)} in cash?`} options={[{ value: "yes", label: "Yes, collected" }, { value: "no", label: "Not yet" }]} value={cash} onChange={setCash} />
        ) : null}
        <Notice tone="error">{error}</Notice>
        <Button title="Mark as delivered" icon={Check} gradient={gradients.teal} loading={saving} onPress={submit} />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 130 },
  onlineCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  pulse: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  activeCard: { borderColor: "#fed7aa", borderWidth: 1.5 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  stop: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 10, borderRadius: radius.lg, backgroundColor: palette.slate[50] },
  circle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: palette.white },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  doneCard: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  sheet: { flex: 1, padding: 16, gap: 16 },
  codeWrap: { paddingHorizontal: 40 },
  bold: { fontFamily: fonts.bold },
});

export default DeliveryDashboardScreen;
