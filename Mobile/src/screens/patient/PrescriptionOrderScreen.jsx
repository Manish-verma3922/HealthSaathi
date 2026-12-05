import { useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2, FileText, MapPin, ShoppingCart, Store, XCircle } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, LoadingState, ScreenHeader } from "@/components/ui";
import { LocationSheet } from "@/components/patient/LocationBar";
import { toCartItem, useCart } from "@/context/CartContext";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useApi } from "@/hooks/useApi";
import { gradients, palette, radius } from "@/theme";
import { rupees } from "@/utils/format";

// "1 tablet · 1-0-1 · 5 days · after food" (same as the website's prescriptionText.js).
const describeItem = (item) =>
  [item.dosage, item.frequency, item.durationDays && `${item.durationDays} day${item.durationDays === 1 ? "" : "s"}`, item.instructions]
    .filter(Boolean)
    .join(" · ");

// Order the medicines a Health Saathi doctor prescribed: pharmacies that stock them, best match first.
const PrescriptionOrderScreen = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { location } = useLocation();
  const { items: cartItems, replaceItems } = useCart();
  const [locationOpen, setLocationOpen] = useState(false);
  const query = location ? `?${coordsQuery(location)}` : "";
  const { data, error, loading, reload } = useApi(`/appointments/${id}/prescription/pharmacies${query}`);

  const items = data?.appointment?.ePrescription?.items ?? [];

  const choose = (option) => {
    const go = () => {
      replaceItems(option.matches.map(({ medicine }) => ({
        ...toCartItem({ ...medicine, pharmacy: option.pharmacy }),
        storeId: option.pharmacy._id,
        storeName: option.pharmacy.name,
        quantity: 1,
      })));
      const file = data.appointment.ePrescription.file;
      router.push(`/patient/checkout${file ? `?prescription=${file}` : ""}`);
    };
    if (cartItems.length) {
      Alert.alert("Replace your cart?", "Choosing this pharmacy replaces the medicines now in your cart.", [
        { text: "Cancel", style: "cancel" },
        { text: "Replace cart", onPress: go },
      ]);
    } else go();
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Order prescribed medicines"
        subtitle={data ? `Prescribed by ${data.appointment.doctor?.name}. Your prescription is attached automatically.` : "Finding pharmacies that stock your medicines…"}
        gradient={gradients.teal}
      />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <ScrollView contentContainerStyle={styles.content}>
          <Card>
            <View style={styles.rowGap}>
              <FileText size={18} color={palette.emerald[600]} />
              <AppText variant="h3">Prescription</AppText>
            </View>
            {items.map((item, index) => (
              <AppText key={`${item.name}-${index}`} variant="small" color={palette.slate[700]}>
                <AppText variant="label">{index + 1}. {item.name}</AppText>
                {describeItem(item) ? ` — ${describeItem(item)}` : ""}
              </AppText>
            ))}
          </Card>

          <View style={styles.locationRow}>
            <MapPin size={16} color={palette.blue[700]} />
            <AppText variant="small" color={palette.slate[700]} style={styles.flex} numberOfLines={2}>
              {location ? `Pharmacies near ${location.displayName || "your location"}` : "Set your location to see pharmacies that deliver to you."}
            </AppText>
            <Button title={location ? "Change" : "Set location"} size="sm" variant="secondary" fullWidth={false} onPress={() => setLocationOpen(true)} />
          </View>

          {data?.available === false ? (
            <EmptyState icon={MapPin} title="Not in your area yet" message="We do not deliver to this location yet. Try another location." gradient={gradients.amber} />
          ) : !data?.pharmacies?.length ? (
            <EmptyState icon={Store} title="No pharmacy has these right now" message="Download the prescription from My appointments and buy the medicines at any chemist." gradient={gradients.teal} />
          ) : data.pharmacies.map((option, index) => {
            const complete = option.missing.length === 0;
            return (
              <Card key={option.pharmacy._id} index={index} style={complete ? styles.complete : null}>
                <View style={styles.rowGap}>
                  <Store size={18} color={palette.blue[700]} />
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong">{option.pharmacy.name}</AppText>
                    <AppText variant="caption" color={palette.slate[500]}>
                      {option.pharmacy.address}{option.pharmacy.distance != null ? ` · ${option.pharmacy.distance} km away` : ""}
                    </AppText>
                  </View>
                </View>
                <Badge label={complete ? "All medicines available" : `${option.matches.length} of ${items.length} available`} tone={complete ? "success" : "warning"} />
                <View style={styles.lines}>
                  {option.matches.map(({ itemIndex, medicine, exact }) => (
                    <View key={medicine._id} style={styles.line}>
                      <CheckCircle2 size={16} color={palette.emerald[600]} />
                      <View style={styles.flex}>
                        <AppText variant="small"><AppText variant="label">{medicine.name}</AppText> · {medicine.brand}{medicine.packSize ? ` · ${medicine.packSize}` : ""}</AppText>
                        {!exact ? <AppText variant="caption" color={palette.amber[900]}>Closest match for “{items[itemIndex]?.name}”. Check with the pharmacist if unsure.</AppText> : null}
                      </View>
                      <AppText variant="label">{rupees(medicine.price)}</AppText>
                    </View>
                  ))}
                  {option.missing.map((itemIndex) => (
                    <View key={`missing-${itemIndex}`} style={styles.line}>
                      <XCircle size={16} color={palette.slate[400]} />
                      <AppText variant="small" color={palette.slate[500]} style={styles.flex}>{items[itemIndex]?.name} — not available here</AppText>
                    </View>
                  ))}
                </View>
                <View style={styles.footer}>
                  <AppText variant="small" color={palette.slate[600]}>One pack each · <AppText variant="label">{rupees(option.total)}</AppText></AppText>
                  <Button title="Add to cart & checkout" icon={ShoppingCart} size="sm" fullWidth={false} gradient={gradients.teal} onPress={() => choose(option)} />
                </View>
              </Card>
            );
          })}
        </ScrollView>
      )}
      <LocationSheet visible={locationOpen} onClose={() => setLocationOpen(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 60, gap: 14 },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 10 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  complete: { borderColor: "#bbf7d0" },
  lines: { gap: 8 },
  line: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: palette.slate[100], borderRadius: radius.sm },
});

export default PrescriptionOrderScreen;
