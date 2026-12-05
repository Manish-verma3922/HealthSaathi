import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Share, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Building2, Languages, MessageSquareText, Share2, Star, Video, Zap } from "lucide-react-native";
import { AppText, Badge, Button, Card, DateStrip, EmptyState, ErrorState, HeaderIconButton, LoadingState, Notice, OptionChips, ScreenHeader, SectionTitle, SlotGrid, TextField } from "@/components/ui";
import DoctorAvatar from "@/components/patient/DoctorAvatar";
import ReviewsList from "@/components/patient/ReviewsList";
import { WEBSITE_URL } from "@/config";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { usePayments } from "@/payments/PaymentContext";
import { fonts, gradients, palette, radius, shadows } from "@/theme";
import { formatDateTime, istDate, rupees } from "@/utils/format";

const DoctorDetailScreen = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user, token } = useAuth();
  const { pay } = usePayments();
  const [date, setDate] = useState(istDate());
  const [slot, setSlot] = useState("");
  const [mode, setMode] = useState("in_person");
  const [note, setNote] = useState("");
  const [memberId, setMemberId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const { data, error: loadError, loading, reload } = useApi(`/doctors/${id}`, { auth: false });
  const { data: slotData, loading: slotsLoading } = useApi(`/doctors/${id}/slots?date=${date}`, { auth: false });
  const { data: family } = useApi(user?.role === "patient" ? "/family" : null);
  const doctor = data?.doctor;

  if (loading) return <View style={styles.flex}><ScreenHeader title="Doctor" gradient={gradients.blue} /><LoadingState rows={3} /></View>;
  if (loadError || !doctor) return <View style={styles.flex}><ScreenHeader title="Doctor" gradient={gradients.blue} /><ErrorState message={loadError} onRetry={reload} /></View>;

  const needSignIn = () => {
    if (user) return false;
    Alert.alert("Sign in to book", "Sign in or create a free account to book a doctor.", [
      { text: "Not now", style: "cancel" },
      { text: "Sign in", onPress: () => router.push("/login") },
    ]);
    return true;
  };

  const afterBooking = async ({ appointment, checkout }, description) => {
    if (checkout) {
      try {
        await pay({ kind: "appointment", id: appointment._id, checkout, token, description, dismissMessage: "Payment not completed. The slot is held for 15 minutes — pay from My appointments." });
      } catch (err) {
        Alert.alert("Payment pending", err.message);
      }
    }
  };

  const book = async () => {
    if (needSignIn()) return;
    if (!slot) return setError("Choose a time slot.");
    setError("");
    setBusy("book");
    try {
      const result = await api.post("/appointments", { doctorId: doctor._id, scheduledAt: slot, consultationMode: mode, patientNote: note.trim(), ...(memberId && { memberId }) }, { token });
      await afterBooking(result, `Consultation with ${doctor.name}`);
      Alert.alert("Appointment requested", `${formatDateTime(slot)} with ${doctor.name}. You'll be notified when the doctor confirms.`);
      router.replace("/patient/appointments");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
    return undefined;
  };

  const consultNow = async () => {
    if (needSignIn()) return;
    setError("");
    setBusy("instant");
    try {
      const result = await api.post("/appointments/instant", { doctorId: doctor._id, patientNote: note.trim(), ...(memberId && { memberId }) }, { token });
      await afterBooking(result, `Instant consultation with ${doctor.name}`);
      router.replace(`/patient/consultation/${result.appointment._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const slots = slotData?.slots ?? [];
  const members = family?.members ?? [];

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title={doctor.name}
        subtitle={doctor.specialization}
        gradient={gradients.blue}
        right={<HeaderIconButton icon={Share2} label="Share this doctor" onPress={() => Share.share({ message: `${doctor.name} (${doctor.specialization}) on Health Saathi. Book a clinic visit or online consultation: ${WEBSITE_URL}/doctors/${doctor._id}` }).catch(() => {})} />}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeInDown.duration(500)} style={[styles.profile, shadows.md]}>
          <DoctorAvatar doctor={doctor} size={84} online={doctor.isAvailableNow} />
          <View style={styles.flex}>
            <AppText variant="h2" numberOfLines={2}>{doctor.name}</AppText>
            <AppText variant="small" color={palette.indigo[600]}>{doctor.specialization}</AppText>
            <AppText variant="caption" color={palette.slate[500]}>{doctor.qualification} · {doctor.experience} yrs</AppText>
            <View style={styles.badges}>
              {doctor.reviewCount ? <Badge label={`${Number(doctor.rating).toFixed(1)} ★ (${doctor.reviewCount})`} tone="warning" icon={Star} /> : null}
              {doctor.isAvailableNow ? <Badge label="Online now" tone="success" /> : null}
            </View>
          </View>
        </Animated.View>

        {doctor.isAvailableNow ? (
          <Card index={1} style={styles.instant}>
            <View style={styles.row}>
              <Zap size={20} color={palette.emerald[600]} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">Consult now</AppText>
                <AppText variant="caption" color={palette.slate[600]}>The doctor is online. Chat or call within minutes.</AppText>
              </View>
            </View>
            <Button title={`Consult now · ${rupees(doctor.consultationFee)}`} icon={Video} gradient={gradients.teal} loading={busy === "instant"} onPress={consultNow} />
          </Card>
        ) : null}

        <Card index={2}>
          <SectionTitle>About</SectionTitle>
          {doctor.about ? <AppText variant="body" color={palette.slate[700]}>{doctor.about}</AppText> : null}
          <View style={styles.row}><Building2 size={16} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[600]} style={styles.flex}>{[doctor.clinicName, doctor.clinicAddress].filter(Boolean).join(", ")}</AppText></View>
          {doctor.languages?.length ? <View style={styles.row}><Languages size={16} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[600]}>{doctor.languages.join(", ")}</AppText></View> : null}
        </Card>

        <Card index={3}>
          <SectionTitle>Patient reviews</SectionTitle>
          <ReviewsList targetType="doctor" target={doctor._id} />
        </Card>

        <Card index={4}>
          <SectionTitle>Book an appointment</SectionTitle>
          <OptionChips
            options={[{ value: "in_person", label: "Clinic visit" }, { value: "online", label: "Online consult" }]}
            value={mode}
            onChange={setMode}
          />
          <DateStrip value={date} onChange={(next) => { setDate(next); setSlot(""); }} />
          {slotsLoading ? <ActivityIndicator color={palette.indigo[600]} /> : slotData?.hasSchedule === false ? (
            <EmptyState icon={MessageSquareText} title="No online schedule" message="This doctor hasn't published consulting hours yet." gradient={gradients.blue} />
          ) : slots.length ? (
            <SlotGrid slots={slots} value={slot} onChange={setSlot} />
          ) : (
            <AppText variant="small" color={palette.slate[500]} align="center">No slots on this day. Try another date.</AppText>
          )}
          {members.length ? (
            <OptionChips label="Appointment for" options={[{ value: "", label: "Myself" }, ...members.map((member) => ({ value: member._id, label: member.fullName }))]} value={memberId} onChange={setMemberId} />
          ) : null}
          <TextField label="Reason for visit (optional)" value={note} onChangeText={setNote} multiline placeholder="e.g. fever for 3 days" />
        </Card>
        <Notice tone="error">{error}</Notice>
      </ScrollView>
      <View style={[styles.footer, shadows.lg]}>
        <View>
          <AppText variant="caption" color={palette.slate[500]}>Consultation fee</AppText>
          <AppText style={styles.fee}>{rupees(doctor.consultationFee)}</AppText>
        </View>
        <Button title={slot ? "Book slot" : "Choose a slot"} disabled={!slot} loading={busy === "book"} onPress={book} gradient={gradients.blue} style={styles.flex} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 130 },
  profile: { flexDirection: "row", gap: 16, alignItems: "center", padding: 16, borderRadius: radius.xl, backgroundColor: palette.white },
  badges: { flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" },
  instant: { backgroundColor: palette.emerald[50], borderColor: "#a7f3d0" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  fee: { fontFamily: fonts.extrabold, fontSize: 20, color: palette.slate[900] },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: 16, padding: 16, paddingBottom: 28, backgroundColor: palette.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
});

export default DoctorDetailScreen;
