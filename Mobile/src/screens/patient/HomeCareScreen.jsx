import { useState } from "react";
import { Alert, Linking, Modal, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HeartHandshake, MapPin, Phone, Receipt, Star, X } from "lucide-react-native";
import { AppText, Badge, Button, Card, DateTimeField, EmptyState, LoadingState, Notice, PressableScale, QuantityStepper, ScreenHeader, SectionTitle, TextField } from "@/components/ui";
import { LocationSheet } from "@/components/patient/LocationBar";
import PersonChips from "@/components/patient/PersonChips";
import ReviewCard from "@/components/patient/ReviewCard";
import { openProtectedFile } from "@/utils/files";
import { homeCareHasReceipt } from "@/utils/receipts";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useLocation } from "@/context/LocationContext";
import { useApi } from "@/hooks/useApi";
import { gradients, palette } from "@/theme";
import { formatDateTime, rupees, titleCase } from "@/utils/format";

const STATUS = { requested: ["Request received", "warning"], confirmed: ["Confirmed", "info"], assigned: ["Caregiver assigned", "success"], completed: ["Completed", "neutral"], cancelled: ["Cancelled", "danger"] };
const tomorrowAt10 = () => {
  const date = new Date(Date.now() + 86_400_000);
  date.setHours(10, 0, 0, 0);
  return date;
};

// Nursing, injections, dressing, physiotherapy and elder care at home.
const HomeCareScreen = () => {
  const { token } = useAuth();
  const { location } = useLocation();
  const { data: catalogue, loading } = useApi("/home-care/services", { auth: false });
  const { data: mine, refreshing, refresh, reload } = useApi("/home-care/bookings");
  const [chosen, setChosen] = useState(null);
  const [form, setForm] = useState({ sessions: 1, scheduledAt: tomorrowAt10(), address: "", notes: "", memberId: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [earliest] = useState(() => new Date(Date.now() + 2 * 3600_000));
  const services = catalogue?.services ?? [];
  const bookings = mine?.bookings ?? [];

  const open = (service) => {
    setChosen(service);
    setError("");
    setForm((prev) => ({ ...prev, address: prev.address || location?.label || "" }));
  };

  const book = async () => {
    if (!location) return setError("Set the visit location first.");
    setBusy(true);
    setError("");
    try {
      const result = await api.post("/home-care/bookings", {
        serviceId: chosen._id, sessions: form.sessions, scheduledAt: form.scheduledAt.toISOString(), address: form.address,
        notes: form.notes, latitude: location.latitude, longitude: location.longitude, ...(form.memberId && { memberId: form.memberId }),
      }, { token });
      setChosen(null);
      Alert.alert("Request sent", result.message);
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const cancel = (booking) => api.patch(`/home-care/bookings/${booking._id}/cancel`, undefined, { token }).then(reload).catch((err) => Alert.alert("Could not cancel", err.message));

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Home care" subtitle="Nurse & physio at your home" gradient={gradients.rose} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.pink[600]} />}>
        {loading ? <LoadingState rows={3} /> : services.length ? services.map((service, index) => (
          <Card key={service._id} index={index}>
            <View style={styles.row}>
              <Badge label={titleCase(service.category.replace("_", " "))} tone="info" />
              {service.reviews ? <Badge label={`${Number(service.rating).toFixed(1)} ★ (${service.reviews})`} tone="warning" icon={Star} /> : null}
            </View>
            <AppText variant="h3">{service.name}</AppText>
            <AppText variant="small" color={palette.slate[600]}>{service.description}</AppText>
            <View style={styles.row}>
              <AppText variant="bodyStrong" style={styles.flex}>{`${rupees(service.price)} / visit`}</AppText>
              <Button title="Book" size="sm" fullWidth={false} gradient={gradients.rose} onPress={() => open(service)} accessibilityLabel={`Book ${service.name}`} />
            </View>
          </Card>
        )) : <EmptyState icon={HeartHandshake} title="Coming soon" message="Home care services will appear here soon." gradient={gradients.rose} />}

        {bookings.length ? <SectionTitle>My bookings</SectionTitle> : null}
        {bookings.map((booking, index) => (
          <Card key={booking._id} index={index}>
            <View style={styles.row}>
              <AppText variant="bodyStrong" style={styles.flex}>{`${booking.serviceName} × ${booking.sessions}`}</AppText>
              <Badge label={STATUS[booking.status][0]} tone={STATUS[booking.status][1]} />
            </View>
            <AppText variant="caption" color={palette.slate[500]}>{`${formatDateTime(booking.scheduledAt)} · ${rupees(booking.total)}`}</AppText>
            {booking.caregiver?.name ? (
              <PressableScale onPress={() => Linking.openURL(`tel:${booking.caregiver.phone}`)} style={styles.row} accessibilityLabel={`Call ${booking.caregiver.name}`}>
                <Phone size={14} color={palette.emerald[700]} /><AppText variant="small" color={palette.emerald[700]}>{`${booking.caregiver.name} · ${booking.caregiver.phone}`}</AppText>
              </PressableScale>
            ) : null}
            {["requested", "confirmed", "assigned"].includes(booking.status) ? <Button title="Cancel booking" variant="ghost" size="sm" onPress={() => cancel(booking)} /> : null}
            {homeCareHasReceipt(booking) ? (
              <Button title="Download receipt" icon={Receipt} variant="secondary" size="sm" onPress={() => openProtectedFile(`/home-care/bookings/${booking._id}/receipt`, token, `home-care-receipt-${booking._id}.pdf`).catch((err) => Alert.alert("Could not open the receipt", err.message))} />
            ) : null}
            {booking.status === "completed" ? <ReviewCard targetType="home_care" target={booking.service} title={`How was your ${booking.serviceName}?`} /> : null}
          </Card>
        ))}
      </ScrollView>

      <Modal visible={Boolean(chosen)} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setChosen(null)}>
        {chosen ? (
          <SafeAreaView style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <AppText variant="h2" style={styles.flex}>{chosen.name}</AppText>
              <PressableScale onPress={() => setChosen(null)} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></PressableScale>
            </View>
            <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
              <DateTimeField label="First visit" value={form.scheduledAt} onChange={(value) => setForm({ ...form, scheduledAt: value })} minimumDate={earliest} />
              <View style={styles.row}>
                <AppText variant="label" style={styles.flex}>Number of visits</AppText>
                <QuantityStepper value={form.sessions} max={30} onChange={(value) => setForm({ ...form, sessions: Math.max(1, value) })} />
              </View>
              {location ? (
                <TextField label="Address" value={form.address} onChangeText={(value) => setForm({ ...form, address: value })} multiline />
              ) : (
                <Button title="Set visit location" icon={MapPin} variant="secondary" onPress={() => setLocationOpen(true)} />
              )}
              <TextField label="What does the patient need? (optional)" value={form.notes} onChangeText={(value) => setForm({ ...form, notes: value })} multiline />
              <PersonChips value={form.memberId} onChange={(value) => setForm({ ...form, memberId: value })} />
              <AppText variant="bodyStrong">{`Total ${rupees(chosen.price * form.sessions)} · pay the caregiver after each visit`}</AppText>
              <Notice tone="error">{error}</Notice>
              <Button title="Request booking" icon={HeartHandshake} gradient={gradients.rose} loading={busy} onPress={book} />
            </ScrollView>
          </SafeAreaView>
        ) : null}
      </Modal>
      <LocationSheet visible={locationOpen} onClose={() => setLocationOpen(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  sheet: { flex: 1, backgroundColor: palette.slate[50] },
  sheetHeader: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  sheetBody: { padding: 16, gap: 14, paddingBottom: 60 },
});

export default HomeCareScreen;
