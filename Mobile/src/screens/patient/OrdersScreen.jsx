import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronRight, Package } from "lucide-react-native";
import { AppText, Badge, Card, EmptyState, ErrorState, LoadingState, ScreenHeader } from "@/components/ui";
import MonthlyRefills from "@/components/patient/MonthlyRefills";
import { useApi } from "@/hooks/useApi";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { fonts, gradients, palette } from "@/theme";
import { formatDateTime, rupees } from "@/utils/format";

const OrdersScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { data, error, loading, refreshing, refresh, reload } = useApi("/orders");
  useRealtimeEvent("notification:new", reload);
  const orders = data?.orders ?? [];

  return (
    <View style={styles.flex}>
      <ScreenHeader title="My orders" subtitle="Medicine orders and deliveries" gradient={gradients.teal} />
      <FlatList
        data={loading || error ? [] : orders}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}
        ListHeaderComponent={<View style={styles.header}><MonthlyRefills highlighted={params.refill} /></View>}
        renderItem={({ item, index }) => (
          <Card index={index} onPress={() => router.push(`/patient/orders/${item._id}`)} accessibilityLabel={`Order from ${item.pharmacy?.name}`}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={1}>{item.pharmacy?.name ?? "Pharmacy"}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{formatDateTime(item.createdAt)}</AppText>
              </View>
              <Badge status={item.status} />
            </View>
            <AppText variant="small" color={palette.slate[600]} numberOfLines={2}>
              {item.items.map((line) => `${line.name} × ${line.quantity}`).join(", ")}
            </AppText>
            <View style={styles.row}>
              <AppText style={styles.total}>{rupees(item.total ?? item.subtotal)}</AppText>
              <View style={styles.more}>
                <AppText variant="caption" color={palette.indigo[600]}>Details</AppText>
                <ChevronRight size={16} color={palette.indigo[600]} />
              </View>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={Package} title="No orders yet" message="Medicines you order will show up here with live tracking." action="Order medicines" onAction={() => router.push("/patient/medicines")} gradient={gradients.teal} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 40 },
  gap: { height: 12 },
  header: { marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  total: { fontFamily: fonts.extrabold, fontSize: 17, color: palette.slate[900] },
  more: { flexDirection: "row", alignItems: "center", gap: 2 },
});

export default OrdersScreen;
