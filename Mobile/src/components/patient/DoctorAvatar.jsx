import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { AppText } from "@/components/ui";
import { gradients, palette } from "@/theme";
import { initials } from "@/utils/format";

// Doctor photo, or initials on the brand gradient; a green dot when online now.
const DoctorAvatar = ({ doctor, size = 64, online = false }) => {
  const [failed, setFailed] = useState(false);
  const radius = size * 0.32;
  return (
    <View>
      {doctor?.profileImage && !failed ? (
        <Image source={{ uri: doctor.profileImage }} onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: radius }} accessibilityIgnoresInvertColors />
      ) : (
        <LinearGradient colors={gradients.blue} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.fallback, { width: size, height: size, borderRadius: radius }]}>
          <AppText style={{ color: palette.white, fontSize: size * 0.34, fontWeight: "800" }}>{initials(doctor?.name)}</AppText>
        </LinearGradient>
      )}
      {online ? <View style={[styles.dot, { right: -2, bottom: -2 }]} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  fallback: { alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", width: 16, height: 16, borderRadius: 8, backgroundColor: palette.emerald[500], borderWidth: 3, borderColor: palette.white },
});

export default DoctorAvatar;
