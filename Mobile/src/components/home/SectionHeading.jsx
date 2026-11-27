import { StyleSheet, View } from "react-native";
import { AppText, GradientText } from "@/components/ui";
import { palette } from "@/theme";

// Eyebrow + title with a gradient word, like the website's SectionHeading.
const SectionHeading = ({ eyebrow, title, highlight, subtitle }) => (
  <View style={styles.wrap}>
    <AppText variant="eyebrow" color={palette.indigo[600]}>{eyebrow}</AppText>
    <View style={styles.titleRow}>
      <AppText variant="h2">{title} </AppText>
      {highlight ? <GradientText variant="h2">{highlight}</GradientText> : null}
    </View>
    {subtitle ? <AppText variant="small" color={palette.slate[600]}>{subtitle}</AppText> : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: { gap: 6, paddingHorizontal: 16 },
  titleRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
});

export default SectionHeading;
