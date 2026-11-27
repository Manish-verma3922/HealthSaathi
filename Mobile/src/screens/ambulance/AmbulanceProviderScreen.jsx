import { useEffect, useState } from "react";
import { Alert, Linking, Modal, RefreshControl, ScrollView, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ambulance, Banknote, Bell, Check, CheckCircle2, Flag, MapPin, Navigation, Phone, Play, Siren, X } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, HeaderIconButton, InfoRow, LoadingState, Notice, OtpInput, PressableScale, ScreenHeader, SectionTitle } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { useLiveLocation } from "@/hooks/useLiveLocation";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { fonts, gradients, palette, radius, roleThemes } from "@/theme";
import { relativeTime, rupees, titleCase } from "@/utils/format";

const navigateTo = (point) => {
  if (point?.latitude) Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${point.latitude},${point.longitude}&travelmode=driving`);
};

const AmbulanceProviderScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const theme = roleThemes.ambulance_provider;
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const [starting, setStarting] = useState(null);
  const { data, refreshing, refresh, reload } = useApi("/ambulance-partner/status", { pollMs: 10000 });
  const { data: notes } = useApi("/notifications");
  useRealtimeEvent(["ambulance:offer", "ambulance:update", "notification:new"], reload);

  const vehicles = data?.vehicles ?? [];
  const activeTrip = data?.activeTrips?.[0];
  const sharingVehicle = vehicles.find((vehicle) => String(vehicle._id) === String(activeTrip?.vehicle)) ?? vehicles.find((vehicle) => vehicle.isOnline);
  const live = useLiveLocation(sharingVehicle ? `/ambulance-partner/vehicles/${sharingVehicle._id}/location` : null, Boolean(sharingVehicle), 10000, {
    title: "Health Saathi · Ambulance online",
    body: "Sharing the ambulance location with patients and their family. Go offline in the app to stop.",
  });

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

  if (!data) return <View style={styles.flex}><ScreenHeader title="Ambulance trips" gradient={theme.gradient} back={false} /><LoadingState rows={3} /></View>;

  const tripAction = (trip, path, body, method = "patch") =>
    run(`${path}-${trip._id}`, () => api[method](`/ambulance-partner/trips/${trip._id}/${path}`, body, { token }));

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Ambulance trips"
        subtitle={data.profile?.providerName ?? "SOS requests near you"}
        gradient={theme.gradient}
        back={false}
        right={<HeaderIconButton icon={Bell} label="Notifications" badge={notes?.unreadCount} onPress={() => router.push("/ambulance/notifications")} />}
      />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}>
        {!data.profile?.isApproved ? <Notice tone="warning">Your provider account is being verified. You can go online once our team approves it.</Notice> : null}
        <Notice tone={message.tone}>{message.text}</Notice>

        {(data.offers ?? []).map((offer) => <OfferCard key={offer._id} offer={offer} busy={busy} onAct={(action) => run(`${action}-${offer._id}`, () => api.post(`/ambulance-partner/offers/${offer._id}/${action}`, { vehicleId: offer.offeredVehicle }, { token }))} />)}

        {activeTrip ? (
          <Card style={styles.tripCard}>
            <View style={styles.row}>
              <AppText variant="h3">{activeTrip.isEmergency ? "Emergency SOS" : titleCase(activeTrip.ambulanceType)}</AppText>
              <Badge status={activeTrip.status} />
            </View>
            <InfoRow label="Patient" value={activeTrip.patientName} />
            <View style={styles.stop}>
              <MapPin size={16} color={palette.indigo[600]} />
              <AppText variant="small" style={styles.flex}>{activeTrip.pickup?.address || "Pickup point"}</AppText>
            </View>
            {activeTrip.destination?.name ? (
              <View style={styles.stop}><Flag size={16} color={palette.emerald[600]} /><AppText variant="small" style={styles.flex}>{activeTrip.destination.name}</AppText></View>
            ) : null}
            {activeTrip.note ? <AppText variant="caption" color={palette.amber[900]}>Note: {activeTrip.note}</AppText> : null}
            {activeTrip.fare?.final != null ? <InfoRow label="Fare" value={rupees(activeTrip.fare.final)} strong /> : activeTrip.fare?.estimate != null ? <InfoRow label="Estimated fare" value={rupees(activeTrip.fare.estimate)} /> : null}
            <View style={styles.actions}>
              <Button title="Navigate" icon={Navigation} size="sm" variant="secondary" fullWidth={false} onPress={() => navigateTo(activeTrip.status === "on_trip" ? activeTrip.destination : activeTrip.pickup)} />
              {activeTrip.contactMobile ? <Button title="Call" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${activeTrip.contactMobile}`)} /> : null}
              {activeTrip.status === "accepted" ? <Button title="Arrived" icon={MapPin} size="sm" gradient={theme.gradient} fullWidth={false} loading={busy === `arrived-${activeTrip._id}`} onPress={() => tripAction(activeTrip, "arrived")} /> : null}
              {activeTrip.status === "arrived" ? <Button title="Start trip" icon={Play} size="sm" gradient={theme.gradient} fullWidth={false} onPress={() => setStarting(activeTrip)} /> : null}
              {activeTrip.status === "on_trip" ? <Button title="Complete trip" icon={CheckCircle2} size="sm" gradient={gradients.teal} fullWidth={false} loading={busy === `complete-${activeTrip._id}`} onPress={() => tripAction(activeTrip, "complete")} /> : null}
              {["accepted", "arrived"].includes(activeTrip.status) ? (
                <Button title="Can't come" icon={X} size="sm" variant="secondary" fullWidth={false} onPress={() => Alert.alert("Release this trip?", "It will be offered to the next ambulance.", [{ text: "Back", style: "cancel" }, { text: "Release", style: "destructive", onPress: () => tripAction(activeTrip, "cancel", { reason: "The ambulance could not come." }) }])} />
              ) : null}
            </View>
          </Card>
        ) : null}

        <SectionTitle>Your ambulances</SectionTitle>
        {vehicles.length ? vehicles.map((vehicle, index) => (
          <Card key={vehicle._id} index={index}>
            <View style={styles.row}>
              <View style={[styles.vIcon, { backgroundColor: vehicle.isOnline ? palette.red[50] : palette.slate[100] }]}>
                <Ambulance size={20} color={vehicle.isOnline ? palette.red[600] : palette.slate[400]} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{vehicle.vehicleNumber}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{titleCase(vehicle.type)}{vehicle.model ? ` · ${vehicle.model}` : ""}</AppText>
              </View>
              <Switch
                value={Boolean(vehicle.isOnline)}
                disabled={busy === `online-${vehicle._id}`}
                onValueChange={(value) => run(`online-${vehicle._id}`, () => api.patch(`/ambulance-partner/vehicles/${vehicle._id}/online`, { isOnline: value }, { token }))}
                trackColor={{ true: palette.red[500], false: palette.slate[300] }}
                accessibilityLabel={`${vehicle.vehicleNumber} online`}
              />
            </View>
            <View style={styles.badges}>
              <Badge label={vehicle.status === "approved" ? "Verified" : titleCase(vehicle.status)} tone={vehicle.status === "approved" ? "success" : "warning"} />
              {vehicle.missingDocuments?.length ? <Badge label={`${vehicle.missingDocuments.length} document(s) missing`} tone="danger" /> : null}
              {vehicle.isOnline && String(sharingVehicle?._id) === String(vehicle._id) ? (
                <Badge label={live.error ? "Location off" : `${live.last ? `Live · ${relativeTime(live.last)}` : "Sharing location…"}${live.background ? " · background" : ""}`} tone={live.error ? "danger" : "info"} />
              ) : null}
            </View>
            {live.error && vehicle.isOnline ? <AppText variant="caption" color={palette.red[600]}>{live.error}</AppText> : null}
            {vehicle.isOnline && !live.error && !live.background ? (
              <AppText variant="caption" color={palette.amber[900]}>Keep this app open while driving — background tracking needs the installed app.</AppText>
            ) : null}
          </Card>
        )) : (
          <EmptyState icon={Ambulance} title="No ambulances yet" message="Add your vehicles and documents from Profile → Vehicles & documents." gradient={theme.gradient} />
        )}

        {(data.recentTrips ?? []).length ? (
          <>
            <SectionTitle>Recent trips</SectionTitle>
            {data.recentTrips.slice(0, 10).map((trip) => (
              <Card key={trip._id} style={styles.recent}>
                <View style={styles.flex}>
                  <AppText variant="small">{trip.patientName} · {trip.destination?.name ?? "Trip"}</AppText>
                  <AppText variant="caption" color={palette.slate[500]}>{relativeTime(trip.completedAt ?? trip.cancelledAt ?? trip.createdAt)}</AppText>
                </View>
                {trip.status === "completed" && trip.paymentMethod === "cod" && trip.paymentStatus !== "paid" ? (
                  <Button title="Cash received" icon={Banknote} size="sm" variant="secondary" fullWidth={false} loading={busy === `cash-${trip._id}`} onPress={() => tripAction(trip, "cash")} />
                ) : <Badge status={trip.status} />}
              </Card>
            ))}
          </>
        ) : null}
      </ScrollView>

      {starting ? (
        <StartSheet
          onClose={() => setStarting(null)}
          onSubmit={async (code) => {
            const result = await api.patch(`/ambulance-partner/trips/${starting._id}/start`, { code }, { token });
            setStarting(null);
            setMessage({ tone: "success", text: result.message });
            reload();
          }}
        />
      ) : null}
    </View>
  );
};

// Incoming request with a live countdown until the offer moves to the next ambulance.
const OfferCard = ({ offer, busy, onAct }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const secondsLeft = Math.max(0, Math.round((new Date(offer.offerExpiresAt).getTime() - now) / 1000));
  return (
    <Card style={styles.offer}>
      <View style={styles.row}>
        <Siren size={22} color={palette.red[600]} />
        <AppText variant="h3" style={styles.flex}>{offer.isEmergency ? "SOS request" : "Trip request"}</AppText>
        <Badge label={`${secondsLeft}s`} tone="danger" />
      </View>
      <AppText variant="small" color={palette.slate[700]}>{offer.pickup?.address || "Pickup point shared"}</AppText>
      {offer.destination?.name ? <AppText variant="caption" color={palette.slate[500]}>To {offer.destination.name}</AppText> : null}
      {offer.fare?.estimate != null ? <AppText variant="bodyStrong">Fare about {rupees(offer.fare.estimate)}</AppText> : null}
      <View style={styles.actions}>
        <Button title="Accept" icon={Check} gradient={roleThemes.ambulance_provider.gradient} fullWidth={false} loading={busy === `accept-${offer._id}`} onPress={() => onAct("accept")} style={styles.flex} />
        <Button title="Decline" icon={X} variant="secondary" fullWidth={false} loading={busy === `decline-${offer._id}`} onPress={() => onAct("decline")} />
      </View>
    </Card>
  );
};

const StartSheet = ({ onClose, onSubmit }) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (code.length !== 4) return setError("Enter the 4-digit pickup code from the patient.");
    setSaving(true);
    setError("");
    try {
      await onSubmit(code);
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
          <AppText variant="h2">Start trip</AppText>
          <PressableScale onPress={onClose} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></PressableScale>
        </View>
        <AppText variant="small" color={palette.slate[600]}>Ask the patient or family for the pickup code shown in their app.</AppText>
        <View style={styles.codeWrap}><OtpInput length={4} value={code} onChange={setCode} /></View>
        <Notice tone="error">{error}</Notice>
        <Button title="Start trip" icon={Play} gradient={roleThemes.ambulance_provider.gradient} loading={saving} onPress={submit} />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 130 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  offer: { borderColor: palette.red[200], borderWidth: 2, backgroundColor: palette.red[50] },
  tripCard: { borderColor: "#fecdd3", borderWidth: 1.5 },
  stop: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 10, borderRadius: radius.lg, backgroundColor: palette.slate[50] },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  vIcon: { width: 42, height: 42, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  recent: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  sheet: { flex: 1, padding: 16, gap: 16 },
  codeWrap: { paddingHorizontal: 40 },
  bold: { fontFamily: fonts.bold },
});

export default AmbulanceProviderScreen;
