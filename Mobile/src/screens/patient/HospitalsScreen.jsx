import { useState } from "react";
import { FlatList, Linking, RefreshControl, StyleSheet, View } from "react-native";
import { BadgeCheck, Building2, ExternalLink, MapPin, Navigation, Phone, Siren } from "lucide-react-native";
import { AppText, Badge, Button, Card, ErrorState, LoadingState, OptionChips, ScreenHeader, SearchBar } from "@/components/ui";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useApi } from "@/hooks/useApi";
import { gradients, palette } from "@/theme";
import { titleCase } from "@/utils/format";

const OFFICIAL_LINKS = [
  ["Check if you are eligible (PM-JAY)", "https://beneficiary.nha.gov.in/"],
  ["Official empanelled hospital list", "https://hospitals.pmjay.gov.in/"],
  ["Create your ABHA health ID", "https://abha.abdm.gov.in/"],
];
const FILTERS = [
  { value: "all", label: "All" },
  { value: "ayushman", label: "Ayushman card" },
  { value: "emergency", label: "24×7 emergency" },
];

// Hospitals that accept the Ayushman card, nearest first (listed by our team).
const HospitalsScreen = () => {
  const { location } = useLocation();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const params = new URLSearchParams();
  if (filter === "ayushman") params.set("ayushman", "true");
  if (filter === "emergency") params.set("emergency", "true");
  if (query.trim()) params.set("search", query.trim());
  const near = coordsQuery(location);
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/hospitals?${params}${near ? `&${near}` : ""}`, { auth: false });
  const hospitals = data?.hospitals ?? [];

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Ayushman hospitals" subtitle="Free treatment up to ₹5 lakh a year" gradient={gradients.amber} />
      <FlatList
        data={loading || error ? [] : hospitals}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.amber[500]} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            {OFFICIAL_LINKS.map(([label, href]) => (
              <Button key={href} title={label} icon={ExternalLink} size="sm" variant="secondary" onPress={() => Linking.openURL(href)} />
            ))}
            <SearchBar value={query} onChangeText={setQuery} placeholder="Hospital, city, pincode or specialty" />
            <OptionChips options={FILTERS} value={filter} onChange={setFilter} />
            <AppText variant="caption" color={palette.slate[500]}>{location ? "Nearest first" : "Set your location on the Home tab to see the nearest first."}</AppText>
          </View>
        )}
        renderItem={({ item, index }) => (
          <Card index={index}>
            <View style={styles.row}>
              <AppText variant="bodyStrong" style={styles.flex}>{item.name}</AppText>
              {item.type ? <Badge label={titleCase(item.type)} tone="neutral" /> : null}
            </View>
            <AppText variant="small" color={palette.slate[600]}>
              {`${item.address}, ${item.city}${item.pincode ? ` ${item.pincode}` : ""}${item.distance !== null && item.distance !== undefined ? ` · ${item.distance} km` : ""}`}
            </AppText>
            <View style={styles.tags}>
              {item.acceptsAyushman ? <Badge label="Ayushman card accepted" tone="warning" icon={BadgeCheck} /> : null}
              {item.emergency24x7 ? <Badge label="24×7 emergency" tone="danger" icon={Siren} /> : null}
              {(item.specialties ?? []).slice(0, 4).map((specialty) => <Badge key={specialty} label={specialty} tone="neutral" />)}
            </View>
            <View style={styles.tags}>
              {item.phone ? <Button title="Call" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${item.phone}`)} /> : null}
              {Number.isFinite(item.latitude) ? (
                <Button title="Directions" icon={Navigation} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}`)} />
              ) : null}
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> : (
            <Card>
              <View style={styles.row}><Building2 size={18} color={palette.amber[500]} /><AppText variant="bodyStrong">No hospitals listed here yet</AppText></View>
              <AppText variant="small" color={palette.slate[600]}>Use the official PM-JAY hospital list above to find one near you.</AppText>
            </Card>
          )
        }
        ListFooterComponent={(
          <View style={styles.footer}>
            <MapPin size={12} color={palette.slate[400]} />
            <AppText variant="caption" color={palette.slate[500]} style={styles.flex}>Always confirm Ayushman acceptance at the hospital&apos;s Ayushman Mitra desk before admission.</AppText>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 60 },
  header: { gap: 10, marginBottom: 12 },
  gap: { height: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  footer: { flexDirection: "row", gap: 6, marginTop: 16 },
});

export default HospitalsScreen;
