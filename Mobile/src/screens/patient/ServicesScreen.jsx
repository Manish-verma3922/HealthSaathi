import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SearchX } from "lucide-react-native";
import { AppText, EmptyState, ScreenHeader, SearchBar } from "@/components/ui";
import ServiceTile, { TileGrid } from "@/components/home/ServiceTile";
import { serviceGroups } from "@/data/homeContent";
import { palette, radius } from "@/theme";

// Every patient feature, grouped and searchable, so nothing is hidden deep in menus.
const ServicesScreen = () => {
  const [query, setQuery] = useState("");
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return serviceGroups;
    return serviceGroups
      .map((group) => ({ ...group, items: group.items.filter((item) => `${item.title} ${item.short} ${group.title}`.toLowerCase().includes(q)) }))
      .filter((group) => group.items.length);
  }, [query]);

  return (
    <View style={styles.flex}>
      <ScreenHeader title="All services" subtitle="Everything on Health Saathi, in one place">
        <SearchBar value={query} onChangeText={setQuery} delay={0} placeholder="Search services, e.g. reports" style={styles.search} />
      </ScreenHeader>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {groups.length ? groups.map((group, index) => (
          <Animated.View key={group.title} entering={FadeInDown.delay(index * 60).duration(450)} style={styles.card}>
            <AppText variant="eyebrow" color={palette.indigo[600]} style={styles.groupTitle}>{group.title}</AppText>
            <TileGrid>
              {group.items.map((item) => <ServiceTile key={item.key} item={item} label={item.title} />)}
            </TileGrid>
          </Animated.View>
        )) : <EmptyState icon={SearchX} title="No service found" message="Try another word, e.g. medicine, doctor or report." />}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.slate[50] },
  search: { marginTop: 14 },
  content: { padding: 16, paddingBottom: 130, gap: 14 },
  card: { paddingVertical: 14, paddingHorizontal: 6, borderRadius: radius.xl, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[100] },
  groupTitle: { marginBottom: 12, marginLeft: 10 },
});

export default ServicesScreen;
