import { useEffect, useState } from "react";
import { StyleSheet, Switch, View } from "react-native";
import { BadgePercent, Wallet, X } from "lucide-react-native";
import { AppText, Button, Card, PressableScale, SectionTitle, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { palette, radius } from "@/theme";

// Coupon code and wallet money at checkout. Reports { couponCode, discount, useWallet, walletUsed }.
const CheckoutSavings = ({ token, subtotal, payable, onChange, index }) => {
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [offers, setOffers] = useState([]);
  const [balance, setBalance] = useState(0);
  const [useWallet, setUseWallet] = useState(false);

  useEffect(() => {
    api.get("/coupons").then((result) => setOffers(result?.coupons ?? [])).catch(() => {});
    api.get("/wallet", { token }).then((result) => setBalance(result?.balance ?? 0)).catch(() => {});
  }, [token]);

  const discount = applied?.discount ?? 0;
  const walletUsed = useWallet ? Math.min(balance, Math.max(0, payable - discount)) : 0;
  useEffect(() => {
    onChange({ couponCode: applied?.code ?? "", discount, useWallet, walletUsed });
  }, [applied, discount, useWallet, walletUsed, onChange]);

  const apply = async (value = code) => {
    if (!value.trim()) return;
    setChecking(true);
    setError("");
    try {
      const result = await api.post("/coupons/check", { code: value.trim(), subtotal }, { token });
      setApplied({ code: result.coupon.code, discount: result.discount });
      setCode("");
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Card index={index}>
      <SectionTitle>Offers & wallet</SectionTitle>
      {applied ? (
        <View style={[styles.row, styles.applied]}>
          <BadgePercent size={18} color={palette.emerald[700]} />
          <AppText variant="bodyStrong" color={palette.emerald[700]} style={styles.flex}>{`${applied.code}: −₹${applied.discount}`}</AppText>
          <PressableScale onPress={() => setApplied(null)} accessibilityLabel="Remove coupon"><X size={18} color={palette.emerald[700]} /></PressableScale>
        </View>
      ) : (
        <>
          <View style={styles.row}>
            <TextField style={styles.flex} label="Coupon code" value={code} onChangeText={(value) => setCode(value.toUpperCase())} autoCapitalize="characters" autoCorrect={false} placeholder="e.g. PEHLA50" error={error} />
            <Button title="Apply" size="sm" fullWidth={false} loading={checking} onPress={() => apply()} style={styles.apply} />
          </View>
          {offers.length ? (
            <View style={styles.offers}>
              {offers.slice(0, 3).map((offer) => (
                <PressableScale key={offer.code} onPress={() => apply(offer.code)} style={styles.offer} accessibilityLabel={`Use ${offer.code}`}>
                  <AppText variant="caption" color={palette.emerald[700]}>{offer.description ? `${offer.code} · ${offer.description}` : offer.code}</AppText>
                </PressableScale>
              ))}
            </View>
          ) : null}
        </>
      )}
      {balance > 0 ? (
        <View style={styles.row}>
          <Wallet size={18} color={palette.indigo[600]} />
          <AppText variant="bodyStrong" style={styles.flex}>{`Use wallet balance (₹${balance})`}</AppText>
          <Switch value={useWallet} onValueChange={setUseWallet} accessibilityLabel="Use wallet balance" />
        </View>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  applied: { backgroundColor: palette.emerald[50], padding: 10, borderRadius: radius.md },
  apply: { marginTop: 22 },
  offers: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  offer: { borderWidth: 1, borderStyle: "dashed", borderColor: palette.emerald[300], borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4 },
});

export default CheckoutSavings;
