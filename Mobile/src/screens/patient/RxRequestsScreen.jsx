import { useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Camera, CheckCircle2, FileUp, MapPin, ScrollText, Send } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, InfoRow, Notice, OptionChips, PressableScale, ScreenHeader, SectionTitle, TextField } from "@/components/ui";
import { LocationSheet } from "@/components/patient/LocationBar";
import PersonChips from "@/components/patient/PersonChips";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { toCartItem, useCart } from "@/context/CartContext";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useApi } from "@/hooks/useApi";
import { gradients, palette, radius } from "@/theme";
import { formatDateTime, rupees } from "@/utils/format";
import { pickDocument, takePhoto } from "@/utils/files";

const STATUS = {
  requested: ["Waiting for pharmacy", "warning"], quoted: ["Price list ready", "success"], declined: ["Could not fill", "danger"],
  accepted: ["Accepted", "info"], cancelled: ["Cancelled", "neutral"], expired: ["Expired", "neutral"],
};

// Send a prescription photo; the pharmacist makes the cart and sends a price list to accept.
const RxRequestsScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const { replaceItems } = useCart();
  const { location } = useLocation();
  const { data, refreshing, refresh, reload } = useApi("/rx-requests");
  const { data: nearby } = useApi(location ? `/pharmacies?${coordsQuery(location)}` : null, { auth: false });
  const [file, setFile] = useState(null);
  const [pharmacyId, setPharmacyId] = useState("");
  const [note, setNote] = useState("");
  const [memberId, setMemberId] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ tone: "info", text: "" });
  const [locationOpen, setLocationOpen] = useState(false);
  const pharmacies = nearby?.pharmacies ?? [];

  const choose = async (picker) => {
    try {
      const picked = await picker();
      if (picked) setFile(picked);
    } catch (err) {
      Alert.alert("Could not use this file", err.message);
    }
  };

  const send = async () => {
    if (!file || !pharmacyId) return setNotice({ tone: "error", text: "Add the prescription and choose a pharmacy." });
    setBusy(true);
    setNotice({ tone: "info", text: "" });
    try {
      const { prescription } = await api.post("/prescriptions", file, { token });
      const result = await api.post("/rx-requests", { pharmacyId, prescriptionId: prescription._id, note, ...(memberId && { memberId }) }, { token });
      setNotice({ tone: "success", text: result.message });
      setFile(null);
      setNote("");
      reload();
    } catch (err) {
      setNotice({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const accept = async (request) => {
    try {
      const result = await api.post(`/rx-requests/${request._id}/accept`, undefined, { token });
      replaceItems(result.cart.map((medicine) => ({ ...toCartItem(medicine), quantity: medicine.quantity })));
      router.push("/patient/checkout");
    } catch (err) {
      Alert.alert("Could not accept", err.message);
    }
  };

  const cancel = (request) => api.patch(`/rx-requests/${request._id}/cancel`, undefined, { token }).then(reload).catch((err) => Alert.alert("Could not cancel", err.message));
  const requests = data?.requests ?? [];

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Order with prescription" subtitle="The pharmacist makes your cart" gradient={gradients.teal} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.emerald[600]} />}>
        <Card index={0}>
          <SectionTitle>Send a prescription</SectionTitle>
          {file ? (
            <View style={styles.file}><FileUp size={18} color={palette.emerald[700]} /><AppText variant="bodyStrong" color={palette.emerald[700]} style={styles.flex} numberOfLines={1}>{file.fileName}</AppText></View>
          ) : (
            <View style={styles.row}>
              <Button title="Take photo" icon={Camera} variant="secondary" size="sm" fullWidth={false} onPress={() => choose(takePhoto)} />
              <Button title="Choose file" icon={FileUp} variant="secondary" size="sm" fullWidth={false} onPress={() => choose(pickDocument)} />
            </View>
          )}
          {location ? (
            pharmacies.length ? (
              <OptionChips label="Pharmacy" options={pharmacies.slice(0, 8).map((pharmacy) => ({ value: pharmacy._id, label: pharmacy.distance != null ? `${pharmacy.name} · ${pharmacy.distance} km` : pharmacy.name }))} value={pharmacyId} onChange={setPharmacyId} />
            ) : <AppText variant="small" color={palette.slate[500]}>No pharmacies deliver here yet.</AppText>
          ) : (
            <PressableScale onPress={() => setLocationOpen(true)} style={styles.location} accessibilityLabel="Set your location">
              <MapPin size={16} color={palette.indigo[600]} /><AppText variant="small" color={palette.indigo[700]}>Set your location to see pharmacies</AppText>
            </PressableScale>
          )}
          <TextField label="Note for the pharmacist (optional)" value={note} onChangeText={setNote} placeholder="e.g. 1 month supply" />
          <PersonChips value={memberId} onChange={setMemberId} />
          <Notice tone={notice.tone}>{notice.text}</Notice>
          <Button title="Send to pharmacy" icon={Send} gradient={gradients.teal} loading={busy} onPress={send} />
        </Card>

        <SectionTitle>Your requests</SectionTitle>
        {requests.length ? requests.map((request, index) => (
          <Card key={request._id} index={index + 1}>
            <View style={styles.row}>
              <AppText variant="bodyStrong" style={styles.flex}>{request.pharmacy?.name}</AppText>
              <Badge label={STATUS[request.status]?.[0] ?? request.status} tone={STATUS[request.status]?.[1]} />
            </View>
            <AppText variant="caption" color={palette.slate[500]}>{`Sent ${formatDateTime(request.createdAt)}`}</AppText>
            {request.items.map((item) => <InfoRow key={item.medicine} label={`${item.name} × ${item.quantity}`} value={rupees(item.unitPrice * item.quantity)} />)}
            {request.items.length ? <InfoRow label="Total" value={rupees(request.total)} strong /> : null}
            {request.storeNote ? <AppText variant="small" color={palette.slate[600]}>{`Pharmacist: ${request.storeNote}`}</AppText> : null}
            {request.status === "quoted" ? <Button title="Accept & checkout" icon={CheckCircle2} gradient={gradients.teal} onPress={() => accept(request)} /> : null}
            {["requested", "quoted"].includes(request.status) ? <Button title="Cancel request" variant="ghost" size="sm" onPress={() => cancel(request)} /> : null}
          </Card>
        )) : <EmptyState icon={ScrollText} title="No requests yet" message="Send a photo of your prescription and get the price list from a nearby pharmacy." gradient={gradients.teal} />}
      </ScrollView>
      <LocationSheet visible={locationOpen} onClose={() => setLocationOpen(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  file: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: palette.emerald[50] },
  location: { flexDirection: "row", alignItems: "center", gap: 6, padding: 12, borderRadius: radius.md, backgroundColor: palette.indigo[50] },
});

export default RxRequestsScreen;
