import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ChevronLeft, ChevronRight, Ticket } from "lucide-react-native";
import { AppText, Button, Card, PressableScale } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { palette, radius } from "@/theme";

// Doctor: "Now serving" token for today's clinic visits with next / previous.
export const DoctorQueueCard = () => {
  const { token } = useAuth();
  const { data, reload } = useApi("/doctor/queue", { pollMs: 30000 });
  const [busy, setBusy] = useState(false);
  const tokens = data?.tokens ?? [];
  if (!tokens.length) return null;
  const current = data.current;
  const serving = tokens.find((item) => item.token === current);
  const move = async (action) => {
    setBusy(true);
    try {
      await api.patch("/doctor/queue", { action }, { token });
      reload();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Ticket size={20} color={palette.indigo[600]} />
        <AppText variant="h3" style={styles.flex}>{`Clinic tokens today (${tokens.length})`}</AppText>
      </View>
      <View style={styles.row}>
        <PressableScale onPress={() => !busy && current > 0 && move("previous")} style={styles.round} accessibilityLabel="Previous token"><ChevronLeft size={20} color={palette.slate[600]} /></PressableScale>
        <View style={styles.now}>
          <AppText variant="caption" color={palette.indigo[700]}>NOW SERVING</AppText>
          <AppText style={styles.number}>{current ? String(current) : "—"}</AppText>
          {serving ? <AppText variant="caption" color={palette.slate[600]} numberOfLines={1}>{serving.patientName}</AppText> : null}
        </View>
        <Button title="Call next" iconRight={ChevronRight} size="sm" fullWidth={false} loading={busy} disabled={current >= tokens.length} onPress={() => move("next")} />
      </View>
    </Card>
  );
};

// Patient: token number and how many are ahead, for a confirmed clinic visit today.
export const PatientTokenBadge = ({ appointmentId }) => {
  const { data, reload } = useApi(`/appointments/${appointmentId}/queue`, { pollMs: 30000 });
  useRealtimeEvent(["queue:update"], reload);
  const queue = data?.queue;
  if (!queue?.isToday) return null;
  const text = queue.isYourTurn
    ? "It's your turn — go in now"
    : queue.token < queue.current ? "Your turn has passed — tell the reception" : `${queue.ahead} ahead of you`;
  return (
    <View style={[styles.badge, queue.isYourTurn && styles.yourTurn]}>
      <Ticket size={15} color={queue.isYourTurn ? palette.white : palette.indigo[700]} />
      <AppText variant="small" color={queue.isYourTurn ? palette.white : palette.indigo[700]}>{`Token ${queue.token} · Now serving ${queue.current || "—"} · ${text}`}</AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 12, backgroundColor: palette.indigo[50], borderColor: palette.indigo[100] },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.white, alignItems: "center", justifyContent: "center" },
  now: { flex: 1, alignItems: "center" },
  number: { fontSize: 34, fontWeight: "800", color: palette.slate[900] },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: palette.indigo[50] },
  yourTurn: { backgroundColor: palette.emerald[600] },
});
