import { useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { AlertTriangle, CalendarDays, FileText, FileUp, Pencil, Stethoscope, Trash2 } from "lucide-react-native";
import { AppText, Button, Card, ErrorState, LoadingState, Notice, OptionChips, PressableScale, ScreenHeader, SectionTitle, TextField } from "@/components/ui";
import AbhaCard from "@/components/patient/AbhaCard";
import SignInCard from "@/components/patient/SignInCard";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { gradients, palette } from "@/theme";
import { formatDate } from "@/utils/format";
import { openProtectedFile, pickDocument } from "@/utils/files";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const GENDERS = { male: "Male", female: "Female", other: "Other", prefer_not_to_say: "Prefer not to say" };
const RECORD_LABELS = {
  lab_report: "Lab report",
  scan: "Scan / X-ray",
  discharge_summary: "Discharge summary",
  prescription: "Prescription",
  vaccination: "Vaccination",
  other: "Other",
};
const personLine = (person) => [
  person.age !== null && person.age !== undefined && `${person.age} years`,
  GENDERS[person.gender],
  person.bloodGroup,
  person.heightCm && `${person.heightCm} cm`,
  person.weightKg && `${person.weightKg} kg`,
].filter(Boolean).join(" · ");
const toList = (text) => text.split(",").map((item) => item.trim()).filter(Boolean);

const ProfileForm = ({ person, busy, onSave, onCancel }) => {
  const [values, setValues] = useState({
    bloodGroup: person.bloodGroup || "",
    heightCm: person.heightCm ? String(person.heightCm) : "",
    weightKg: person.weightKg ? String(person.weightKg) : "",
    allergies: person.allergies.join(", "),
    chronicConditions: person.chronicConditions.join(", "),
    currentMedications: person.currentMedications.join(", "),
  });
  const set = (key) => (value) => setValues((current) => ({ ...current, [key]: value }));
  const save = () => onSave({
    bloodGroup: values.bloodGroup,
    heightCm: values.heightCm ? Number(values.heightCm) : "",
    weightKg: values.weightKg ? Number(values.weightKg) : "",
    allergies: toList(values.allergies),
    chronicConditions: toList(values.chronicConditions),
    currentMedications: toList(values.currentMedications),
  });
  return (
    <View style={styles.form}>
      <OptionChips label="Blood group" options={BLOOD_GROUPS.map((group) => ({ value: group, label: group }))} value={values.bloodGroup} onChange={set("bloodGroup")} />
      <View style={styles.row}>
        <View style={styles.flex}><TextField label="Height (cm)" value={values.heightCm} onChangeText={set("heightCm")} keyboardType="number-pad" /></View>
        <View style={styles.flex}><TextField label="Weight (kg)" value={values.weightKg} onChangeText={set("weightKg")} keyboardType="decimal-pad" /></View>
      </View>
      <TextField label="Allergies (comma separated)" value={values.allergies} onChangeText={set("allergies")} placeholder="e.g. Penicillin, peanuts" />
      <TextField label="Long-term conditions" value={values.chronicConditions} onChangeText={set("chronicConditions")} placeholder="e.g. Diabetes, asthma" />
      <TextField label="Medicines taken regularly" value={values.currentMedications} onChangeText={set("currentMedications")} placeholder="e.g. Metformin 500" />
      <Button title="Save" loading={busy} onPress={save} />
      <Button title="Cancel" variant="ghost" onPress={onCancel} />
    </View>
  );
};

const UploadForm = ({ busy, onUpload }) => {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("lab_report");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const choose = () => pickDocument().then((picked) => {
    if (picked) {
      setFile(picked);
      if (!title) setTitle(picked.fileName.replace(/\.[^.]+$/, ""));
    }
  }).catch((err) => setError(err.message));
  const upload = async () => {
    if (!file) return setError("Choose a PDF or photo first.");
    if (!title.trim()) return setError("Give the report a name.");
    setError("");
    const ok = await onUpload({ ...file, title: title.trim(), category });
    if (ok) {
      setFile(null);
      setTitle("");
    }
    return undefined;
  };
  return (
    <View style={styles.form}>
      <Button title={file ? file.fileName : "Choose report (PDF / photo)"} icon={FileUp} variant="secondary" onPress={choose} />
      {file ? (
        <>
          <TextField label="Report name" value={title} onChangeText={setTitle} placeholder="e.g. Blood test March" />
          <OptionChips label="Type" options={Object.entries(RECORD_LABELS).map(([value, label]) => ({ value, label }))} value={category} onChange={setCategory} />
          <Button title="Upload report" icon={FileUp} loading={busy} onPress={upload} />
        </>
      ) : null}
      <Notice tone="error">{error}</Notice>
    </View>
  );
};

// Health profile, reports and past consultations for the patient and their family, like the website.
const HealthRecordsScreen = () => {
  const router = useRouter();
  const { token, user } = useAuth();
  const isPatient = user?.role === "patient";
  const [memberId, setMemberId] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const { data: family } = useApi(isPatient ? "/family" : null);
  const { data, error, loading, refreshing, refresh, reload } = useApi(isPatient ? `/health-records${memberId ? `?member=${memberId}` : ""}` : null);
  const members = family?.members ?? [];
  const person = data?.person;

  const run = async (task) => {
    setBusy(true);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await task();
      if (result?.message) setMessage({ tone: "success", text: result.message });
      await reload();
      return true;
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const open = (path, fileName) => openProtectedFile(path, token, fileName).catch((err) => setMessage({ tone: "error", text: err.message }));
  const saveProfile = (values) => run(async () => {
    const result = await api.patch("/health-records/profile", { ...values, member: memberId || undefined }, { token });
    setEditing(false);
    return result;
  });
  const upload = (body) => run(() => api.post("/health-records/records", { ...body, member: memberId || undefined }, { token }));
  const remove = (record) => Alert.alert(`Delete "${record.title}"?`, "This report will be removed from your health records.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => run(() => api.delete(`/health-records/records/${record._id}`, { token })) },
  ]);

  if (!isPatient) {
    return (
      <View style={styles.flex}>
        <ScreenHeader title="Health records" subtitle="Reports, prescriptions & ABHA" gradient={gradients.rose} />
        <View style={styles.content}><SignInCard title="Sign in to see your health records" message="Your consultations, prescriptions, reports and health details in one place." /></View>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Health records" subtitle="Doctors you consult can see these" gradient={gradients.rose} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.pink[600]} />}>
        <AbhaCard />
        {members.length ? (
          <OptionChips
            label="Whose records"
            options={[{ value: "", label: "Myself" }, ...members.map((member) => ({ value: member._id, label: member.fullName }))]}
            value={memberId}
            onChange={(value) => {
              setEditing(false);
              setMemberId(value);
            }}
          />
        ) : null}
        <Notice tone={message.tone}>{message.text}</Notice>

        {loading ? <LoadingState rows={3} /> : error ? <ErrorState message={error} onRetry={reload} /> : person ? (
          <>
            <Card>
              <View style={styles.row}>
                <AppText variant="h3" style={styles.flex}>{person.fullName}</AppText>
                {!editing ? (
                  <PressableScale onPress={() => setEditing(true)} accessibilityLabel="Edit health profile" style={styles.iconButton}><Pencil size={18} color={palette.indigo[600]} /></PressableScale>
                ) : null}
              </View>
              {editing ? (
                <ProfileForm person={person} busy={busy} onSave={saveProfile} onCancel={() => setEditing(false)} />
              ) : (
                <>
                  <AppText variant="small" color={palette.slate[600]}>{personLine(person) || "Add blood group, height and weight."}</AppText>
                  <View style={[styles.allergy, person.allergies.length ? styles.allergyOn : null]}>
                    <View style={styles.row}><AlertTriangle size={15} color={person.allergies.length ? palette.red[600] : palette.slate[500]} /><AppText variant="label">Allergies</AppText></View>
                    <AppText variant="small">{person.allergies.join(", ") || "None recorded"}</AppText>
                  </View>
                  <AppText variant="small"><AppText variant="label">Conditions: </AppText>{person.chronicConditions.join(", ") || "None recorded"}</AppText>
                  <AppText variant="small"><AppText variant="label">Regular medicines: </AppText>{person.currentMedications.join(", ") || "None recorded"}</AppText>
                </>
              )}
            </Card>

            <SectionTitle>{`Reports (${data.records.length})`}</SectionTitle>
            <Card>
              <UploadForm busy={busy} onUpload={upload} />
              {data.records.map((record) => (
                <View key={record._id} style={styles.recordRow}>
                  <FileText size={20} color={palette.indigo[600]} />
                  <PressableScale style={styles.flex} onPress={() => open(`/health-records/records/${record._id}/file`, record.fileName || `${record.title}.pdf`)} accessibilityLabel={`Open ${record.title}`}>
                    <AppText variant="bodyStrong" numberOfLines={1}>{record.title}</AppText>
                    <AppText variant="caption" color={palette.slate[500]}>{`${RECORD_LABELS[record.category] ?? "Report"} · ${formatDate(record.recordDate || record.createdAt)}`}</AppText>
                  </PressableScale>
                  <PressableScale onPress={() => remove(record)} accessibilityLabel={`Delete ${record.title}`} style={styles.iconButton}><Trash2 size={18} color={palette.slate[400]} /></PressableScale>
                </View>
              ))}
              {data.uploadedPrescriptions?.map((item) => (
                <PressableScale key={item._id} style={styles.recordRow} onPress={() => open(`/prescriptions/${item._id}/file`, item.fileName)} accessibilityLabel={`Open ${item.fileName}`}>
                  <FileText size={20} color={palette.slate[400]} />
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong" numberOfLines={1}>{item.fileName}</AppText>
                    <AppText variant="caption" color={palette.slate[500]}>{`Prescription you uploaded · ${formatDate(item.createdAt)}`}</AppText>
                  </View>
                </PressableScale>
              ))}
            </Card>

            <SectionTitle>{`Consultations (${data.consultations.length})`}</SectionTitle>
            {data.consultations.length ? data.consultations.map((visit, index) => (
              <Card key={visit._id} index={index}>
                <View style={styles.row}><CalendarDays size={14} color={palette.slate[400]} /><AppText variant="caption" color={palette.slate[500]}>{formatDate(visit.completedAt || visit.scheduledAt)}</AppText></View>
                <AppText variant="bodyStrong">{`${visit.doctor?.name ?? "Doctor"} · ${visit.doctor?.specialization ?? ""}`}</AppText>
                {visit.patientNote ? <AppText variant="small" color={palette.slate[600]}>{`Reason: ${visit.patientNote}`}</AppText> : null}
                {visit.ePrescription?.diagnosis ? <AppText variant="small">{`Diagnosis: ${visit.ePrescription.diagnosis}`}</AppText> : null}
                {visit.ePrescription?.items?.length ? <AppText variant="small" color={palette.slate[700]}>{visit.ePrescription.items.map((item) => `${item.name}${item.dosage ? ` ${item.dosage}` : ""}`).join(", ")}</AppText> : null}
                {!visit.ePrescription?.issuedAt && visit.doctorNote ? <AppText variant="small" color={palette.emerald[700]}>{`Advice: ${visit.doctorNote}`}</AppText> : null}
                {visit.ePrescription?.file ? (
                  <Button title="Prescription" icon={FileText} size="sm" variant="secondary" fullWidth={false} onPress={() => open(`/prescriptions/${visit.ePrescription.file}/file`, `prescription-${visit._id}.pdf`)} />
                ) : null}
              </Card>
            )) : (
              <Card>
                <AppText variant="small" color={palette.slate[600]}>No consultations yet.</AppText>
                <Button title="Find a doctor" icon={Stethoscope} size="sm" variant="secondary" fullWidth={false} onPress={() => router.push("/patient/doctors")} />
              </Card>
            )}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 60 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  form: { gap: 12 },
  iconButton: { padding: 6 },
  allergy: { gap: 2, padding: 10, borderRadius: 12, backgroundColor: palette.slate[50] },
  allergyOn: { backgroundColor: palette.red[50] },
  recordRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: palette.slate[100] },
});

export default HealthRecordsScreen;
