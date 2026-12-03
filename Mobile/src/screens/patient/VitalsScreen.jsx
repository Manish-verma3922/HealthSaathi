import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Activity } from "lucide-react-native";
import { AppText, Badge, Button, Card, ChipRow, ErrorState, LoadingState, Notice, OptionChips, ScreenHeader, SectionTitle, TextField } from "@/components/ui";
import PersonChips from "@/components/patient/PersonChips";
import TrendChart from "@/components/patient/TrendChart";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { gradients, palette } from "@/theme";
import { formatDateTime } from "@/utils/format";

const TABS = [
  { value: "bp", label: "Blood pressure", unit: "mmHg", band: [80, 130], series: [{ key: "systolic", label: "Upper", color: "#e11d48" }, { key: "diastolic", label: "Lower", color: "#4f46e5" }] },
  { value: "sugar", label: "Sugar", unit: "mg/dL", band: [70, 140], series: [{ key: "value", label: "Sugar", color: "#d97706" }] },
  { value: "weight", label: "Weight", unit: "kg", series: [{ key: "value", label: "Weight", color: "#0891b2" }] },
  { value: "pulse", label: "Pulse", unit: "bpm", band: [60, 100], series: [{ key: "value", label: "Pulse", color: "#db2777" }] },
  { value: "spo2", label: "Oxygen", unit: "%", band: [95, 100], series: [{ key: "value", label: "SpO₂", color: "#059669" }] },
  { value: "temperature", label: "Temperature", unit: "°F", band: [97, 99.5], series: [{ key: "value", label: "Temperature", color: "#ea580c" }] },
];
const FLAG = { normal: ["Normal", "success"], watch: ["Slightly high", "warning"], high: ["High", "warning"], very_high: ["Very high", "danger"], low: ["Low", "info"] };
const CONTEXTS = [{ value: "fasting", label: "Fasting" }, { value: "after_meal", label: "After meal" }, { value: "random", label: "Random" }];
const valueText = (reading) => (reading.type === "bp" ? `${reading.systolic}/${reading.diastolic}` : `${reading.value}`);

// Home BP, sugar, weight, pulse, oxygen and temperature with a trend chart.
const VitalsScreen = () => {
  const { token } = useAuth();
  const [memberId, setMemberId] = useState("");
  const [tab, setTab] = useState("bp");
  const [form, setForm] = useState({ systolic: "", diastolic: "", value: "", context: "fasting" });
  const [notice, setNotice] = useState({ tone: "info", text: "" });
  const [saving, setSaving] = useState(false);
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/vitals?days=180${memberId ? `&member=${memberId}` : ""}`);
  const current = TABS.find((item) => item.value === tab);
  const readings = useMemo(() => (data?.readings ?? []).filter((reading) => reading.type === tab), [data, tab]);
  const points = useMemo(() => [...readings].reverse().map((reading) => ({ at: reading.takenAt, values: reading.type === "bp" ? { systolic: reading.systolic, diastolic: reading.diastolic } : { value: reading.value } })), [readings]);

  const save = async () => {
    setSaving(true);
    setNotice({ tone: "info", text: "" });
    try {
      const body = tab === "bp"
        ? { type: tab, systolic: Number(form.systolic), diastolic: Number(form.diastolic) }
        : { type: tab, value: Number(form.value), ...(tab === "sugar" && { context: form.context }) };
      const result = await api.post("/vitals", { ...body, ...(memberId && { memberId }) }, { token });
      setNotice({ tone: result.reading.flag === "normal" ? "success" : "warning", text: result.message });
      setForm((prev) => ({ ...prev, systolic: "", diastolic: "", value: "" }));
      reload();
    } catch (err) {
      setNotice({ tone: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader title="BP & sugar tracker" subtitle="Your doctor sees these in consultations" gradient={gradients.rose} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.pink[600]} />}>
        <PersonChips label="Readings of" value={memberId} onChange={setMemberId} />
        <ChipRow options={TABS.map(({ value, label }) => ({ value, label }))} value={tab} onChange={setTab} />
        <Card index={0}>
          <SectionTitle>{`Add ${current.label.toLowerCase()} (${current.unit})`}</SectionTitle>
          {tab === "bp" ? (
            <View style={styles.row}>
              <TextField style={styles.flex} label="Upper" keyboardType="number-pad" value={form.systolic} onChangeText={(value) => setForm({ ...form, systolic: value })} placeholder="120" />
              <TextField style={styles.flex} label="Lower" keyboardType="number-pad" value={form.diastolic} onChangeText={(value) => setForm({ ...form, diastolic: value })} placeholder="80" />
            </View>
          ) : (
            <TextField label={current.label} keyboardType="decimal-pad" value={form.value} onChangeText={(value) => setForm({ ...form, value })} />
          )}
          {tab === "sugar" ? <OptionChips options={CONTEXTS} value={form.context} onChange={(value) => setForm({ ...form, context: value })} /> : null}
          <Notice tone={notice.tone}>{notice.text}</Notice>
          <Button title="Save reading" icon={Activity} gradient={gradients.rose} loading={saving} onPress={save} />
        </Card>
        {loading ? <LoadingState rows={2} /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <Card index={1}>
            <SectionTitle>Trend (last 6 months)</SectionTitle>
            <TrendChart points={points} series={current.series} band={current.band} />
            {readings.slice(0, 10).map((reading) => (
              <View key={reading._id} style={styles.reading}>
                <AppText variant="caption" color={palette.slate[500]} style={styles.flex}>{formatDateTime(reading.takenAt)}</AppText>
                <AppText variant="bodyStrong">{`${valueText(reading)} ${current.unit}`}</AppText>
                <Badge label={FLAG[reading.flag]?.[0] ?? reading.flag} tone={FLAG[reading.flag]?.[1]} />
              </View>
            ))}
          </Card>
        )}
        <AppText variant="caption" color={palette.slate[500]}>Ranges are general guides for adults. Your doctor will tell you what is right for you.</AppText>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  row: { flexDirection: "row", gap: 10 },
  reading: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: palette.slate[100] },
});

export default VitalsScreen;
