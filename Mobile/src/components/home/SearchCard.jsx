import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Search } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { searchModes } from "@/data/homeContent";
import { fonts, palette, radius, shadows } from "@/theme";

// The website's hero search: pick Medicines / Doctors / Lab tests, then search.
// Opens that tab; the search box itself arrives with each section's screen.
const SearchCard = () => {
  const router = useRouter();
  const [mode, setMode] = useState(searchModes[0].key);
  const current = searchModes.find((item) => item.key === mode);

  return (
    <View style={[styles.card, shadows.lg]}>
      <View style={styles.modes}>
        {searchModes.map((item) => {
          const selected = item.key === mode;
          const Icon = item.icon;
          return (
            <PressableScale
              key={item.key}
              haptic="selection"
              onPress={() => setMode(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.mode, selected && styles.modeOn]}
            >
              <Icon size={14} color={selected ? palette.indigo[700] : palette.slate[500]} />
              <AppText numberOfLines={1} style={[styles.modeText, { color: selected ? palette.indigo[700] : palette.slate[500] }]}>{item.label}</AppText>
            </PressableScale>
          );
        })}
      </View>
      <PressableScale onPress={() => router.push(current.href)} scaleTo={0.98} style={styles.input} accessibilityLabel={`Search ${current.label}`}>
        <Search size={18} color={palette.slate[400]} />
        <AppText variant="small" color={palette.slate[400]} numberOfLines={1} style={styles.placeholder}>{current.placeholder}</AppText>
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { marginTop: 18, padding: 8, borderRadius: radius.xl, backgroundColor: palette.white },
  modes: { flexDirection: "row", gap: 4, marginBottom: 8 },
  mode: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 8, paddingHorizontal: 4, borderRadius: radius.md, minWidth: 0 },
  modeOn: { backgroundColor: palette.indigo[50] },
  modeText: { fontFamily: fonts.semibold, fontSize: 12, flexShrink: 1 },
  input: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: palette.slate[50],
    borderWidth: 1,
    borderColor: palette.slate[200],
  },
  placeholder: { flex: 1 },
});

export default SearchCard;
