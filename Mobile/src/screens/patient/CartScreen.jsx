import { CartSwap, useCartSwaps } from "@/components/patient/CheaperOptions";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { ArrowRight, FileText, ShoppingBag, Store, Trash2 } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, InfoRow, PressableScale, QuantityStepper, ScreenHeader } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { fonts, gradients, palette, radius, shadows } from "@/theme";
import { rupees } from "@/utils/format";

const deliveryFeeFor = (subtotal, delivery) => {
  if (!delivery) return null;
  if (!delivery.fee) return 0;
  return delivery.freeAbove > 0 && subtotal >= delivery.freeAbove ? 0 : delivery.fee;
};

const CartScreen = () => {
  const router = useRouter();
  const { user } = useAuth();
  const { items, setQuantity, removeItem, clearCart, subtotal, storeName, needsPrescription } = useCart();
  const swaps = useCartSwaps(items);
  const { data: config } = useApi("/payments/config", { auth: false });
  const fee = deliveryFeeFor(subtotal, config?.delivery);

  const checkout = () => {
    if (!user) {
      Alert.alert("Sign in to order", "Sign in or create a free account to place your order.", [
        { text: "Not now", style: "cancel" },
        { text: "Sign in", onPress: () => router.push("/login") },
      ]);
      return;
    }
    router.push("/patient/checkout");
  };

  if (!items.length) {
    return (
      <View style={styles.flex}>
        <ScreenHeader title="Your cart" gradient={gradients.teal} />
        <EmptyState icon={ShoppingBag} title="Your cart is empty" message="Add medicines from a nearby pharmacy to place an order." action="Browse medicines" onAction={() => router.replace("/patient/medicines")} gradient={gradients.teal} />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Your cart"
        subtitle={`${items.length} medicine${items.length === 1 ? "" : "s"}`}
        gradient={gradients.teal}
        right={(
          <PressableScale
            accessibilityLabel="Empty cart"
            onPress={() => Alert.alert("Empty cart?", "Remove every medicine from your cart.", [{ text: "Cancel", style: "cancel" }, { text: "Empty", style: "destructive", onPress: clearCart }])}
            style={styles.headerBtn}
          >
            <Trash2 size={18} color={palette.white} />
          </PressableScale>
        )}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Card index={0} style={styles.storeCard}>
          <Store size={18} color={palette.emerald[600]} />
          <AppText variant="bodyStrong" style={styles.flex}>{storeName}</AppText>
        </Card>
        {items.map((item, index) => (
          <Card key={item.id} index={index + 1}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={2}>{item.name}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{[item.brand, item.packSize].filter(Boolean).join(" · ")}</AppText>
                {item.prescriptionRequired ? <Badge label="Prescription needed" tone="warning" icon={FileText} style={styles.rx} /> : null}
              </View>
              <PressableScale onPress={() => removeItem(item.id)} accessibilityLabel={`Remove ${item.name}`} style={styles.remove}>
                <Trash2 size={16} color={palette.slate[400]} />
              </PressableScale>
            </View>
            <View style={styles.row}>
              <AppText style={styles.price}>{rupees(item.price * item.quantity)}</AppText>
              <QuantityStepper value={item.quantity} max={Math.min(20, item.stockQuantity ?? 20)} onChange={(next) => setQuantity(item.id, next)} />
            </View>
            <CartSwap item={item} swap={swaps[item.id]} />
          </Card>
        ))}

        <Card index={items.length + 1}>
          <AppText variant="h3">Bill summary</AppText>
          <InfoRow label="Medicines" value={rupees(subtotal)} />
          <InfoRow label="Delivery" value={fee === null ? "At checkout" : fee === 0 ? "Free" : rupees(fee)} />
          {config?.delivery?.freeAbove > subtotal && fee > 0 ? (
            <AppText variant="caption" color={palette.emerald[700]}>Add {rupees(config.delivery.freeAbove - subtotal)} more for free delivery.</AppText>
          ) : null}
          <View style={styles.divider} />
          <InfoRow label="To pay" value={rupees(subtotal + (fee ?? 0))} strong />
          {needsPrescription ? <AppText variant="caption" color={palette.amber[900]}>You&apos;ll upload a prescription at checkout.</AppText> : null}
        </Card>
      </ScrollView>
      <View style={[styles.footer, shadows.lg]}>
        <Button title="Proceed to checkout" iconRight={ArrowRight} gradient={gradients.teal} onPress={checkout} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 130 },
  headerBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  storeCard: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rx: { marginTop: 6 },
  remove: { width: 34, height: 34, borderRadius: 17, backgroundColor: palette.slate[50], alignItems: "center", justifyContent: "center" },
  price: { fontFamily: fonts.extrabold, fontSize: 17, color: palette.slate[900] },
  divider: { height: 1, backgroundColor: palette.slate[100] },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 28, backgroundColor: palette.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
});

export default CartScreen;
