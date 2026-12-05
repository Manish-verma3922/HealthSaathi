import { useState } from "react";
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Bike, CreditCard, Download, KeyRound, Phone, Store, XCircle } from "lucide-react-native";
import { AppText, Badge, Button, Card, ErrorState, InfoRow, LoadingState, Notice, ScreenHeader, SectionTitle, Timeline } from "@/components/ui";
import MapView from "@/components/map/MapView";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { usePayments } from "@/payments/PaymentContext";
import { useRealtimeEvent, useRealtimeRoom } from "@/realtime/useRealtime";
import { fonts, gradients, palette, radius } from "@/theme";
import { deliveryLabel, formatDateTime, rupees } from "@/utils/format";
import { openProtectedFile } from "@/utils/files";
import { ORDER_STEPS, statusLabel } from "@/utils/status";
import OrderIssueCard from "@/components/patient/OrderIssueCard";
import { RepeatOrderButton } from "@/components/patient/MonthlyRefills";

const ACTIVE = ["requested", "accepted", "assigned", "picked_up"];

const OrderDetailScreen = () => {
  const { id, placed } = useLocalSearchParams();
  const { token } = useAuth();
  const { pay } = usePayments();
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/orders/${id}/tracking`);
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  useRealtimeRoom("order", id);
  useRealtimeEvent(["order:location", "notification:new"], reload);

  const order = data?.order;
  const tracking = data?.tracking;

  if (loading) return <View style={styles.flex}><ScreenHeader title="Order" gradient={gradients.teal} /><LoadingState rows={3} /></View>;
  if (error || !order) return <View style={styles.flex}><ScreenHeader title="Order" gradient={gradients.teal} /><ErrorState message={error} onRetry={reload} /></View>;

  const failed = ["rejected", "cancelled"].includes(order.status);
  const stepIndex = ORDER_STEPS.indexOf(order.status);
  const canCancel = ["payment_pending", "requested"].includes(order.status);
  const total = order.total ?? order.subtotal;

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

  const cancel = () =>
    Alert.alert("Cancel this order?", "The pharmacy will not prepare it.", [
      { text: "Keep order", style: "cancel" },
      { text: "Cancel order", style: "destructive", onPress: () => run("cancel", () => api.patch(`/orders/${order._id}/cancel`, undefined, { token })) },
    ]);

  const markers = [
    tracking?.store && { ...tracking.store, label: tracking.store.name, color: palette.emerald[600] },
    tracking?.destination && { ...tracking.destination, label: "Delivery", color: palette.indigo[600] },
    tracking?.rider?.location && { ...tracking.rider.location, label: tracking.rider.name, color: palette.orange[500] },
  ].filter(Boolean);

  return (
    <View style={styles.flex}>
      <ScreenHeader title={statusLabel(order.status)} subtitle={`Order placed ${formatDateTime(order.createdAt)}`} gradient={gradients.teal} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}>
        {placed && order.status !== "payment_pending" ? (
          <Notice tone="success">
            {order.paymentMethod === "cod" ? `Order placed! Keep ${rupees(total)} ready for cash on delivery.` : "Payment received. The pharmacy will confirm your order shortly."}
          </Notice>
        ) : null}

        {ACTIVE.includes(order.status) && markers.length ? (
          <MapView markers={markers} route={tracking?.route?.coordinates} height={230} />
        ) : null}
        {tracking?.route && ACTIVE.includes(order.status) ? (
          <AppText variant="caption" color={palette.slate[500]} align="center">
            {tracking.route.distanceKm} km · about {tracking.route.durationMinutes} min {tracking.rider?.isLive ? "· live" : ""}
          </AppText>
        ) : null}

        {order.status === "payment_pending" ? (
          <Card index={0}>
            <AppText variant="h3">Payment pending</AppText>
            <AppText variant="small" color={palette.slate[600]}>Complete the payment to send this order to the pharmacy.</AppText>
            <Button title={`Pay ${rupees(total)}`} icon={CreditCard} loading={busy === "pay"} onPress={() => run("pay", () => pay({ kind: "order", id: order._id, token, description: "Medicine order" }))} />
          </Card>
        ) : null}

        {["assigned", "picked_up"].includes(order.status) && order.deliveryCode ? (
          <Card index={1} style={styles.codeCard}>
            <KeyRound size={22} color={palette.indigo[600]} />
            <View style={styles.flex}>
              <AppText variant="caption" color={palette.slate[500]}>Share this code with the rider at delivery</AppText>
              <AppText style={styles.code}>{order.deliveryCode}</AppText>
            </View>
          </Card>
        ) : null}

        {tracking?.rider ? (
          <Card index={2}>
            <View style={styles.row}>
              <View style={styles.iconBox}><Bike size={20} color={palette.orange[500]} /></View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{tracking.rider.name}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{tracking.rider.vehicle}</AppText>
              </View>
              {tracking.rider.mobile ? (
                <Button title="Call" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${tracking.rider.mobile}`)} />
              ) : null}
            </View>
          </Card>
        ) : null}

        <Card index={3}>
          <SectionTitle>Status</SectionTitle>
          {failed ? (
            <>
              <Badge status={order.status} />
              {order.rejectionReason ? <AppText variant="small" color={palette.slate[600]}>{order.rejectionReason}</AppText> : null}
            </>
          ) : (
            <Timeline steps={ORDER_STEPS.map(statusLabel)} current={stepIndex} />
          )}
        </Card>

        <Card index={4}>
          <View style={styles.row}>
            <View style={styles.iconBox}><Store size={20} color={palette.emerald[600]} /></View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{order.pharmacy?.name}</AppText>
              <AppText variant="caption" color={palette.slate[500]}>{order.pharmacy?.address}</AppText>
            </View>
            {order.pharmacy?.phone ? <Button title="Call" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${order.pharmacy.phone}`)} /> : null}
          </View>
          <View style={styles.divider} />
          {order.items.map((line) => <InfoRow key={String(line.medicine)} label={`${line.name} × ${line.quantity}`} value={rupees(line.lineTotal)} />)}
          <InfoRow label="Delivery" value={order.deliveryFee ? rupees(order.deliveryFee) : "Free"} />
          <View style={styles.divider} />
          <InfoRow label="Total" value={rupees(total)} strong />
          <View style={styles.row}>
            <AppText variant="small" color={palette.slate[500]}>{order.paymentMethod === "cod" ? "Cash on delivery" : "Paid online"}</AppText>
            <Badge status={order.paymentStatus} />
          </View>
          <InfoRow label="Deliver to" value={deliveryLabel(order.delivery)} />
        </Card>

        <Notice tone="error">{actionError}</Notice>
        {canCancel ? <Button title="Cancel order" icon={XCircle} variant="secondary" loading={busy === "cancel"} onPress={cancel} /> : null}
        {order.status === "delivered" ? <RepeatOrderButton order={order} /> : null}
        {!["payment_pending", "cancelled"].includes(order.status) ? (
          <Button
            title="Download receipt"
            icon={Download}
            variant="secondary"
            loading={busy === "receipt"}
            onPress={() => run("receipt", () => openProtectedFile(`/orders/${order._id}/receipt`, token, `receipt-${order._id}.pdf`))}
          />
        ) : null}
        <OrderIssueCard order={order} token={token} onChange={reload} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, justifyContent: "space-between" },
  iconBox: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: palette.slate[50], alignItems: "center", justifyContent: "center" },
  codeCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: palette.indigo[50], borderColor: palette.indigo[100] },
  code: { fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: 8, color: palette.indigo[700] },
  divider: { height: 1, backgroundColor: palette.slate[100] },
});

export default OrderDetailScreen;
