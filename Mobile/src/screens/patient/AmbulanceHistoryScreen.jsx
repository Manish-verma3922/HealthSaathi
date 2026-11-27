import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Siren } from "lucide-react-native";
import { AppText, Badge, Card, EmptyState, ErrorState, LoadingState, ScreenHeader } from "@/components/ui";
import { useApi } from "@/hooks/useApi";
import { gradients, palette } from "@/theme";
import { formatDateTime, rupees, titleCase } from "@/utils/format";

const AmbulanceHistoryScreen = () => {
  const router = useRouter();
  const { data, error, loading, refreshing, refresh, reload } = useApi("/ambulance/bookings");
  const bookings = data?.bookings ?? [];
  return (
    <View style={styles.flex}>
      <ScreenHeader title="My ambulance trips" gradient={gradients.red} />
      <FlatList
        data={loading || error ? [] : bookings}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.red[600]} />}
        renderItem={({ item, index }) => (
          <Card index={index} onPress={() => router.push(`/patient/ambulance/${item._id}`)}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{item.isEmergency ? "Emergency SOS" : titleCase(item.ambulanceType)}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{formatDateTime(item.createdAt)}</AppText>
              </View>
              <Badge status={item.status} />
            </View>
            {item.destination?.name ? <AppText variant="small" color={palette.slate[600]}>To {item.destination.name}</AppText> : null}
            {item.fare?.final != null ? <AppText variant="bodyStrong">{rupees(item.fare.final)}</AppText> : null}
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={Siren} title="No ambulance trips" message="Your SOS and hospital trips will be listed here." gradient={gradients.red} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 40 },
  gap: { height: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
});

export default AmbulanceHistoryScreen;
