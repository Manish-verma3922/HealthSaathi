import { useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Briefcase, CalendarDays, Star, Stethoscope, Wifi } from "lucide-react-native";
import { AppText, Badge, BottomSheet, Button, Card, ChipRow, EmptyState, ErrorState, FilterBar, HeaderIconButton, LoadingState, OptionChips, PressableScale, ScreenHeader, ToggleRow, SearchBar } from "@/components/ui";
import DoctorAvatar from "@/components/patient/DoctorAvatar";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { fonts, gradients, palette, radius } from "@/theme";
import { rupees } from "@/utils/format";

// Same filters and sort as the website's doctor directory (components/doctors/doctorsData.js).
const FEES = [
  { value: "", label: "Any price" },
  { value: "under500", label: "Under ₹500", test: (fee) => fee < 500 },
  { value: "500-700", label: "₹500 – 700", test: (fee) => fee >= 500 && fee <= 700 },
  { value: "701-1000", label: "₹701 – 1,000", test: (fee) => fee > 700 && fee <= 1000 },
  { value: "above1000", label: "Over ₹1,000", test: (fee) => fee > 1000 },
];
const EXPERIENCE = [
  { value: "", label: "Any" },
  { value: "0-5", label: "0 – 5 yrs", test: (years) => years <= 5 },
  { value: "6-10", label: "6 – 10 yrs", test: (years) => years >= 6 && years <= 10 },
  { value: "11-15", label: "11 – 15 yrs", test: (years) => years >= 11 && years <= 15 },
  { value: "15+", label: "15+ yrs", test: (years) => years > 15 },
];
const SORTS = [
  { value: "", label: "Recommended" },
  { value: "fee-low", label: "Fee: low to high", compare: (a, b) => a.consultationFee - b.consultationFee },
  { value: "fee-high", label: "Fee: high to low", compare: (a, b) => b.consultationFee - a.consultationFee },
  { value: "experience-high", label: "Most experienced", compare: (a, b) => b.experience - a.experience },
  { value: "experience-low", label: "Least experienced", compare: (a, b) => a.experience - b.experience },
  { value: "rating", label: "Top rated", compare: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0) },
];
const NO_FILTERS = { fee: "", experience: "", online: false, sort: "" };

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
  const [filters, setFilters] = useState(NO_FILTERS);
  const [draft, setDraft] = useState(NO_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);

  const doctors = useMemo(() => {
    const fee = FEES.find((item) => item.value === filters.fee)?.test;
    const years = EXPERIENCE.find((item) => item.value === filters.experience)?.test;
    const compare = SORTS.find((item) => item.value === filters.sort)?.compare;
    const list = (data?.doctors ?? []).filter((doctor) => (!fee || fee(doctor.consultationFee))
      && (!years || years(doctor.experience))
      && (!filters.online || doctor.isAvailableNow));
    return compare ? [...list].sort(compare) : list;
  }, [data, filters]);
  const onlineCount = (data?.doctors ?? []).filter((doctor) => doctor.isAvailableNow).length;

  const clear = (key) => setFilters((current) => ({ ...current, [key]: NO_FILTERS[key] }));
  const active = [
    filters.online && { key: "online", label: "Online now", clear: () => clear("online") },
    filters.fee && { key: "fee", label: FEES.find((item) => item.value === filters.fee).label, clear: () => clear("fee") },
    filters.experience && { key: "experience", label: `${EXPERIENCE.find((item) => item.value === filters.experience).label} experience`, clear: () => clear("experience") },
    filters.sort && { key: "sort", label: SORTS.find((item) => item.value === filters.sort).label, clear: () => clear("sort") },
  ].filter(Boolean);
  const openSheet = () => {
    setDraft(filters);
    setSheetOpen(true);
  };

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
            <FilterBar active={active} onOpen={openSheet} />
            {onlineCount > 0 && !filters.online ? (
              <PressableScale onPress={() => setFilters((current) => ({ ...current, online: true }))} style={styles.onlineBanner} accessibilityLabel={`${onlineCount} doctors online now`}>
                <View style={styles.liveDot} />
                <AppText variant="label" color={palette.emerald[700]} style={styles.flex}>{onlineCount} {onlineCount === 1 ? "doctor is" : "doctors are"} online now — consult in minutes</AppText>
                <Wifi size={16} color={palette.emerald[600]} />
              </PressableScale>
            ) : null}
            {!loading && !error ? <AppText variant="caption" color={palette.slate[500]} style={styles.pad}>{doctors.length} {doctors.length === 1 ? "doctor" : "doctors"} found</AppText> : null}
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
          <EmptyState icon={Stethoscope} title="No doctors found" message={active.length ? "Try removing a filter." : "Try another name or specialty."} gradient={gradients.blue} action={active.length ? "Clear filters" : undefined} onAction={() => setFilters(NO_FILTERS)} />
        }
      />
      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filter doctors"
        subtitle="Narrow down by fee, experience and availability"
        footer={(
          <>
            <View style={styles.flex}><Button title="Reset" variant="secondary" onPress={() => setDraft(NO_FILTERS)} /></View>
            <View style={styles.flex}><Button title="Show doctors" onPress={() => { setFilters(draft); setSheetOpen(false); }} /></View>
          </>
        )}
      >
        <ToggleRow label="Only doctors online now" value={draft.online} onChange={(online) => setDraft((current) => ({ ...current, online }))} dot />
        <OptionChips label="Consultation fee" options={FEES} value={draft.fee} onChange={(fee) => setDraft((current) => ({ ...current, fee }))} />
        <OptionChips label="Experience" options={EXPERIENCE} value={draft.experience} onChange={(experience) => setDraft((current) => ({ ...current, experience }))} />
        <OptionChips label="Sort by" options={SORTS} value={draft.sort} onChange={(sort) => setDraft((current) => ({ ...current, sort }))} />
      </BottomSheet>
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
  onlineBanner: { marginHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 11, borderRadius: radius.lg, backgroundColor: palette.emerald[50], borderWidth: 1, borderColor: "#a7f3d0" },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: palette.emerald[500] },
});

export default DoctorsScreen;
