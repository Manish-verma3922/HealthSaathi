import { useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MapPinOff, Pill, ShoppingBag } from "lucide-react-native";
import VoiceSearchButton from "@/components/search/VoiceSearchButton";
import { ChipRow, EmptyState, ErrorState, HeaderIconButton, LoadingState, Notice, ScreenHeader, SearchBar } from "@/components/ui";
import CartBar from "@/components/patient/CartBar";
import LocationBar from "@/components/patient/LocationBar";
import MedicineCard from "@/components/patient/MedicineCard";
import { useCart } from "@/context/CartContext";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useApi } from "@/hooks/useApi";
import { gradients, palette } from "@/theme";

const MedicinesScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { location } = useLocation();
  const { itemCount } = useCart();
  const [search, setSearch] = useState(typeof params.search === "string" ? params.search : "");
  const [category, setCategory] = useState("All");
  // A spoken search replaces the box's text, so the box is re-created with it.
  const [voiceKey, setVoiceKey] = useState(0);

  const { data: categoryData } = useApi("/medicines/categories", { auth: false });
  const query = useMemo(() => {
    const parts = [];
    if (search.trim()) parts.push(`search=${encodeURIComponent(search.trim())}`);
    if (category !== "All") parts.push(`category=${encodeURIComponent(category)}`);
    if (location) parts.push(coordsQuery(location), "maxDistance=any");
    return parts.join("&");
  }, [search, category, location]);
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/medicines?${query}`, { auth: false });

  const categories = [{ value: "All", label: "All" }, ...(categoryData?.categories ?? []).map((name) => ({ value: name, label: name }))];
  const medicines = data?.medicines ?? [];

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
            <EmptyState icon={Pill} title="No medicines found" message="Try another name or category." gradient={gradients.teal} />
          )
        }
      />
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
});

export default MedicinesScreen;
