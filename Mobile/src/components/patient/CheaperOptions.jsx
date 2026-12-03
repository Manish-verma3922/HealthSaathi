import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { PiggyBank } from "lucide-react-native";
import { AppText, Card, PressableScale } from "@/components/ui";
import { api } from "@/api/client";
import { useCart } from "@/context/CartContext";
import { palette, radius } from "@/theme";
import { rupees } from "@/utils/format";

// Medicine page: other listings with the same salt and strength that cost less.
export const CheaperOptions = ({ medicine, index }) => {
  const router = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => {
    let cancelled = false;
    api.get(`/medicines/${medicine._id}/alternatives`).then((result) => !cancelled && setData(result)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [medicine._id]);
  if (!data || (!data.alternatives?.length && !data.composition)) return null;
  return (
    <Card index={index} style={styles.card}>
      <View style={styles.row}>
        <PiggyBank size={20} color={palette.emerald[600]} />
        <AppText variant="h3" style={styles.flex}>Same medicine, lower price</AppText>
      </View>
      {data.composition ? <AppText variant="small" color={palette.slate[600]}>{`Salt: ${data.composition}`}</AppText> : null}
      {data.alternatives?.length ? data.alternatives.map((item) => (
        <PressableScale key={item._id} onPress={() => router.push(`/patient/medicine/${item._id}`)} style={styles.option} accessibilityLabel={`Open ${item.name}`}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{item.name}</AppText>
            <AppText variant="caption" color={palette.slate[500]}>{[item.brand, item.packSize, item.pharmacy?.name].filter(Boolean).join(" · ")}</AppText>
          </View>
          <View style={styles.price}>
            <AppText variant="bodyStrong">{rupees(item.price)}</AppText>
            <AppText variant="caption" color={palette.emerald[700]}>{`Save ${rupees(item.saving)}`}</AppText>
          </View>
        </PressableScale>
      )) : <AppText variant="small" color={palette.slate[600]}>This is already the lowest price nearby for this salt.</AppText>}
      {data.marketBrands?.length ? (
        <AppText variant="caption" color={palette.slate[500]}>
          {`Other brands in India: ${data.marketBrands.map((brand) => `${brand.name} (₹${brand.price})`).join(", ")}. Ask your doctor before switching.`}
        </AppText>
      ) : null}
    </Card>
  );
};

// Cart: cheaper same-salt swaps from the same pharmacy, keyed by medicine id.
export const useCartSwaps = (items) => {
  const [swaps, setSwaps] = useState({});
  const ids = items.map((item) => String(item.id)).sort().join(",");
  useEffect(() => {
    if (!ids) return undefined;
    let cancelled = false;
    api.post("/medicines/alternatives", { medicineIds: ids.split(",") }).then((result) => !cancelled && setSwaps(result?.swaps ?? {})).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ids]);
  return swaps;
};

export const CartSwap = ({ item, swap }) => {
  const { items, replaceItems } = useCart();
  if (!swap) return null;
  const switchItem = () => {
    const replacement = {
      id: swap._id, name: swap.name, brand: swap.brand, packSize: swap.packSize, price: swap.price, originalPrice: swap.originalPrice,
      image: swap.image, prescriptionRequired: Boolean(swap.prescriptionRequired), stockQuantity: swap.stockQuantity, inStock: swap.stockQuantity > 0,
      storeId: item.storeId, storeName: item.storeName, quantity: item.quantity,
    };
    const existing = items.find((line) => line.id === replacement.id);
    replaceItems(existing
      ? items.filter((line) => line.id !== item.id).map((line) => (line.id === replacement.id ? { ...line, quantity: line.quantity + item.quantity } : line))
      : items.map((line) => (line.id === item.id ? replacement : line)));
  };
  return (
    <PressableScale onPress={switchItem} style={styles.swap} accessibilityLabel={`Switch to ${swap.name}`}>
      <PiggyBank size={16} color={palette.emerald[700]} />
      <AppText variant="small" color={palette.emerald[700]} style={styles.flex}>{`Same salt: ${swap.name} at ${rupees(swap.price)} — tap to switch & save ${rupees(swap.saving * item.quantity)}`}</AppText>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  option: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: palette.emerald[300], backgroundColor: palette.emerald[50] },
  price: { alignItems: "flex-end" },
  swap: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: radius.md, backgroundColor: palette.emerald[50] },
});
