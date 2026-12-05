import { ScrollView, StyleSheet, View } from "react-native";
import { SlidersHorizontal, X } from "lucide-react-native";
import { fonts, palette, radius } from "@/theme";
import AppText from "./AppText";
import PressableScale from "./PressableScale";

// "Filters" button with a count, followed by removable chips for each active filter.
// `active`: [{ key, label, clear }].
const FilterBar = ({ active = [], onOpen, style }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, style]} keyboardShouldPersistTaps="handled">
    <PressableScale onPress={onOpen} style={[styles.button, active.length > 0 && styles.buttonOn]} accessibilityLabel={`Filters${active.length ? `, ${active.length} on` : ""}`}>
      <SlidersHorizontal size={15} color={active.length ? palette.white : palette.slate[700]} />
      <AppText style={[styles.buttonText, active.length > 0 && styles.textOn]}>Filters</AppText>
      {active.length ? <View style={styles.count}><AppText style={styles.countText}>{active.length}</AppText></View> : null}
    </PressableScale>
    {active.map((item) => (
      <PressableScale key={item.key} onPress={item.clear} style={styles.chip} accessibilityLabel={`Remove filter ${item.label}`}>
        <AppText style={styles.chipText}>{item.label}</AppText>
        <X size={13} color={palette.indigo[700]} />
      </PressableScale>
    ))}
  </ScrollView>
);

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  button: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 13, paddingVertical: 8, borderRadius: radius.full, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  buttonOn: { backgroundColor: palette.slate[900], borderColor: palette.slate[900] },
  buttonText: { fontFamily: fonts.bold, fontSize: 13, color: palette.slate[700] },
  textOn: { color: palette.white },
  count: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", backgroundColor: palette.cyan[500] },
  countText: { fontFamily: fonts.bold, fontSize: 11, color: palette.white },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: radius.full, backgroundColor: palette.indigo[50], borderWidth: 1, borderColor: palette.indigo[100] },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: palette.indigo[700] },
});

export default FilterBar;
