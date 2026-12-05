import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { CalendarClock } from "lucide-react-native";
import { AppText, BottomSheet, Button, DateStrip, Notice, SlotGrid } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { palette, radius } from "@/theme";
import { formatDateTime, istDate } from "@/utils/format";

// Same rule as the website: requested/confirmed, not instant, moved fewer than 2 times, more than an hour away.
export const canReschedule = (appointment, now = Date.now()) =>
  ["requested", "confirmed"].includes(appointment.status)
  && !appointment.isInstant
  && (appointment.rescheduleCount ?? 0) < 2
  && new Date(appointment.scheduledAt).getTime() - now > 60 * 60 * 1000;

// Pick a new free slot with the same doctor. The doctor confirms the new time again.
const RescheduleSheet = ({ appointment, onClose, onMoved }) => {
  const { token } = useAuth();
  const [date, setDate] = useState(istDate());
  const [slot, setSlot] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const doctorId = appointment?.doctor?._id;
  const { data, loading } = useApi(doctorId ? `/doctors/${doctorId}/slots?date=${date}` : null, { auth: false });
  const slots = data?.slots ?? [];

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api.patch(`/appointments/${appointment._id}/reschedule`, { scheduledAt: slot }, { token });
      onMoved(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      visible={Boolean(appointment)}
      onClose={onClose}
      title="Reschedule appointment"
      subtitle={appointment ? `${appointment.doctor?.name} · now ${formatDateTime(appointment.scheduledAt)}` : ""}
      footer={(
        <>
          <View style={styles.flex}><Button title="Cancel" variant="secondary" onPress={onClose} /></View>
          <View style={styles.flex}><Button title="Move to this time" icon={CalendarClock} loading={busy} disabled={!slot} onPress={submit} /></View>
        </>
      )}
    >
      <Notice tone="error">{error}</Notice>
      <DateStrip value={date} onChange={(next) => { setDate(next); setSlot(""); }} />
      {loading ? <ActivityIndicator color={palette.indigo[600]} /> : slots.length ? (
        <SlotGrid slots={slots} value={slot} onChange={setSlot} />
      ) : (
        <AppText variant="small" color={palette.slate[500]} align="center">No free slots on this day. Try another date.</AppText>
      )}
      <View style={styles.note}>
        <AppText variant="caption" color={palette.slate[600]}>
          The doctor confirms the new time again. You can move an appointment up to 2 times, until 1 hour before the visit. Any online payment stays with this booking.
        </AppText>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  note: { padding: 12, borderRadius: radius.md, backgroundColor: palette.slate[50] },
});

export default RescheduleSheet;
