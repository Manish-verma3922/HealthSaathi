import { useMemo, useState } from "react";
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MapPin, MapPinOff, Pill, ShoppingBag, Star, Store, X } from "lucide-react-native";
import VoiceSearchButton from "@/components/search/VoiceSearchButton";
import { AppText, BottomSheet, Button, ChipRow, EmptyState, ErrorState, FilterBar, HeaderIconButton, LoadingState, Notice, OptionChips, PressableScale, ScreenHeader, ToggleRow, SearchBar } from "@/components/ui";
import CartBar from "@/components/patient/CartBar";
import LocationBar from "@/components/patient/LocationBar";
import MedicineCard from "@/components/patient/MedicineCard";
import { useCart } from "@/context/CartContext";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useApi } from "@/hooks/useApi";
import { gradients, palette, radius } from "@/theme";

// The website's medicine filters (components/medical/MedicalFilter.jsx).
const PRICES = [
  { value: "", label: "Any price" },
  { value: "100", label: "Under ₹100" },
  { value: "250", label: "Under ₹250" },
  { value: "500", label: "Under ₹500" },
];
const DISTANCES = [
  { value: "any", label: "Any distance" },
  { value: "5", label: "Within 5 km" },
  { value: "10", label: "Within 10 km" },
];
const NO_FILTERS = { inStock: false, maxPrice: "", maxDistance: "any" };

const MedicinesScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { location } = useLocation();
  const { itemCount } = useCart();
  const [search, setSearch] = useState(typeof params.search === "string" ? params.search : "");
  const [category, setCategory] = useState("All");
  // A spoken search replaces the box's text, so the box is re-created with it.
  const [voiceKey, setVoiceKey] = useState(0);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [draft, setDraft] = useState(NO_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [storeId, setStoreId] = useState("");

  const { data: categoryData } = useApi("/medicines/categories", { auth: false });
  const query = useMemo(() => {
    const parts = [];
    if (search.trim()) parts.push(`search=${encodeURIComponent(search.trim())}`);
    if (category !== "All") parts.push(`category=${encodeURIComponent(category)}`);
    if (location) parts.push(coordsQuery(location), `maxDistance=${filters.maxDistance}`);
    if (filters.maxPrice) parts.push(`maxPrice=${filters.maxPrice}`);
    if (filters.inStock) parts.push("inStock=true");
    if (storeId) parts.push(`storeId=${storeId}`);
    return parts.join("&");
  }, [search, category, location, filters, storeId]);
  const { data: pharmacyData } = useApi(`/pharmacies?${location ? coordsQuery(location) : ""}`, { auth: false });
  const pharmacies = pharmacyData?.pharmacies ?? [];
  const selectedStore = pharmacies.find((store) => store._id === storeId);
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/medicines?${query}`, { auth: false });

  const categories = [{ value: "All", label: "All" }, ...(categoryData?.categories ?? []).map((name) => ({ value: name, label: name }))];
  const medicines = data?.medicines ?? [];

  const clear = (key) => setFilters((current) => ({ ...current, [key]: NO_FILTERS[key] }));
  const active = [
    filters.inStock && { key: "inStock", label: "In stock", clear: () => clear("inStock") },
    filters.maxPrice && { key: "maxPrice", label: PRICES.find((item) => item.value === filters.maxPrice).label, clear: () => clear("maxPrice") },
    location && filters.maxDistance !== "any" && { key: "maxDistance", label: DISTANCES.find((item) => item.value === filters.maxDistance).label, clear: () => clear("maxDistance") },
  ].filter(Boolean);

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Medicines"
        subtitle="From licensed pharmacies near you"
        gradient={gradients.teal}
        back={false}
        right={<HeaderIconButton icon={ShoppingBag} label="Cart" badge={itemCount} onPress={() => router.push("/patient/cart")} />}
      >
        <LocationBar />
      </ScreenHeader>

      <FlatList
        data={loading || error || data?.available === false ? [] : medicines}
        keyExtractor={(item) => String(item._id)}
        renderItem={({ item, index }) => (
          <MedicineCard medicine={item} index={index} onPress={() => router.push(`/patient/medicine/${item._id}`)} />
        )}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            <View style={[styles.pad, styles.searchRow]}>
              <SearchBar key={voiceKey} value={search} onChangeText={setSearch} placeholder="Search medicines, brands, बुखार…" style={styles.flexOne} />
              <VoiceSearchButton onResult={(text) => { setSearch(text); setVoiceKey((key) => key + 1); }} />
            </View>
            <ChipRow options={categories} value={category} onChange={setCategory} />
            <FilterBar active={active} onOpen={() => { setDraft(filters); setSheetOpen(true); }} />
            {pharmacies.length ? (
              <View style={styles.storesBlock}>
                <View style={[styles.pad, styles.storesHead]}>
                  <AppText variant="label">{selectedStore ? `Medicines from ${selectedStore.name}` : "Pharmacies near you"}</AppText>
                  {selectedStore ? (
                    <PressableScale onPress={() => setStoreId("")} style={styles.clearStore} accessibilityLabel="Show all pharmacies">
                      <X size={13} color={palette.indigo[700]} />
                      <AppText variant="caption" color={palette.indigo[700]}>All pharmacies</AppText>
                    </PressableScale>
                  ) : <AppText variant="caption" color={palette.slate[500]}>{pharmacies.length} stores</AppText>}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stores}>
                  {pharmacies.map((store) => {
                    const selected = store._id === storeId;
                    return (
                      <PressableScale key={store._id} onPress={() => setStoreId(selected ? "" : store._id)} style={[styles.store, selected && styles.storeOn]} accessibilityLabel={`Medicines from ${store.name}`} accessibilityState={{ selected }}>
                        <View style={[styles.storeIcon, selected && styles.storeIconOn]}><Store size={16} color={selected ? palette.white : palette.emerald[600]} /></View>
                        <AppText variant="label" numberOfLines={1}>{store.name}</AppText>
                        <View style={styles.storeMeta}>
                          {store.rating ? <><Star size={11} color={palette.amber[500]} fill={palette.amber[400]} /><AppText variant="caption" color={palette.slate[600]}>{Number(store.rating).toFixed(1)}</AppText></> : null}
                          {location && store.distance != null ? <><MapPin size={11} color={palette.slate[400]} /><AppText variant="caption" color={palette.slate[600]}>{Number(store.distance).toFixed(1)} km</AppText></> : null}
                        </View>
                      </PressableScale>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
            {!loading && !error && data?.available !== false ? <AppText variant="caption" color={palette.slate[500]} style={styles.pad}>{medicines.length} medicines available</AppText> : null}
            {!location ? (
              <View style={styles.pad}>
                <Notice tone="info">Set your location to see medicines from pharmacies that deliver to you.</Notice>
              </View>
            ) : null}
          </View>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          data?.available === false ? (
            <EmptyState icon={MapPinOff} title="Not in your area yet" message="Health Saathi pharmacies don't deliver to this location yet. Try another location." gradient={gradients.amber} />
          ) : (
            <EmptyState icon={Pill} title="No medicines found" message={active.length || storeId ? "Try removing a filter or pharmacy." : "Try another name or category."} gradient={gradients.teal} action={active.length || storeId ? "Clear filters" : undefined} onAction={() => { setFilters(NO_FILTERS); setStoreId(""); }} />
          )
        }
      />
      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filter medicines"
        footer={(
          <>
            <View style={styles.flex}><Button title="Reset" variant="secondary" onPress={() => setDraft(NO_FILTERS)} /></View>
            <View style={styles.flex}><Button title="Show medicines" onPress={() => { setFilters(draft); setSheetOpen(false); }} /></View>
          </>
        )}
      >
        <ToggleRow label="Only medicines in stock" value={draft.inStock} onChange={(inStock) => setDraft((current) => ({ ...current, inStock }))} />
        <OptionChips label="Price" options={PRICES} value={draft.maxPrice} onChange={(maxPrice) => setDraft((current) => ({ ...current, maxPrice }))} />
        {location ? (
          <OptionChips label="Pharmacy distance" options={DISTANCES} value={draft.maxDistance} onChange={(maxDistance) => setDraft((current) => ({ ...current, maxDistance }))} />
        ) : <AppText variant="small" color={palette.slate[500]}>Set your location to filter by distance.</AppText>}
      </BottomSheet>
      <CartBar />
    </View>
  );
};

const styles = StyleSheet.create({
  searchRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  flexOne: { flex: 1 },
  flex: { flex: 1 },
  list: { paddingBottom: 190 },
  header: { gap: 12, paddingVertical: 14 },
  pad: { paddingHorizontal: 16 },
  gap: { height: 12 },
  storesBlock: { gap: 8 },
  storesHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  clearStore: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full, backgroundColor: palette.indigo[50] },
  stores: { gap: 10, paddingHorizontal: 16 },
  store: { width: 150, gap: 4, padding: 12, borderRadius: radius.lg, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  storeOn: { borderColor: palette.emerald[500], backgroundColor: palette.emerald[50] },
  storeIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: palette.emerald[50], marginBottom: 4 },
  storeIconOn: { backgroundColor: palette.emerald[600] },
  storeMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
});

export default MedicinesScreen;
