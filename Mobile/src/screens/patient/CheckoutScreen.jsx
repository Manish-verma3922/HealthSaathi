import { useCallback, useEffect, useState } from "react";
import CheckoutSavings from "@/components/checkout/CheckoutSavings";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Banknote, Camera, CheckCircle2, CreditCard, FileUp, Hash, Home, LocateFixed, MapPin, TrainFront } from "lucide-react-native";
import {
  AppText, Button, Card, DateTimeField, InfoRow, Notice, OptionChips, PressableScale, ScreenHeader, SectionTitle, TextField,
} from "@/components/ui";
import { LocationSheet } from "@/components/patient/LocationBar";
import { api } from "@/api/client";
import { useCart } from "@/context/CartContext";
import { useLocation } from "@/context/LocationContext";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { usePayments } from "@/payments/PaymentContext";
import { fonts, gradients, palette, radius, shadows } from "@/theme";
import { rupees } from "@/utils/format";
import { pickDocument, takePhoto } from "@/utils/files";

// Same timing rule as the website: packing + reaching the station, plus time to find the patient.
const STATION_BUFFER_MINUTES = 15;
const stationPrepMinutes = (distanceKm) => 35 + Math.ceil((distanceKm ?? 3) * 4);

const CheckoutScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const { items, subtotal, clearCart, needsPrescription, storeId, storeName } = useCart();
  const { location } = useLocation();
  const { pay } = usePayments();
  const { data: config } = useApi("/payments/config", { auth: false });
  const { data: family } = useApi("/family");
  // The cart's pharmacy and its railway station, for station handover.
  const { data: pharmacyList } = useApi(storeId ? "/pharmacies" : null, { auth: false });
  const { data: stationList } = useApi(storeId ? "/pilot-stations" : null, { auth: false });
  const pharmacy = pharmacyList?.pharmacies?.find((item) => item._id === storeId) ?? null;
  const station = pharmacy?.stationId ? stationList?.stations?.find((item) => item.stationId === pharmacy.stationId) ?? null : null;

  const [deliveryMode, setDeliveryMode] = useState("address");
  const [trainNumber, setTrainNumber] = useState("");
  const [coachNumber, setCoachNumber] = useState("");
  const [trainArrival, setTrainArrival] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const stationMinutes = stationPrepMinutes(pharmacy?.stationDistance);
  const minutesUntilArrival = trainArrival ? Math.floor((trainArrival.getTime() - now) / 60_000) : null;
  const stationHasTime = minutesUntilArrival !== null && minutesUntilArrival >= stationMinutes + STATION_BUFFER_MINUTES;

  // Until the user types, the address follows the chosen location's full name.
  const [typedAddress, setAddress] = useState(null);
  const address = typedAddress ?? location?.displayName ?? "";
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [memberId, setMemberId] = useState("");
  const [uploadedPrescription, setPrescription] = useState(null);
  // A prescription from a Health Saathi doctor arrives as ?prescription=<id> and is attached automatically.
  const { prescription: prescriptionParam } = useLocalSearchParams();
  const { data: savedPrescriptions } = useApi(prescriptionParam ? "/prescriptions" : null);
  const doctorPrescription = (savedPrescriptions?.prescriptions ?? []).find((item) => item._id === prescriptionParam);
  const prescription = uploadedPrescription ?? (doctorPrescription && doctorPrescription.usable !== false ? doctorPrescription : null);
  const [uploading, setUploading] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const delivery = config?.delivery;
  const fee = !delivery?.fee ? 0 : delivery.freeAbove > 0 && subtotal >= delivery.freeAbove ? 0 : delivery.fee;
  const [savings, setSavings] = useState({ couponCode: "", discount: 0, useWallet: false, walletUsed: 0 });
  const onSavingsChange = useCallback((next) => setSavings(next), []);
  const total = Math.max(0, Math.round((subtotal + fee - savings.discount - savings.walletUsed) * 100) / 100);
  const onlineEnabled = Boolean(config?.methods?.online);
  const members = family?.members ?? [];

  const upload = async (source) => {
    setError("");
    try {
      const file = source === "camera" ? await takePhoto() : await pickDocument();
      if (!file) return;
      setUploading(true);
      const result = await api.post("/prescriptions", file, { token });
      setPrescription(result.prescription);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  // The first thing stopping the order, or "" when it is ready.
  const deliveryBlocker = () => {
    if (deliveryMode === "address") {
      if (!location) return "Choose your delivery location first.";
      if (address.trim().length < 8) return "Enter your full delivery address (house, street, landmark).";
      return "";
    }
    if (!station) return "This pharmacy does not offer station handover.";
    if (!trainNumber.trim()) return "Enter your train number.";
    if (!coachNumber.trim()) return "Enter your coach number.";
    if (!trainArrival) return "Choose when your train reaches the station.";
    if (minutesUntilArrival <= 0) return "The arrival time must be in the future.";
    if (!stationHasTime) return `Station handover needs about ${stationMinutes + STATION_BUFFER_MINUTES} minutes. Choose home delivery or a later train.`;
    return "";
  };

  const placeOrder = async () => {
    const blocker = deliveryBlocker();
    if (blocker) return setError(blocker);
    if (needsPrescription && !prescription) return setError("Upload your prescription to order prescription medicines.");
    setError("");
    setSubmitting(true);
    try {
      const { order, checkout } = await api.post("/orders", {
        items: items.map((item) => ({ medicineId: item.id, quantity: item.quantity })),
        delivery: deliveryMode === "address"
          ? { mode: "address", address: address.trim(), latitude: location.latitude, longitude: location.longitude }
          : {
            mode: "station",
            stationId: station.stationId,
            trainNumber: trainNumber.trim(),
            coachNumber: coachNumber.trim(),
            trainArrival: trainArrival.toISOString(),
          },
        paymentMethod,
        ...(savings.couponCode && { couponCode: savings.couponCode }),
        ...(savings.useWallet && { useWallet: true }),
        ...(memberId && { memberId }),
        ...(needsPrescription && prescription && { prescriptionId: prescription._id }),
      }, { token });
      // The order now holds its stock, so the cart is done either way.
      clearCart();
      if (checkout) {
        try {
          await pay({ kind: "order", id: order._id, checkout, token, description: "Medicine order", dismissMessage: "Payment not completed. You can pay from My Orders within 30 minutes." });
        } catch (paymentError) {
          Alert.alert("Payment pending", paymentError.message);
        }
      }
      router.replace(`/patient/orders/${order._id}?placed=1`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
    return undefined;
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Checkout" subtitle={storeName} gradient={gradients.teal} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card index={0}>
          <SectionTitle>Delivery</SectionTitle>
          <PayOption icon={Home} title="Home delivery" subtitle="To your address" selected={deliveryMode === "address"} onPress={() => setDeliveryMode("address")} />
          <PayOption
            icon={TrainFront}
            title="Railway station handover"
            subtitle={station ? `At ${station.name}` : "Not offered by this pharmacy"}
            selected={deliveryMode === "station"}
            disabled={!station}
            onPress={() => setDeliveryMode("station")}
          />
        </Card>

        {deliveryMode === "address" ? (
          <Card index={1}>
            <SectionTitle>Deliver to</SectionTitle>
            <PressableScale onPress={() => setLocationOpen(true)} style={styles.locationRow} accessibilityLabel="Change delivery location">
              <View style={styles.locIcon}><MapPin size={18} color={palette.indigo[600]} /></View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={1}>{location ? location.label : "Choose delivery location"}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{location ? "Tap to change" : "Use GPS or search your area"}</AppText>
              </View>
              <LocateFixed size={18} color={palette.slate[400]} />
            </PressableScale>
            <TextField label="Full address" icon={Home} multiline value={address} onChangeText={setAddress} placeholder="House / flat, street, landmark" />
          </Card>
        ) : (
          <Card index={1}>
            <SectionTitle>Train details</SectionTitle>
            <AppText variant="small" color={palette.slate[600]}>
              A rider from {pharmacy?.name ?? storeName} meets you on the platform at <AppText variant="small" style={styles.bold}>{station?.name}</AppText> (not inside the coach).
            </AppText>
            <TextField label="Train number" icon={TrainFront} keyboardType="number-pad" value={trainNumber} onChangeText={setTrainNumber} placeholder="e.g. 15017" maxLength={20} />
            <TextField label="Coach number" icon={Hash} autoCapitalize="characters" value={coachNumber} onChangeText={setCoachNumber} placeholder="e.g. S1" maxLength={20} />
            <DateTimeField label="When does your train reach the station?" value={trainArrival} onChange={setTrainArrival} />
            <Notice tone={minutesUntilArrival === null ? "info" : stationHasTime ? "success" : "error"}>
              {`Packing and reaching the station takes about ${stationMinutes} minutes, plus ${STATION_BUFFER_MINUTES} minutes to find you.${
                minutesUntilArrival === null ? "" : stationHasTime ? " There is enough time." : " There is not enough time for this train."}`}
            </Notice>
          </Card>
        )}

        {members.length ? (
          <Card index={2}>
            <SectionTitle>Order for</SectionTitle>
            <OptionChips
              options={[{ value: "", label: "Myself" }, ...members.map((member) => ({ value: member._id, label: member.fullName }))]}
              value={memberId}
              onChange={setMemberId}
            />
          </Card>
        ) : null}

        {needsPrescription ? (
          <Card index={3}>
            <SectionTitle>Prescription</SectionTitle>
            {prescription ? (
              <View style={styles.uploaded}>
                <CheckCircle2 size={18} color={palette.emerald[600]} />
                <AppText variant="small" color={palette.emerald[700]} style={styles.flex} numberOfLines={1}>{prescription.fileName || "Prescription uploaded"}</AppText>
              </View>
            ) : (
              <AppText variant="small" color={palette.slate[600]}>Some medicines need a doctor&apos;s prescription. Upload a PDF or photo (max 5 MB).</AppText>
            )}
            <View style={styles.twoBtns}>
              <Button title="Upload file" icon={FileUp} variant="secondary" size="sm" loading={uploading} onPress={() => upload("file")} style={styles.flex} />
              <Button title="Take photo" icon={Camera} variant="secondary" size="sm" disabled={uploading} onPress={() => upload("camera")} style={styles.flex} />
            </View>
          </Card>
        ) : null}

        <Card index={4}>
          <SectionTitle>Payment</SectionTitle>
          <PayOption icon={Banknote} title="Cash on delivery" subtitle="Pay the rider when your order arrives" selected={paymentMethod === "cod"} onPress={() => setPaymentMethod("cod")} />
          <PayOption
            icon={CreditCard}
            title="Pay online"
            subtitle={onlineEnabled ? "UPI, cards, net banking (Razorpay)" : "Not available right now"}
            selected={paymentMethod === "online"}
            disabled={!onlineEnabled}
            onPress={() => setPaymentMethod("online")}
          />
        </Card>

        <CheckoutSavings index={5} token={token} subtotal={subtotal} payable={subtotal + fee} onChange={onSavingsChange} />

        <Card index={6}>
          <SectionTitle>Bill</SectionTitle>
          {items.map((item) => <InfoRow key={item.id} label={`${item.name} × ${item.quantity}`} value={rupees(item.price * item.quantity)} />)}
          <InfoRow label="Delivery" value={fee ? rupees(fee) : "Free"} />
          {savings.discount > 0 ? <InfoRow label={`Coupon ${savings.couponCode}`} value={`−${rupees(savings.discount)}`} /> : null}
          {savings.walletUsed > 0 ? <InfoRow label="Wallet" value={`−${rupees(savings.walletUsed)}`} /> : null}
          <View style={styles.divider} />
          <InfoRow label="Total" value={rupees(total)} strong />
        </Card>
        <Notice tone="error">{error}</Notice>
      </ScrollView>
      <View style={[styles.footer, shadows.lg]}>
        <Button
          title={paymentMethod === "online" && total > 0 ? `Pay ${rupees(total)}` : `Place order · ${rupees(total)}`}
          gradient={gradients.teal}
          loading={submitting}
          disabled={!items.length}
          onPress={placeOrder}
        />
      </View>
      <LocationSheet visible={locationOpen} onClose={() => setLocationOpen(false)} />
    </View>
  );
};

const PayOption = ({ icon: Icon, title, subtitle, selected, disabled, onPress }) => (
  <PressableScale
    haptic="selection"
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="radio"
    accessibilityState={{ selected, disabled }}
    style={[styles.payOption, selected && styles.payOn, disabled && styles.payOff]}
  >
    <Icon size={20} color={selected ? palette.indigo[600] : palette.slate[500]} />
    <View style={styles.flex}>
      <AppText variant="bodyStrong">{title}</AppText>
      <AppText variant="caption" color={palette.slate[500]}>{subtitle}</AppText>
    </View>
    <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
  </PressableScale>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 130 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: palette.indigo[50] },
  locIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: palette.white, alignItems: "center", justifyContent: "center" },
  uploaded: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: radius.md, backgroundColor: palette.emerald[50] },
  twoBtns: { flexDirection: "row", gap: 10 },
  payOption: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1.5, borderColor: palette.slate[200] },
  payOn: { borderColor: palette.indigo[500], backgroundColor: palette.indigo[50] },
  payOff: { opacity: 0.5 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: palette.slate[300], alignItems: "center", justifyContent: "center" },
  radioOn: { borderColor: palette.indigo[600] },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: palette.indigo[600] },
  divider: { height: 1, backgroundColor: palette.slate[100] },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 28, backgroundColor: palette.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  bold: { fontFamily: fonts.bold },
});

export default CheckoutScreen;
