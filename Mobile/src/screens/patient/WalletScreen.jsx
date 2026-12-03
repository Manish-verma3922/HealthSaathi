import { RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Gift, Share2 } from "lucide-react-native";
import { AppText, Button, Card, ErrorState, LoadingState, ScreenHeader, SectionTitle } from "@/components/ui";
import { useApi } from "@/hooks/useApi";
import { WEBSITE_URL } from "@/config";
import { gradients, palette, radius } from "@/theme";
import { formatDate, rupees } from "@/utils/format";

const TYPE_LABELS = {
  referral_reward: "Referral reward",
  referral_welcome: "Welcome reward",
  order_payment: "Used on an order",
  order_refund: "Returned from a cancelled order",
  admin_credit: "Added by Health Saathi",
  admin_debit: "Adjusted by Health Saathi",
};

// Wallet balance, history and refer & earn.
const WalletScreen = () => {
  const { data, error, loading, refreshing, refresh, reload } = useApi("/wallet");

  const share = () => {
    const link = WEBSITE_URL ? `${WEBSITE_URL}/register?ref=${data.referral.code}` : "";
    Share.share({ message: `Health Saathi se doctor, dawai aur lab test ghar baithe. Mere code ${data.referral.code} se join karo aur pehle order par ₹${data.referral.rewards.friend} wallet mein pao. ${link}`.trim() }).catch(() => {});
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Wallet & refer" subtitle="Invite friends, both of you earn" gradient={gradients.amber} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.amber[500]} />}>
        {loading ? <LoadingState rows={3} /> : error ? <ErrorState message={error} onRetry={reload} /> : data ? (
          <>
            <LinearGradient colors={gradients.amber} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.balance}>
              <AppText variant="small" color="rgba(255,255,255,0.85)">Wallet balance</AppText>
              <AppText variant="h1" color={palette.white}>{rupees(data.balance)}</AppText>
              <AppText variant="small" color="rgba(255,255,255,0.85)">Use it at checkout on any medicine order.</AppText>
            </LinearGradient>
            <Card index={1}>
              <View style={styles.row}><Gift size={20} color={palette.amber[500]} /><AppText variant="h3">{`Refer & earn ${rupees(data.referral.rewards.referrer)}`}</AppText></View>
              <AppText variant="small" color={palette.slate[600]}>{`Your friend gets ${rupees(data.referral.rewards.friend)} too, after their first order is delivered.`}</AppText>
              <View style={styles.code}><Text style={styles.codeText} accessibilityLabel="Your referral code">{data.referral.code}</Text></View>
              <Button title="Share invite" icon={Share2} gradient={gradients.amber} onPress={share} />
              <AppText variant="caption" color={palette.slate[500]}>{`${data.referral.friendsJoined} friends joined · ${rupees(data.referral.earned)} earned`}</AppText>
            </Card>
            <SectionTitle>History</SectionTitle>
            {data.transactions.length ? data.transactions.map((item, index) => (
              <Card key={item._id} index={index + 2}>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong">{TYPE_LABELS[item.type] ?? item.type}</AppText>
                    <AppText variant="caption" color={palette.slate[500]}>{`${item.note} · ${formatDate(item.createdAt)}`}</AppText>
                  </View>
                  <AppText variant="bodyStrong" color={item.amount >= 0 ? palette.emerald[700] : palette.slate[700]}>{`${item.amount >= 0 ? "+" : "−"}${rupees(Math.abs(item.amount))}`}</AppText>
                </View>
              </Card>
            )) : <AppText variant="small" color={palette.slate[500]}>No wallet activity yet.</AppText>}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  balance: { borderRadius: radius.xl, padding: 20, gap: 4 },
  code: { borderWidth: 2, borderStyle: "dashed", borderColor: palette.amber[400], backgroundColor: palette.amber[50], borderRadius: radius.md, paddingVertical: 12, alignItems: "center" },
  codeText: { fontSize: 22, fontWeight: "800", letterSpacing: 4, color: palette.amber[900] },
});

export default WalletScreen;
