import { useState } from "react";
import { Alert, Image, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FileText, MapPin, Pill, ShieldCheck, ShoppingBag, Store } from "lucide-react-native";
import { AppText, Badge, Button, Card, ErrorState, Float, LoadingState, QuantityStepper, ScreenHeader } from "@/components/ui";
import { toCartItem, useCart } from "@/context/CartContext";
import { CheaperOptions } from "@/components/patient/CheaperOptions";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useApi } from "@/hooks/useApi";
import { fonts, gradients, palette, radius, shadows } from "@/theme";
import { distanceLabel, rupees } from "@/utils/format";

const MedicineDetailScreen = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { location } = useLocation();
  const { addItem, quantityOf, setQuantity, itemCount } = useCart();
  const [imageFailed, setImageFailed] = useState(false);
  const { data, error, loading, reload } = useApi(`/medicines/${id}?${coordsQuery(location)}`, { auth: false });
  const medicine = data?.medicine;

  if (loading) return <View style={styles.flex}><ScreenHeader title="Medicine" gradient={gradients.teal} /><LoadingState rows={3} /></View>;
  if (error || !medicine) return <View style={styles.flex}><ScreenHeader title="Medicine" gradient={gradients.teal} /><ErrorState message={error} onRetry={reload} /></View>;

  const quantity = quantityOf(String(medicine._id));
  const inStock = medicine.stockQuantity > 0;
  const discount = medicine.originalPrice > medicine.price ? Math.round(((medicine.originalPrice - medicine.price) / medicine.originalPrice) * 100) : 0;

  const add = () => {
    const problem = addItem(toCartItem(medicine));
    if (problem) Alert.alert("Can't add to cart", problem);
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader title={medicine.name} subtitle={medicine.brand} gradient={gradients.teal} />
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View entering={FadeInDown.duration(500)} style={[styles.hero, shadows.md]}>
          <Float distance={6}>
            {medicine.image && !imageFailed ? (
              <Image source={{ uri: medicine.image }} style={styles.image} resizeMode="contain" onError={() => setImageFailed(true)} accessibilityIgnoresInvertColors />
            ) : (
              <LinearGradient colors={gradients.teal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.image}>
                <Pill size={56} color={palette.white} />
              </LinearGradient>
            )}
          </Float>
        </Animated.View>

        <Card index={1}>
          <View style={styles.badges}>
            <Badge label={medicine.category} tone="info" />
            {medicine.prescriptionRequired ? <Badge label="Prescription needed" tone="warning" icon={FileText} /> : null}
            <Badge label={inStock ? `${medicine.stockQuantity} in stock` : "Out of stock"} tone={inStock ? "success" : "neutral"} />
          </View>
          <AppText variant="h2">{medicine.name}</AppText>
          <AppText variant="small" color={palette.slate[500]}>{[medicine.brand, medicine.packSize].filter(Boolean).join(" · ")}</AppText>
          <View style={styles.prices}>
            <AppText style={styles.price}>{rupees(medicine.price)}</AppText>
            {discount ? <AppText style={styles.mrp}>{rupees(medicine.originalPrice)}</AppText> : null}
            {discount ? <Badge label={`${discount}% off`} tone="success" /> : null}
          </View>
          {medicine.description ? <AppText variant="body" color={palette.slate[700]}>{medicine.description}</AppText> : null}
        </Card>

        {medicine.pharmacy ? (
          <Card index={2}>
            <View style={styles.storeRow}>
              <View style={styles.storeIcon}><Store size={20} color={palette.emerald[600]} /></View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{medicine.pharmacy.name}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{[medicine.pharmacy.address, medicine.pharmacy.city].filter(Boolean).join(", ")}</AppText>
              </View>
            </View>
            {medicine.distance != null ? (
              <View style={styles.storeRow}><MapPin size={14} color={palette.slate[400]} /><AppText variant="caption" color={palette.slate[500]}>{distanceLabel(medicine.distance)}</AppText></View>
            ) : null}
            <View style={styles.storeRow}><ShieldCheck size={14} color={palette.emerald[600]} /><AppText variant="caption" color={palette.emerald[700]}>Licensed pharmacy, verified by Health Saathi</AppText></View>
          </Card>
        ) : null}
        <CheaperOptions medicine={medicine} index={3} />
      </ScrollView>

      <View style={[styles.footer, shadows.lg]}>
        {quantity ? (
          <>
            <QuantityStepper value={quantity} max={Math.min(20, medicine.stockQuantity)} onChange={(next) => setQuantity(String(medicine._id), next)} />
            <Button title={`Go to cart (${itemCount})`} icon={ShoppingBag} onPress={() => router.push("/patient/cart")} style={styles.flex} />
          </>
        ) : (
          <Button title={inStock ? "Add to cart" : "Out of stock"} icon={ShoppingBag} disabled={!inStock} gradient={gradients.teal} onPress={add} />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 120 },
  hero: { alignItems: "center", paddingVertical: 24, borderRadius: radius.xl, backgroundColor: palette.white },
  image: { width: 160, height: 160, borderRadius: radius.xl, alignItems: "center", justifyContent: "center" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  prices: { flexDirection: "row", alignItems: "center", gap: 10 },
  price: { fontFamily: fonts.extrabold, fontSize: 26, color: palette.slate[900] },
  mrp: { fontFamily: fonts.medium, fontSize: 15, color: palette.slate[400], textDecorationLine: "line-through" },
  storeRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  storeIcon: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: palette.emerald[50], alignItems: "center", justifyContent: "center" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: 12, padding: 16, paddingBottom: 28, backgroundColor: palette.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
});

export default MedicineDetailScreen;
