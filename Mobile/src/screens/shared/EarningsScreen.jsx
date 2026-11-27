import { useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Wallet } from "lucide-react-native";
import { AppText, Card, EmptyState, ErrorState, LoadingState, Notice, ScreenHeader, SegmentedTabs } from "@/components/ui";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { fonts, palette, radius, roleThemes, shadows } from "@/theme";
import { formatDate, rupees } from "@/utils/format";

const PERIODS = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All" },
];

// Earnings for doctors, stores, riders, labs and ambulance providers (same numbers as the website).
const EarningsScreen = () => {
  const { role } = useAuth();
  const theme = roleThemes[role] ?? roleThemes.doctor;
  const [period, setPeriod] = useState("30d");
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/earnings/me?period=${period}`);
  const summary = data?.summary;
  const balance = data?.balance;

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Earnings" subtitle="After Health Saathi's commission" gradient={theme.gradient} back={false} />
      <FlatList
        data={loading || error ? [] : data?.rows ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            <SegmentedTabs options={PERIODS} value={period} onChange={setPeriod} gradient={theme.gradient} />
            {summary ? (
              <Animated.View entering={FadeInDown.duration(500)}>
                <LinearGradient colors={theme.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, shadows.lg]}>
                  <AppText variant="small" color="rgba(255,255,255,0.8)">You earned</AppText>
                  <AppText style={styles.big}>{rupees(summary.net)}</AppText>
                  <AppText variant="small" color="rgba(255,255,255,0.8)">{summary.count} {summary.count === 1 ? "job" : "jobs"} · {rupees(summary.gross)} gross · {rupees(summary.commission)} commission</AppText>
                </LinearGradient>
              </Animated.View>
            ) : null}
            {balance ? (
              <View style={styles.tiles}>
                <Tile label="Due to you" value={rupees(balance.due)} accent={theme.accent} />
                <Tile label="Paid out" value={rupees(balance.paidOut)} accent={palette.emerald[600]} />
                {data?.cash ? <Tile label="Cash with you" value={rupees(data.cash.inHand)} accent={palette.amber[500]} /> : null}
              </View>
            ) : null}
            {data?.cash?.overLimit ? (
              <Notice tone="warning">
                {`You are holding ${rupees(data.cash.inHand)} in collected cash (limit ${rupees(data.cash.limit)}). Hand it over to Health Saathi to get cash orders again; prepaid orders still come to you.`}
              </Notice>
            ) : null}
          </View>
        )}
        renderItem={({ item, index }) => (
          <Card index={index} style={styles.rowCard}>
            <View style={styles.flex}>
              <AppText variant="bodyStrong" numberOfLines={1}>{item.label}</AppText>
              <AppText variant="caption" color={palette.slate[500]} numberOfLines={1}>{[formatDate(item.date), item.detail].filter(Boolean).join(" · ")}</AppText>
            </View>
            <View style={styles.amounts}>
              <AppText style={styles.net}>{rupees(item.net)}</AppText>
              <AppText variant="caption" color={palette.slate[400]}>of {rupees(item.gross)}</AppText>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={Wallet} title="No earnings in this period" message="Completed work shows up here with the commission breakdown." gradient={theme.gradient} />
        }
      />
    </View>
  );
};

const Tile = ({ label, value, accent }) => (
  <View style={[styles.tile, shadows.sm]}>
    <View style={[styles.tileBar, { backgroundColor: accent }]} />
    <AppText variant="caption" color={palette.slate[500]}>{label}</AppText>
    <AppText style={styles.tileValue}>{value}</AppText>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 130 },
  header: { gap: 14, marginBottom: 14 },
  gap: { height: 10 },
  hero: { padding: 20, borderRadius: radius.xl, gap: 4 },
  big: { fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 42, color: palette.white },
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flex: 1, padding: 12, gap: 4, borderRadius: radius.lg, backgroundColor: palette.white, overflow: "hidden" },
  tileBar: { position: "absolute", top: 0, left: 0, right: 0, height: 3 },
  tileValue: { fontFamily: fonts.extrabold, fontSize: 16, color: palette.slate[900] },
  rowCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  amounts: { alignItems: "flex-end" },
  net: { fontFamily: fonts.extrabold, fontSize: 16, color: palette.emerald[700] },
});

export default EarningsScreen;
