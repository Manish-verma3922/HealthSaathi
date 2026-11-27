import { useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Briefcase, CalendarDays, Star, Stethoscope } from "lucide-react-native";
import { AppText, Badge, Card, ChipRow, EmptyState, ErrorState, HeaderIconButton, LoadingState, ScreenHeader, SearchBar } from "@/components/ui";
import DoctorAvatar from "@/components/patient/DoctorAvatar";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { fonts, gradients, palette } from "@/theme";
import { rupees } from "@/utils/format";

const DoctorsScreen = () => {
  const router = useRouter();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [specialty, setSpecialty] = useState("All");
  const { data: all } = useApi("/doctors", { auth: false });
  const query = [search.trim() && `search=${encodeURIComponent(search.trim())}`, specialty !== "All" && `specialization=${encodeURIComponent(specialty)}`].filter(Boolean).join("&");
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/doctors?${query}`, { auth: false });

  const specialties = useMemo(() => {
    const names = [...new Set((all?.doctors ?? []).map((doctor) => doctor.specialization).filter(Boolean))].sort();
    return [{ value: "All", label: "All" }, ...names.map((name) => ({ value: name, label: name }))];
  }, [all]);
  const doctors = data?.doctors ?? [];

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Doctors"
        subtitle="Consult online or book a clinic visit"
        gradient={gradients.blue}
        back={false}
        right={user ? <HeaderIconButton icon={CalendarDays} label="My appointments" onPress={() => router.push("/patient/appointments")} /> : null}
      />
      <FlatList
        data={loading || error ? [] : doctors}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            <View style={styles.pad}><SearchBar value={search} onChangeText={setSearch} placeholder="Search doctor or specialty" /></View>
            <ChipRow options={specialties} value={specialty} onChange={setSpecialty} />
          </View>
        )}
        renderItem={({ item, index }) => (
          <Card index={index} onPress={() => router.push(`/patient/doctor/${item._id}`)} style={styles.card} accessibilityLabel={`${item.name}, ${item.specialization}`}>
            <View style={styles.row}>
              <DoctorAvatar doctor={item} online={item.isAvailableNow} />
              <View style={styles.body}>
                <AppText variant="bodyStrong" numberOfLines={1}>{item.name}</AppText>
                <AppText variant="small" color={palette.indigo[600]} numberOfLines={1}>{item.specialization}</AppText>
                <AppText variant="caption" color={palette.slate[500]} numberOfLines={1}>{item.qualification}</AppText>
              </View>
            </View>
            <View style={styles.meta}>
              <View style={styles.metaItem}><Briefcase size={13} color={palette.slate[400]} /><AppText variant="caption" color={palette.slate[600]}>{item.experience} yrs</AppText></View>
              {item.reviewCount ? (
                <View style={styles.metaItem}><Star size={13} color={palette.amber[500]} fill={palette.amber[400]} /><AppText variant="caption" color={palette.slate[600]}>{Number(item.rating).toFixed(1)} ({item.reviewCount})</AppText></View>
              ) : null}
              {item.isAvailableNow ? <Badge label="Online now" tone="success" /> : null}
              <AppText style={styles.fee}>{rupees(item.consultationFee)}</AppText>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={Stethoscope} title="No doctors found" message="Try another name or specialty." gradient={gradients.blue} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingBottom: 130 },
  header: { gap: 12, paddingVertical: 14 },
  pad: { paddingHorizontal: 16 },
  gap: { height: 12 },
  card: { marginHorizontal: 16 },
  row: { flexDirection: "row", gap: 14, alignItems: "center" },
  body: { flex: 1, gap: 2 },
  meta: { flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  fee: { marginLeft: "auto", fontFamily: fonts.extrabold, fontSize: 16, color: palette.slate[900] },
});

export default DoctorsScreen;
