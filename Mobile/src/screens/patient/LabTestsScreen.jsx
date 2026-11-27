import { useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ClipboardList, Clock, Droplet, FlaskConical, MapPinOff, Package } from "lucide-react-native";
import { AppText, Badge, Card, ChipRow, EmptyState, ErrorState, HeaderIconButton, LoadingState, ScreenHeader, SearchBar } from "@/components/ui";
import LocationBar from "@/components/patient/LocationBar";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { fonts, gradients, palette, radius } from "@/theme";
import { rupees, titleCase } from "@/utils/format";

const LabTestsScreen = () => {
  const router = useRouter();
  const { user } = useAuth();
  const { location } = useLocation();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const { data: categoryData } = useApi("/lab-tests/categories", { auth: false });
  const query = [search.trim() && `search=${encodeURIComponent(search.trim())}`, category !== "all" && `category=${category}`, coordsQuery(location)].filter(Boolean).join("&");
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/lab-tests?${query}`, { auth: false });

  // The API returns [{ id: "thyroid", count: 12 }, …].
  const categories = [{ value: "all", label: "All" }, ...(categoryData?.categories ?? []).map((item) => ({ value: item.id, label: titleCase(item.id) }))];
  const tests = data?.tests ?? [];

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Lab tests"
        subtitle="Home sample collection from verified labs"
        gradient={gradients.violet}
        back={false}
        right={user ? <HeaderIconButton icon={ClipboardList} label="My lab bookings" onPress={() => router.push("/patient/lab-bookings")} /> : null}
      >
        <LocationBar />
      </ScreenHeader>
      <FlatList
        data={loading || error || data?.available === false ? [] : tests}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            <View style={styles.pad}><SearchBar value={search} onChangeText={setSearch} placeholder="Search tests, e.g. CBC, Thyroid" /></View>
            <ChipRow options={categories} value={category} onChange={setCategory} />
          </View>
        )}
        renderItem={({ item, index }) => (
          <Card index={index} onPress={() => router.push(`/patient/lab-test/${item._id}`)} style={styles.card} accessibilityLabel={item.name}>
            <View style={styles.row}>
              <LinearGradient colors={item.isPackage ? gradients.indigo : gradients.violet} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
                {item.isPackage ? <Package size={22} color={palette.white} /> : <FlaskConical size={22} color={palette.white} />}
              </LinearGradient>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={2}>{item.name}</AppText>
                {item.isPackage && item.includes?.length ? (
                  <AppText variant="caption" color={palette.slate[500]} numberOfLines={1}>{item.includes.length} tests included</AppText>
                ) : (
                  <AppText variant="caption" color={palette.slate[500]}>{titleCase(item.category)}</AppText>
                )}
              </View>
            </View>
            <View style={styles.meta}>
              {item.fastingRequired ? <Badge label={`Fasting ${item.fastingHours ? `${item.fastingHours}h` : ""}`} tone="warning" /> : null}
              <View style={styles.metaItem}><Droplet size={13} color={palette.slate[400]} /><AppText variant="caption" color={palette.slate[600]}>{titleCase(item.sampleType)}</AppText></View>
              {item.reportTimeHours ? <View style={styles.metaItem}><Clock size={13} color={palette.slate[400]} /><AppText variant="caption" color={palette.slate[600]}>{item.reportTimeHours}h report</AppText></View> : null}
              <View style={styles.price}>
                {item.fromPrice != null ? (
                  <>
                    <AppText variant="caption" color={palette.slate[500]}>from</AppText>
                    <AppText style={styles.priceText}>{rupees(item.fromPrice)}</AppText>
                  </>
                ) : <AppText variant="caption" color={palette.slate[400]}>No lab yet</AppText>}
              </View>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          data?.available === false ? <EmptyState icon={MapPinOff} title="Not in your area yet" message="No partner labs serve this location yet." gradient={gradients.amber} /> :
          <EmptyState icon={FlaskConical} title="No tests found" message="Try another name or category." gradient={gradients.violet} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingBottom: 130 },
  header: { gap: 12, paddingVertical: 14 },
  pad: { paddingHorizontal: 16 },
  gap: { height: 12 },
  card: { marginHorizontal: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  meta: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  price: { marginLeft: "auto", flexDirection: "row", alignItems: "baseline", gap: 4 },
  priceText: { fontFamily: fonts.extrabold, fontSize: 17, color: palette.slate[900] },
});

export default LabTestsScreen;
