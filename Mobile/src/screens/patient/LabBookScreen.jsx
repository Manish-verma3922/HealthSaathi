import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Home, MapPin } from "lucide-react-native";
import { AppText, Button, Card, DateStrip, InfoRow, Notice, OptionChips, PressableScale, ScreenHeader, SectionTitle, SlotGrid, TextField } from "@/components/ui";
import { LocationSheet } from "@/components/patient/LocationBar";
import { api } from "@/api/client";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { usePayments } from "@/payments/PaymentContext";
import { gradients, palette, radius, shadows } from "@/theme";
import { istDate, rupees } from "@/utils/format";

const LabBookScreen = () => {
  const { testId, labId } = useLocalSearchParams();
  const router = useRouter();
  const { token } = useAuth();
  const { pay } = usePayments();
  const { location } = useLocation();
  const [date, setDate] = useState(istDate());
  const [slot, setSlot] = useState("");
  const [collectionType, setCollectionType] = useState("lab_visit");
  const [address, setAddress] = useState(location?.displayName || "");
  const [memberId, setMemberId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [shared, setShared] = useState("no");
  const [note, setNote] = useState("");
  const [locationOpen, setLocationOpen] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { data: testData } = useApi(`/lab-tests/${testId}?${coordsQuery(location)}`, { auth: false });
  const { data: slotData, loading: slotsLoading } = useApi(`/lab-bookings/labs/${labId}/slots?date=${date}`, { auth: false });
  const { data: family } = useApi("/family");
  const { data: config } = useApi("/payments/config", { auth: false });

  const option = testData?.labs?.find((item) => String(item.lab._id) === String(labId));
  const homeAvailable = Boolean(option?.homeCollection);
  // Base charge only; a per-km charge (if the lab sets one) is added by the server from your address.
  const homeCharge = slotData?.homeCollection?.baseCharge ?? 0;
  const perKm = slotData?.homeCollection?.perKmCharge ?? 0;
  const total = (option?.price ?? 0) + (collectionType === "home" ? homeCharge : 0);

  const submit = async () => {
    if (!slot) return setError("Choose a time slot.");
    if (collectionType === "home" && (!location || address.trim().length < 8)) return setError("Set your location and enter your full address for home collection.");
    setError("");
    setSubmitting(true);
    try {
      const result = await api.post("/lab-bookings", {
        labId,
        testIds: [testId],
        collectionType,
        scheduledAt: slot,
        ...(collectionType === "home" ? { address: address.trim(), latitude: location.latitude, longitude: location.longitude } : {}),
        memberId: memberId || undefined,
        paymentMethod,
        sharedWithDoctors: shared === "yes",
        patientNote: note.trim(),
      }, { token });
      if (result.checkout) {
        try {
          await pay({ kind: "lab", id: result.booking._id, checkout: result.checkout, token, description: testData?.test?.name ?? "Lab test" });
        } catch (paymentError) {
          Alert.alert("Payment pending", paymentError.message);
        }
      }
      Alert.alert("Booking sent", result.message ?? "The lab will confirm your booking shortly.");
      router.replace("/patient/lab-bookings");
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
    return undefined;
  };

  const members = family?.members ?? [];

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Book lab test" subtitle={[testData?.test?.name, option?.lab?.labName].filter(Boolean).join(" · ")} gradient={gradients.violet} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card index={0}>
          <SectionTitle>Sample collection</SectionTitle>
          <OptionChips
            options={[{ value: "lab_visit", label: "Visit the lab" }, ...(homeAvailable ? [{ value: "home", label: `Home collection${homeCharge ? ` (+${rupees(homeCharge)})` : ""}` }] : [])]}
            value={collectionType}
            onChange={setCollectionType}
          />
          {collectionType === "home" ? (
            <>
              <PressableScale onPress={() => setLocationOpen(true)} style={styles.locationRow} accessibilityLabel="Set collection location">
                <MapPin size={18} color={palette.violet[600]} />
                <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>{location ? location.label : "Set collection location"}</AppText>
              </PressableScale>
              <TextField label="Full address" icon={Home} multiline value={address} onChangeText={setAddress} placeholder="House / flat, street, landmark" />
            </>
          ) : option ? (
            <AppText variant="small" color={palette.slate[600]}>{[option.lab.labAddress, option.lab.city].filter(Boolean).join(", ")}</AppText>
          ) : null}
        </Card>

        <Card index={1}>
          <SectionTitle>Date & time</SectionTitle>
          <DateStrip value={date} onChange={(next) => { setDate(next); setSlot(""); }} />
          {slotsLoading ? <ActivityIndicator color={palette.violet[600]} /> : slotData?.slots?.length ? (
            <SlotGrid slots={slotData.slots} value={slot} onChange={setSlot} />
          ) : (
            <AppText variant="small" color={palette.slate[500]} align="center">The lab is closed on this day. Try another date.</AppText>
          )}
        </Card>

        <Card index={2}>
          {members.length ? (
            <OptionChips label="Test for" options={[{ value: "", label: "Myself" }, ...members.map((member) => ({ value: member._id, label: member.fullName }))]} value={memberId} onChange={setMemberId} />
          ) : null}
          <OptionChips label="Share report with my doctors?" options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} value={shared} onChange={setShared} />
          <OptionChips
            label="Payment"
            options={[{ value: "cod", label: "Pay at collection" }, ...(config?.methods?.online ? [{ value: "online", label: "Pay online now" }] : [])]}
            value={paymentMethod}
            onChange={setPaymentMethod}
          />
          <TextField label="Note for the lab (optional)" value={note} onChangeText={setNote} multiline />
        </Card>

        {option ? (
          <Card index={3}>
            <InfoRow label={testData?.test?.name ?? "Test"} value={rupees(option.price)} />
            {collectionType === "home" && homeCharge ? <InfoRow label="Home collection" value={`${rupees(homeCharge)}${perKm ? ` + ${rupees(perKm)}/km` : ""}`} /> : null}
            <InfoRow label="Total" value={rupees(total)} strong />
          </Card>
        ) : null}
        <Notice tone="error">{error}</Notice>
      </ScrollView>
      <View style={[styles.footer, shadows.lg]}>
        <Button title={paymentMethod === "online" ? `Pay ${rupees(total)} & book` : "Confirm booking"} gradient={gradients.violet} loading={submitting} disabled={!slot} onPress={submit} />
      </View>
      <LocationSheet visible={locationOpen} onClose={() => setLocationOpen(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 130 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: radius.lg, backgroundColor: palette.violet[50] },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 28, backgroundColor: palette.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
});

export default LabBookScreen;
