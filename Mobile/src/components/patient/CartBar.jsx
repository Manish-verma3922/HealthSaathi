import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ArrowRight, ShoppingBag } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import { fonts, gradients, palette, radius, shadows } from "@/theme";
import { rupees } from "@/utils/format";

// Floating "View cart" bar that rises above the tab bar while the cart has items.
const CartBar = ({ bottom = 96 }) => {
  const { itemCount, subtotal } = useCart();
  const router = useRouter();
  if (!itemCount) return null;
  return (
    <Animated.View entering={FadeInDown.springify().damping(16)} exiting={FadeOutDown.duration(200)} style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      <PressableScale onPress={() => router.push("/patient/cart")} accessibilityLabel={`View cart, ${itemCount} items`} style={[styles.bar, shadows.lg]}>
        <LinearGradient colors={gradients.teal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fill}>
          <View style={styles.icon}><ShoppingBag size={18} color={palette.emerald[700]} /></View>
          <View style={styles.text}>
            <AppText style={styles.count}>{itemCount} item{itemCount === 1 ? "" : "s"}</AppText>
            <AppText style={styles.total}>{rupees(subtotal)}</AppText>
          </View>
          <AppText style={styles.view}>View cart</AppText>
          <ArrowRight size={18} color={palette.white} strokeWidth={2.6} />
        </LinearGradient>
      </PressableScale>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16 },
  bar: { borderRadius: radius.lg, overflow: "hidden" },
  fill: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  icon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: palette.white, alignItems: "center", justifyContent: "center" },
  text: { flex: 1 },
  count: { fontFamily: fonts.medium, fontSize: 12, color: "rgba(255,255,255,0.85)" },
  total: { fontFamily: fonts.extrabold, fontSize: 16, color: palette.white },
  view: { fontFamily: fonts.bold, fontSize: 14, color: palette.white },
});

export default CartBar;
