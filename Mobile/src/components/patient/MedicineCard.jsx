import { useState } from "react";
import { Alert, Image, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { FileText, Pill, Plus, Store } from "lucide-react-native";
import { AppText, Badge, Card, PressableScale, QuantityStepper } from "@/components/ui";
import { toCartItem, useCart } from "@/context/CartContext";
import { fonts, gradients, palette, radius } from "@/theme";
import { distanceLabel, idOf, rupees } from "@/utils/format";

// One medicine in a list: photo, pharmacy, price with discount, and add / quantity control.
const MedicineCard = ({ medicine, onPress, index }) => {
  const { addItem, quantityOf, setQuantity } = useCart();
  const [imageFailed, setImageFailed] = useState(false);
  const id = idOf(medicine);
  const quantity = quantityOf(id);
  const inStock = (medicine.stockQuantity ?? 0) > 0;
  const discount = medicine.originalPrice > medicine.price
    ? Math.round(((medicine.originalPrice - medicine.price) / medicine.originalPrice) * 100)
    : 0;

  const add = () => {
    const problem = addItem(toCartItem(medicine));
    if (problem) Alert.alert("Can't add to cart", problem);
  };

  return (
    <Card onPress={onPress} index={index} accessibilityLabel={`${medicine.name}, ${rupees(medicine.price)}`} style={styles.card}>
      <View style={styles.row}>
        {medicine.image && !imageFailed ? (
          <Image source={{ uri: medicine.image }} style={styles.image} onError={() => setImageFailed(true)} accessibilityIgnoresInvertColors />
        ) : (
          <LinearGradient colors={gradients.teal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.image}>
            <Pill size={26} color={palette.white} />
          </LinearGradient>
        )}
        <View style={styles.body}>
          <AppText variant="bodyStrong" numberOfLines={2}>{medicine.name}</AppText>
          <AppText variant="caption" color={palette.slate[500]} numberOfLines={1}>
            {[medicine.brand, medicine.packSize].filter(Boolean).join(" · ")}
          </AppText>
          {medicine.pharmacy?.name ? (
            <View style={styles.store}>
              <Store size={12} color={palette.slate[400]} />
              <AppText variant="caption" color={palette.slate[500]} numberOfLines={1} style={styles.flex}>
                {medicine.pharmacy.name}{medicine.distance != null ? ` · ${distanceLabel(medicine.distance)}` : ""}
              </AppText>
            </View>
          ) : null}
          {medicine.prescriptionRequired ? <Badge label="Prescription needed" tone="warning" icon={FileText} /> : null}
        </View>
      </View>
      <View style={styles.footer}>
        <View style={styles.prices}>
          <AppText style={styles.price}>{rupees(medicine.price)}</AppText>
          {discount ? (
            <>
              <AppText style={styles.mrp}>{rupees(medicine.originalPrice)}</AppText>
              <AppText style={styles.off}>{discount}% off</AppText>
            </>
          ) : null}
        </View>
        {!inStock ? (
          <Badge label="Out of stock" tone="neutral" />
        ) : quantity ? (
          <QuantityStepper small value={quantity} max={Math.min(20, medicine.stockQuantity)} onChange={(next) => setQuantity(id, next)} />
        ) : (
          <PressableScale onPress={add} accessibilityLabel={`Add ${medicine.name} to cart`} style={styles.addBtn}>
            <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.addFill}>
              <Plus size={15} color={palette.white} strokeWidth={2.8} />
              <AppText style={styles.addText}>Add</AppText>
            </LinearGradient>
          </PressableScale>
        )}
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: { marginHorizontal: 16 },
  row: { flexDirection: "row", gap: 12 },
  image: { width: 72, height: 72, borderRadius: radius.lg, backgroundColor: palette.slate[100], alignItems: "center", justifyContent: "center" },
  body: { flex: 1, gap: 4 },
  store: { flexDirection: "row", alignItems: "center", gap: 4 },
  flex: { flex: 1 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  prices: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  price: { fontFamily: fonts.extrabold, fontSize: 18, color: palette.slate[900] },
  mrp: { fontFamily: fonts.medium, fontSize: 13, color: palette.slate[400], textDecorationLine: "line-through" },
  off: { fontFamily: fonts.bold, fontSize: 12, color: palette.emerald[600] },
  addBtn: { borderRadius: radius.full, overflow: "hidden" },
  addFill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 16, paddingVertical: 8 },
  addText: { fontFamily: fonts.bold, fontSize: 13, color: palette.white },
});

export default MedicineCard;
