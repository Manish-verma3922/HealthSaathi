import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronDown, LocateFixed, MapPin, X } from "lucide-react-native";
import { AppText, Button, Notice, PressableScale, SearchBar } from "@/components/ui";
import { api } from "@/api/client";
import { useLocation } from "@/context/LocationContext";
import { palette, radius } from "@/theme";

// "Delivering to …" pill on dark headers; opens a sheet to use GPS or search a place.
const LocationBar = () => {
  const { location } = useLocation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <PressableScale onPress={() => setOpen(true)} accessibilityLabel="Change location" style={styles.pill}>
        <MapPin size={15} color={palette.cyan[300]} />
        <AppText variant="small" color={palette.white} numberOfLines={1} style={styles.flex}>
          {location ? location.label : "Set your location to see nearby services"}
        </AppText>
        <ChevronDown size={15} color="rgba(255,255,255,0.7)" />
      </PressableScale>
      <LocationSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
};

export const LocationSheet = ({ visible, onClose }) => {
  const { detectLocation, setLocation, locating, error } = useLocation();
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const search = async (text) => {
    setQuery(text);
    if (text.trim().length < 3) {
      setPlaces([]);
      return;
    }
    setSearching(true);
    setSearchError("");
    try {
      const result = await api.get(`/location/search?q=${encodeURIComponent(text.trim())}`);
      setPlaces(result.places ?? []);
    } catch (err) {
      setSearchError(err.message);
    } finally {
      setSearching(false);
    }
  };

  const useGps = async () => {
    if (await detectLocation()) onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <AppText variant="h2">Your location</AppText>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></Pressable>
        </View>
        <Button title="Use my current location" icon={LocateFixed} loading={locating} onPress={useGps} />
        <Notice tone="error">{error}</Notice>
        <SearchBar value={query} onChangeText={search} placeholder="Search area, locality or city" />
        <Notice tone="error">{searchError}</Notice>
        {searching ? <ActivityIndicator color={palette.indigo[600]} /> : null}
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.results}>
          {places.map((place) => (
            <PressableScale
              key={`${place.latitude},${place.longitude}`}
              onPress={() => {
                setLocation({ latitude: place.latitude, longitude: place.longitude, label: place.label, displayName: place.displayName });
                onClose();
              }}
              style={styles.place}
            >
              <MapPin size={18} color={palette.indigo[600]} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={1}>{place.label}</AppText>
                <AppText variant="caption" color={palette.slate[500]} numberOfLines={2}>{place.displayName}</AppText>
              </View>
            </PressableScale>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pill: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.full, backgroundColor: "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  sheet: { flex: 1, padding: 16, gap: 14, backgroundColor: palette.slate[50] },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  results: { gap: 8, paddingBottom: 40 },
  place: { flexDirection: "row", gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[100] },
});

export default LocationBar;
