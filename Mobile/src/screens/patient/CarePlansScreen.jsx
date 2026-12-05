import { useState } from "react";
import { Alert, Modal, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { CheckCircle2, HeartPulse, ShieldCheck, X } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, LoadingState, Notice, OptionChips, PressableScale, ScreenHeader, SectionTitle, TextField } from "@/components/ui";
import PersonChips from "@/components/patient/PersonChips";
import SignInCard from "@/components/patient/SignInCard";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { gradients, palette } from "@/theme";
import { formatDate, rupees } from "@/utils/format";

const CONDITION = { diabetes: "Diabetes", blood_pressure: "Blood pressure", heart: "Heart", thyroid: "Thyroid", general: "General health" };
const STATUS = {
  requested: ["Waiting for our call", "warning"],
  active: ["Active", "success"],
  expired: ["Ended", "neutral"],
  cancelled: ["Cancelled", "neutral"],
};

// Monthly programmes for long-term conditions: follow-ups, tests and medicine discounts.
const CarePlansScreen = () => {
  const router = useRouter();
  const { token, user } = useAuth();
  const isPatient = user?.role === "patient";
  const { data: catalogue, loading } = useApi("/care-plans", { auth: false });
  const { data: mine, refreshing, refresh, reload } = useApi(isPatient ? "/care-plans/mine" : null);
  const [chosen, setChosen] = useState(null);
  const [form, setForm] = useState({ months: 3, memberId: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const plans = catalogue?.plans ?? [];
  const months = catalogue?.months ?? [1, 3, 6, 12];
  const enrollments = mine?.enrollments ?? [];

  const enroll = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api.post("/care-plans/enroll", { planId: chosen._id, months: form.months, notes: form.notes, ...(form.memberId && { memberId: form.memberId }) }, { token });
      setChosen(null);
      setMessage({ tone: "success", text: result.message });
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const cancel = (enrollment) => Alert.alert("Cancel this request?", "Our care team will not call you about it.", [
    { text: "Keep it", style: "cancel" },
    {
      text: "Cancel request",
      style: "destructive",
      onPress: () => api.patch(`/care-plans/mine/${enrollment._id}/cancel`, undefined, { token })
        .then((result) => {
          setMessage({ tone: "success", text: result.message });
          reload();
        })
        .catch((err) => setMessage({ tone: "error", text: err.message })),
    },
  ]);

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Care plans" subtitle="Diabetes, BP & long-term care" gradient={gradients.teal} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.emerald[600]} />}>
        <Notice tone={message.tone}>{message.text}</Notice>
        {enrollments.length ? <SectionTitle>My plans</SectionTitle> : null}
        {enrollments.map((enrollment, index) => {
          const [label, tone] = STATUS[enrollment.status] ?? [enrollment.status, "neutral"];
          return (
            <Card key={enrollment._id} index={index}>
              <View style={styles.row}>
                <AppText variant="bodyStrong" style={styles.flex}>{`${enrollment.planName} · ${enrollment.personName}`}</AppText>
                <Badge label={label} tone={tone} />
              </View>
              <AppText variant="small" color={palette.slate[600]}>
                {`${enrollment.months} month${enrollment.months > 1 ? "s" : ""} · ${rupees(enrollment.total)}${enrollment.status === "active" && enrollment.endsOn ? ` · until ${formatDate(enrollment.endsOn)}` : ""}`}
              </AppText>
              {enrollment.adminNote ? <AppText variant="caption" color={palette.slate[500]}>{enrollment.adminNote}</AppText> : null}
              {enrollment.status === "requested" ? <Button title="Cancel request" size="sm" variant="ghost" fullWidth={false} onPress={() => cancel(enrollment)} /> : null}
              {enrollment.status === "active" ? <Button title="Book follow-up" size="sm" variant="secondary" fullWidth={false} onPress={() => router.push("/patient/doctors")} /> : null}
            </Card>
          );
        })}

        <SectionTitle>Plans</SectionTitle>
        {loading ? <LoadingState rows={3} /> : plans.length ? plans.map((plan, index) => (
          <Card key={plan._id} index={index}>
            <Badge label={CONDITION[plan.condition] ?? "Care plan"} tone="success" />
            <AppText variant="h3">{plan.name}</AppText>
            {plan.description ? <AppText variant="small" color={palette.slate[600]}>{plan.description}</AppText> : null}
            {plan.benefits.map((benefit) => (
              <View key={benefit} style={styles.benefit}>
                <CheckCircle2 size={15} color={palette.emerald[600]} />
                <AppText variant="small" style={styles.flex}>{benefit}</AppText>
              </View>
            ))}
            <View style={styles.row}>
              <AppText variant="h3" style={styles.flex}>{`${rupees(plan.monthlyPrice)} / month`}</AppText>
              <Button title="Join" size="sm" fullWidth={false} gradient={gradients.teal} onPress={() => { setError(""); setChosen(plan); }} accessibilityLabel={`Join ${plan.name}`} />
            </View>
          </Card>
        )) : <EmptyState icon={HeartPulse} title="Coming soon" message="Care plans will appear here soon." gradient={gradients.teal} />}
      </ScrollView>

      <Modal visible={Boolean(chosen)} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setChosen(null)}>
        {chosen ? (
          <SafeAreaView style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <AppText variant="h2" style={styles.flex}>{`Join ${chosen.name}`}</AppText>
              <PressableScale onPress={() => setChosen(null)} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></PressableScale>
            </View>
            <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
              {!isPatient ? (
                <SignInCard title={`Sign in to join ${chosen.name}`} message="Use a patient account to join a care plan." />
              ) : (
                <>
                  <PersonChips value={form.memberId} onChange={(value) => setForm({ ...form, memberId: value })} />
                  <OptionChips
                    label="For how long"
                    options={months.map((count) => ({ value: count, label: `${count} month${count > 1 ? "s" : ""} · ${rupees(chosen.monthlyPrice * count)}` }))}
                    value={form.months}
                    onChange={(value) => setForm({ ...form, months: value })}
                  />
                  <TextField label="Anything we should know? (optional)" value={form.notes} onChangeText={(value) => setForm({ ...form, notes: value })} placeholder="e.g. on insulin, last HbA1c 8.2" maxLength={500} multiline />
                  <View style={styles.row}>
                    <ShieldCheck size={15} color={palette.slate[500]} />
                    <AppText variant="caption" color={palette.slate[500]} style={styles.flex}>Nothing is charged now. Our care team calls you to explain the plan and take payment.</AppText>
                  </View>
                  <Notice tone="error">{error}</Notice>
                  <Button title="Send request" icon={HeartPulse} gradient={gradients.teal} loading={busy} onPress={enroll} />
                </>
              )}
            </ScrollView>
          </SafeAreaView>
        ) : null}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 60 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  benefit: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  sheet: { flex: 1, backgroundColor: palette.slate[50] },
  sheetHeader: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  sheetBody: { padding: 16, gap: 14, paddingBottom: 60 },
});

export default CarePlansScreen;
