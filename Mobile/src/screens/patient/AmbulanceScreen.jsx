import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Building2, History, LocateFixed, MapPin, Phone, Siren } from "lucide-react-native";
import { AppText, Badge, Button, Card, HeaderIconButton, Notice, OptionChips, PressableScale, ScreenHeader, SectionTitle, TextField } from "@/components/ui";
import { LocationSheet } from "@/components/patient/LocationBar";
import { api } from "@/api/client";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { fonts, gradients, palette, radius, shadows } from "@/theme";
import { rupees } from "@/utils/format";
import { AMBULANCE_TYPES } from "@/utils/status";

const AmbulanceScreen = () => {
  const router = useRouter();
  const { token, user } = useAuth();
  const { location, detectLocation, locating } = useLocation();
  const [type, setType] = useState("bls");
  const [hospital, setHospital] = useState(null);
  const [contactMobile, setContactMobile] = useState((user?.mobile ?? "").replace(/^\+91/, ""));
  const [note, setNote] = useState("");
  const [fare, setFare] = useState(null);
  const [locationOpen, setLocationOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const { data: hospitalData, loading: hospitalsLoading } = useApi(location ? `/ambulance/hospitals?${coordsQuery(location)}` : null, { auth: false });
  const { data: mine } = useApi("/ambulance/bookings");
  const active = (mine?.bookings ?? []).find((booking) => ["searching", "accepted", "arrived", "on_trip"].includes(booking.status));

  useEffect(() => {
    if (!location || !hospital) return undefined;
    const controller = new AbortController();
    api.post("/ambulance/estimate", { ambulanceType: type, pickup: { latitude: location.latitude, longitude: location.longitude }, destination: { latitude: hospital.latitude, longitude: hospital.longitude } }, { token, signal: controller.signal })
      .then((result) => setFare(result.fare))
      .catch(() => setFare(null));
    return () => controller.abort();
  }, [location, hospital, type, token]);

  const create = async (body, key) => {
    setBusy(key);
    setError("");
    try {
      const result = await api.post("/ambulance/bookings", body, { token });
      router.replace(`/patient/ambulance/${result.booking._id}`);
    } catch (err) {
      if (err.data?.bookingId) {
        router.replace(`/patient/ambulance/${err.data.bookingId}`);
        return;
      }
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const sos = async () => {
    const here = location ?? (await detectLocation());
    if (!here) return setError("We need your location to send the nearest ambulance. Allow location or call 108.");
    Alert.alert("Send SOS?", "The nearest verified ambulance will be sent to your location. In a critical emergency, also call 108.", [
      { text: "Cancel", style: "cancel" },
      { text: "Send SOS", style: "destructive", onPress: () => create({ isEmergency: true, ambulanceType: "any", pickup: { latitude: here.latitude, longitude: here.longitude, address: here.displayName || here.label }, contactMobile }, "sos") },
    ]);
    return undefined;
  };

  const book = () => {
    if (!location) return setError("Set the pickup location first.");
    if (!hospital) return setError("Choose the hospital to go to.");
    return create({
      ambulanceType: type,
      pickup: { latitude: location.latitude, longitude: location.longitude, address: location.displayName || location.label },
      destination: { latitude: hospital.latitude, longitude: hospital.longitude, name: hospital.name },
      contactMobile,
      note: note.trim(),
    }, "book");
  };

  const hospitals = hospitalData?.hospitals ?? [];

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Ambulance"
        subtitle="Nearest verified ambulance at a fixed fare"
        gradient={gradients.red}
        right={<HeaderIconButton icon={History} label="My trips" onPress={() => router.push("/patient/ambulance/history")} />}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {active ? (
          <Card index={0} onPress={() => router.push(`/patient/ambulance/${active._id}`)} style={styles.activeCard}>
            <Badge status={active.status} />
            <AppText variant="bodyStrong">You have an ambulance request in progress</AppText>
            <AppText variant="small" color={palette.indigo[600]}>Open live tracking →</AppText>
          </Card>
        ) : null}

        <Animated.View entering={FadeInDown.duration(500)} style={styles.sosWrap}>
          <SosButton onPress={sos} busy={busy === "sos" || locating} />
          <AppText variant="small" color={palette.slate[600]} align="center">Tap for an emergency. We share your live location with the crew.</AppText>
          <View style={styles.callRow}>
            <Button title="Call 108" icon={Phone} variant="secondary" size="sm" fullWidth={false} onPress={() => Linking.openURL("tel:108")} />
            <Button title="Call 112" icon={Phone} variant="secondary" size="sm" fullWidth={false} onPress={() => Linking.openURL("tel:112")} />
          </View>
        </Animated.View>

        <Notice tone="error">{error}</Notice>

        <Card index={1}>
          <SectionTitle>Book for a hospital visit</SectionTitle>
          <PressableScale onPress={() => setLocationOpen(true)} style={styles.locationRow} accessibilityLabel="Change pickup location">
            <MapPin size={18} color={palette.red[600]} />
            <View style={styles.flex}>
              <AppText variant="caption" color={palette.slate[500]}>Pickup</AppText>
              <AppText variant="bodyStrong" numberOfLines={1}>{location ? location.label : "Set pickup location"}</AppText>
            </View>
            <LocateFixed size={18} color={palette.slate[400]} />
          </PressableScale>

          <AppText variant="label" color={palette.slate[700]}>Ambulance type</AppText>
          {AMBULANCE_TYPES.map((item) => (
            <PressableScale key={item.value} haptic="selection" onPress={() => setType(item.value)} accessibilityRole="radio" accessibilityState={{ selected: type === item.value }} style={[styles.typeRow, type === item.value && styles.typeOn]}>
              <Siren size={18} color={type === item.value ? palette.red[600] : palette.slate[400]} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{item.label}</AppText>
                <AppText variant="caption" color={palette.slate[500]}>{item.description}</AppText>
              </View>
            </PressableScale>
          ))}

          <AppText variant="label" color={palette.slate[700]}>Hospital</AppText>
          {!location ? (
            <AppText variant="small" color={palette.slate[500]}>Set the pickup location to see nearby hospitals.</AppText>
          ) : hospitalsLoading ? <ActivityIndicator color={palette.red[600]} /> : hospitals.length ? (
            <OptionChips
              options={hospitals.slice(0, 12).map((item, index) => ({ value: String(index), label: `${item.name}${item.emergency ? " · ER" : ""}` }))}
              value={hospital ? String(hospitals.indexOf(hospital)) : ""}
              onChange={(value) => setHospital(hospitals[Number(value)])}
            />
          ) : (
            <AppText variant="small" color={palette.slate[500]}>No hospitals found nearby on the map.</AppText>
          )}
          {hospital ? (
            <View style={styles.hospital}>
              <Building2 size={16} color={palette.slate[500]} />
              <AppText variant="small" color={palette.slate[600]} style={styles.flex}>{hospital.address || hospital.name}</AppText>
            </View>
          ) : null}

          <TextField label="Contact mobile" keyboardType="phone-pad" value={contactMobile} onChangeText={setContactMobile} maxLength={10} />
          <TextField label="Note for the crew (optional)" value={note} onChangeText={setNote} multiline placeholder="e.g. patient can't walk, 3rd floor" />

          {fare ? (
            <View style={styles.fare}>
              <AppText variant="small" color={palette.slate[600]}>Estimated fare{fare.distanceKm ? ` · ${fare.distanceKm} km` : ""}</AppText>
              <AppText style={styles.fareText}>{rupees(fare.estimate)}</AppText>
            </View>
          ) : null}
          <Button title="Request ambulance" icon={Siren} gradient={gradients.red} loading={busy === "book"} onPress={book} />
        </Card>
      </ScrollView>
      <LocationSheet visible={locationOpen} onClose={() => setLocationOpen(false)} />
    </View>
  );
};

// Big pulsing SOS button (the site's ping animation, scaled up).
const SosButton = ({ onPress, busy }) => {
  const ping = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (!reducedMotion) ping.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false));
  }, [ping, reducedMotion]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 1 + ping.value * 0.45 }], opacity: 0.55 * (1 - ping.value) }));
  return (
    <View style={styles.sosOuter}>
      <Animated.View style={[styles.sosRing, ring]} />
      <PressableScale onPress={onPress} disabled={busy} haptic="light" accessibilityLabel="Emergency SOS" style={[styles.sosBtn, shadows.lg]}>
        <LinearGradient colors={[palette.red[600], palette.rose[600]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.sosFill}>
          {busy ? <ActivityIndicator color={palette.white} size="large" /> : <Siren size={40} color={palette.white} />}
          <AppText style={styles.sosText}>SOS</AppText>
        </LinearGradient>
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  activeCard: { backgroundColor: palette.indigo[50], borderColor: palette.indigo[100] },
  sosWrap: { alignItems: "center", gap: 12, paddingVertical: 10 },
  sosOuter: { width: 180, height: 180, alignItems: "center", justifyContent: "center" },
  sosRing: { position: "absolute", width: 160, height: 160, borderRadius: 80, backgroundColor: palette.red[500] },
  sosBtn: { width: 150, height: 150, borderRadius: 75, overflow: "hidden" },
  sosFill: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  sosText: { fontFamily: fonts.extrabold, fontSize: 26, letterSpacing: 3, color: palette.white },
  callRow: { flexDirection: "row", gap: 10 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: palette.rose[50] },
  typeRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: radius.lg, borderWidth: 1.5, borderColor: palette.slate[200] },
  typeOn: { borderColor: palette.red[500], backgroundColor: palette.red[50] },
  hospital: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  fare: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12, borderRadius: radius.lg, backgroundColor: palette.slate[50] },
  fareText: { fontFamily: fonts.extrabold, fontSize: 20, color: palette.slate[900] },
});

export default AmbulanceScreen;
