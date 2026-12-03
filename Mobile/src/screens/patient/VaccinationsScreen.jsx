import { useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Syringe } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, LoadingState, PressableScale, ScreenHeader } from "@/components/ui";
import PersonChips from "@/components/patient/PersonChips";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { gradients, palette } from "@/theme";
import { formatDate, istDate } from "@/utils/format";

const STATUS = { given: ["Given", "success"], overdue: ["Overdue", "danger"], due_soon: ["Due soon", "warning"], upcoming: ["Upcoming", "neutral"] };

// A child's vaccines by age with due dates; reminders come 3 days before and on the day.
const VaccinationsScreen = () => {
  const router = useRouter();
  const { token } = useAuth();
  const [memberId, setMemberId] = useState("");
  const { data, error, loading, refreshing, refresh, reload } = useApi(`/vaccinations${memberId ? `?member=${memberId}` : ""}`);
  const [busy, setBusy] = useState("");

  const mark = async (dose, given) => {
    setBusy(dose.key);
    try {
      const today = istDate();
      await api.put(`/vaccinations/${dose.key}`, { ...(memberId && { memberId }), givenOn: given ? (dose.dueDate < today ? dose.dueDate : today) : null }, { token });
      reload();
    } catch (err) {
      Alert.alert("Could not save", err.message);
    } finally {
      setBusy("");
    }
  };

  const groups = (data?.schedule ?? []).reduce((all, dose) => {
    const last = all[all.length - 1];
    if (last?.age === dose.age) last.doses.push(dose);
    else all.push({ age: dose.age, doses: [dose] });
    return all;
  }, []);

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Vaccinations" subtitle="Your child's vaccine schedule" gradient={gradients.emerald} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.emerald[600]} />}>
        <PersonChips label="Schedule for" value={memberId} onChange={setMemberId} />
        {loading ? <LoadingState rows={3} /> : error ? <ErrorState message={error} onRetry={reload} /> : data?.needsDateOfBirth ? (
          <EmptyState icon={Syringe} title="Date of birth needed" message={`Add ${data.name}'s date of birth to see the schedule.`} action="Open My family" onAction={() => router.push("/patient/family")} gradient={gradients.emerald} />
        ) : (
          <>
            {data && !data.isChild ? <AppText variant="small" color={palette.slate[600]}>This schedule is for children up to 18 years. Choose a child above.</AppText> : null}
            {groups.map((group, index) => (
              <Card key={group.age} index={index}>
                <AppText variant="h3">{`${group.age} · due ${formatDate(group.doses[0].dueDate)}`}</AppText>
                {group.doses.map((dose) => (
                  <View key={dose.key} style={styles.dose}>
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong">{dose.name}</AppText>
                      <AppText variant="caption" color={palette.slate[500]}>{`Protects against ${dose.protectsAgainst}`}</AppText>
                    </View>
                    <Badge label={STATUS[dose.status][0]} tone={STATUS[dose.status][1]} />
                    {dose.status === "given" ? (
                      <PressableScale onPress={() => mark(dose, false)} accessibilityLabel={`Undo ${dose.name}`}><AppText variant="caption" color={palette.slate[500]}>Undo</AppText></PressableScale>
                    ) : (
                      <Button title="Given" size="sm" fullWidth={false} gradient={gradients.emerald} loading={busy === dose.key} onPress={() => mark(dose, true)} accessibilityLabel={`Mark ${dose.name} as given`} />
                    )}
                  </View>
                ))}
              </Card>
            ))}
            {data?.source ? <AppText variant="caption" color={palette.slate[500]}>{data.source}</AppText> : null}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  dose: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: palette.slate[100] },
});

export default VaccinationsScreen;
