import { StyleSheet, TextInput, View } from "react-native";
import { AppText, PressableScale } from "@/components/ui";
import { fonts, palette, radius } from "@/theme";

const GENDERS = [["female", "Mahila"], ["male", "Purush"], ["other", "Anya"]];

const Pill = ({ label, active, onPress }) => (
  <PressableScale haptic="selection" onPress={onPress} style={[styles.pill, active && styles.pillOn]} accessibilityRole="radio" accessibilityState={{ selected: active }} accessibilityLabel={label}>
    <AppText style={[styles.pillText, active && styles.pillTextOn]}>{label}</AppText>
  </PressableScale>
);

// Optional details asked before the first message: who the advice is for (same as the website).
const PatientDetails = ({ value, onChange, signedIn }) => {
  const set = (patch) => onChange({ ...value, ...patch });
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <AppText variant="label" style={styles.label}>Kiske liye?</AppText>
        <Pill label="Mere liye" active={value.forSelf === true} onPress={() => set({ forSelf: true })} />
        <Pill label="Kisi aur ke liye" active={value.forSelf === false} onPress={() => set({ forSelf: false })} />
      </View>
      <View style={styles.row}>
        <AppText variant="small" color={palette.slate[600]}>Umar</AppText>
        <TextInput
          value={value.age === undefined ? "" : String(value.age)}
          onChangeText={(text) => {
            const digits = text.replace(/\D/g, "").slice(0, 3);
            set({ age: digits === "" ? undefined : Math.min(120, Number(digits)) });
          }}
          keyboardType="number-pad"
          placeholder="saal"
          placeholderTextColor={palette.slate[400]}
          style={styles.age}
          accessibilityLabel="Age"
        />
        {GENDERS.map(([gender, label]) => (
          <Pill
            key={gender}
            label={label}
            active={value.gender === gender}
            onPress={() => set({ gender: value.gender === gender ? "" : gender, pregnant: gender === "female" ? value.pregnant : false })}
          />
        ))}
        {value.gender === "female" ? <Pill label="Pregnant hain" active={Boolean(value.pregnant)} onPress={() => set({ pregnant: !value.pregnant })} /> : null}
      </View>
      {signedIn && value.forSelf ? (
        <AppText variant="caption" color={palette.slate[500]}>Aapki health profile (umar, allergy, bimari, dawaiyan) se salah aur surakshit hogi.</AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { padding: 14, borderRadius: radius.xl, borderWidth: 1, borderColor: palette.slate[200], backgroundColor: palette.white, gap: 10, alignSelf: "stretch" },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  label: { marginRight: 2 },
  pill: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: radius.full, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  pillOn: { backgroundColor: palette.slate[900], borderColor: palette.slate[900] },
  pillText: { fontFamily: fonts.medium, fontSize: 13, color: palette.slate[600] },
  pillTextOn: { color: palette.white },
  age: { width: 62, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full, borderWidth: 1, borderColor: palette.slate[200], fontFamily: fonts.medium, fontSize: 14, color: palette.slate[900] },
});

export default PatientDetails;
