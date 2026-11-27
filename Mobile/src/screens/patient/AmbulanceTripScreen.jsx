import { useState } from "react";
import { Alert, Linking, RefreshControl, ScrollView, Share, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { CreditCard, KeyRound, Phone, Share2, ShieldAlert, Star, XCircle } from "lucide-react-native";
import { AppText, Badge, Button, Card, ErrorState, InfoRow, LoadingState, Notice, PressableScale, ScreenHeader, SectionTitle, Timeline } from "@/components/ui";
import MapView from "@/components/map/MapView";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { usePayments } from "@/payments/PaymentContext";
import { useRealtimeEvent, useRealtimeRoom } from "@/realtime/useRealtime";
import { fonts, gradients, palette, radius } from "@/theme";
import { WEBSITE_URL } from "@/config";
import { formatDateTime, rupees, titleCase } from "@/utils/format";
import { AMBULANCE_STEPS, statusLabel } from "@/utils/status";

const ACTIVE = ["searching", "accepted", "arrived", "on_trip"];

const AmbulanceTripScreen = () => {
  const { id } = useLocalSearchParams();
  const { token } = useAuth();
  const { pay } = usePayments();
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/ambulance/bookings/${id}`, { pollMs: 15000 });
  useRealtimeRoom("ambulance", id);
  useRealtimeEvent("ambulance:update", reload);
  const booking = data?.booking;

  if (loading) return <View style={styles.flex}><ScreenHeader title="Ambulance" gradient={gradients.red} /><LoadingState rows={3} /></View>;
  if (error || !booking) return <View style={styles.flex}><ScreenHeader title="Ambulance" gradient={gradients.red} /><ErrorState message={error} onRetry={reload} /></View>;

  const tracking = booking.tracking ?? {};
  const active = ACTIVE.includes(booking.status);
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

  const share = () => run("share", async () => {
    let path = booking.sharePath;
    if (!path) ({ sharePath: path } = await api.post(`/ambulance/bookings/${booking._id}/share`, undefined, { token }));
    const link = path && WEBSITE_URL ? `${WEBSITE_URL}${path}` : path;
    if (link) await Share.share({ message: `Track my ambulance live on Health Saathi: ${link}` });
  });

  const markers = [
    tracking.pickup && { ...tracking.pickup, label: "Pickup", color: palette.indigo[600] },
    tracking.destination?.latitude && { ...tracking.destination, label: tracking.destination.name || "Hospital", color: palette.emerald[600] },
    tracking.ambulance && { ...tracking.ambulance, label: "Ambulance", color: palette.red[600] },
  ].filter(Boolean);

  return (
    <View style={styles.flex}>
      <ScreenHeader title={statusLabel(booking.status)} subtitle={`${booking.isEmergency ? "Emergency SOS" : titleCase(booking.ambulanceType)} · ${formatDateTime(booking.createdAt)}`} gradient={gradients.red} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.red[600]} />}>
        {active && markers.length ? <MapView markers={markers} route={tracking.route?.coordinates} height={240} /> : null}
        {tracking.eta && active ? (
          <AppText variant="bodyStrong" align="center">About {tracking.eta.minutes} min to {tracking.eta.to === "pickup" ? "you" : "the hospital"}</AppText>
        ) : null}
        {booking.status === "searching" ? <Notice tone="info">Finding the nearest free ambulance… If no one accepts within a few minutes, call 108 / 112.</Notice> : null}
        {booking.status === "no_ambulance" ? <Notice tone="warning">No ambulance was free nearby. Please call 108 or 112 now.</Notice> : null}

        {booking.pickupCode && active ? (
          <Card index={0} style={styles.codeCard}>
            <KeyRound size={22} color={palette.red[600]} />
            <View style={styles.flex}>
              <AppText variant="caption" color={palette.slate[500]}>Tell this code to the crew when they arrive</AppText>
              <AppText style={styles.code}>{booking.pickupCode}</AppText>
            </View>
          </Card>
        ) : null}

        {tracking.crew ? (
          <Card index={1}>
            <SectionTitle>Your ambulance</SectionTitle>
            <InfoRow label="Vehicle" value={`${tracking.crew.vehicleNumber} · ${titleCase(tracking.crew.type)}`} />
            <InfoRow label="Provider" value={tracking.crew.providerName} />
            <InfoRow label="Driver" value={tracking.crew.driverName} />
            {tracking.crew.attendantName ? <InfoRow label="Attendant" value={tracking.crew.attendantName} /> : null}
            {tracking.crew.driverMobile ? <Button title="Call driver" icon={Phone} gradient={gradients.red} onPress={() => Linking.openURL(`tel:${tracking.crew.driverMobile}`)} /> : null}
          </Card>
        ) : null}

        <Card index={2}>
          <SectionTitle>Progress</SectionTitle>
          {["cancelled", "no_ambulance"].includes(booking.status) ? (
            <>
              <Badge status={booking.status} />
              {booking.cancelReason ? <AppText variant="small" color={palette.slate[600]}>{booking.cancelReason}</AppText> : null}
            </>
          ) : <Timeline steps={AMBULANCE_STEPS.map(statusLabel)} current={AMBULANCE_STEPS.indexOf(booking.status)} />}
        </Card>

        <Card index={3}>
          {tracking.pickup?.address ? <InfoRow label="Pickup" value={tracking.pickup.address} /> : null}
          {tracking.destination?.name ? <InfoRow label="Hospital" value={tracking.destination.name} /> : null}
          {booking.fare?.final != null ? <InfoRow label="Fare" value={rupees(booking.fare.final)} strong /> : booking.fare?.estimate != null ? <InfoRow label="Estimated fare" value={rupees(booking.fare.estimate)} /> : null}
          <View style={styles.row}><AppText variant="small" color={palette.slate[500]}>Payment</AppText><Badge status={booking.paymentStatus} /></View>
        </Card>

        <Notice tone="error">{actionError}</Notice>
        {booking.canPayOnline ? <Button title={`Pay ${rupees(booking.fare.final)} online`} icon={CreditCard} loading={busy === "pay"} onPress={() => run("pay", () => pay({ kind: "ambulance", id: booking._id, token, description: "Ambulance trip" }))} /> : null}
        {active ? (
          <View style={styles.actions}>
            <Button title="Share live link" icon={Share2} variant="secondary" size="sm" fullWidth={false} loading={busy === "share"} onPress={share} />
            <Button
              title="Safety alert"
              icon={ShieldAlert}
              variant="secondary"
              size="sm"
              fullWidth={false}
              loading={busy === "safety"}
              onPress={() => Alert.alert("Send a safety alert?", "Health Saathi's team will be alerted right away. If you are in danger, also call 112.", [
                { text: "Cancel", style: "cancel" },
                { text: "Send alert", style: "destructive", onPress: () => run("safety", () => api.post(`/ambulance/bookings/${booking._id}/safety`, { message: "Help needed" }, { token })) },
              ])}
            />
            {["searching", "accepted"].includes(booking.status) ? (
              <Button
                title="Cancel"
                icon={XCircle}
                variant="secondary"
                size="sm"
                fullWidth={false}
                loading={busy === "cancel"}
                onPress={() => Alert.alert("Cancel ambulance?", "", [
                  { text: "Keep", style: "cancel" },
                  { text: "Cancel request", style: "destructive", onPress: () => run("cancel", () => api.post(`/ambulance/bookings/${booking._id}/cancel`, { reason: "Cancelled by patient" }, { token })) },
                ])}
              />
            ) : null}
          </View>
        ) : null}

        {booking.status === "completed" && !booking.rating ? (
          <Card index={4}>
            <SectionTitle>Rate this trip</SectionTitle>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((value) => (
                <PressableScale key={value} haptic="selection" accessibilityLabel={`${value} stars`} onPress={() => run("rate", () => api.post(`/ambulance/bookings/${booking._id}/rating`, { rating: value }, { token }))}>
                  <Star size={34} color={palette.amber[500]} />
                </PressableScale>
              ))}
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  codeCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: palette.rose[50], borderColor: "#fecdd3" },
  code: { fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: 8, color: palette.red[700] },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stars: { flexDirection: "row", justifyContent: "center", gap: 10 },
  radius: { borderRadius: radius.md },
});

export default AmbulanceTripScreen;
