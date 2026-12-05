import { useEffect, useState } from "react";
import { Alert, Linking, RefreshControl, ScrollView, Share, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Droplet, HeartHandshake, MapPin, Phone, Send, Share2, Users } from "lucide-react-native";
import { AppText, Badge, Button, Card, DateField, DateTimeField, Notice, OptionChips, ScreenHeader, SectionTitle, TextField } from "@/components/ui";
import { LocationSheet } from "@/components/patient/LocationBar";
import SignInCard from "@/components/patient/SignInCard";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useLocation } from "@/context/LocationContext";
import { useApi } from "@/hooks/useApi";
import { WEBSITE_URL } from "@/config";
import { gradients, palette } from "@/theme";
import { formatDateTime } from "@/utils/format";

const GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const GROUP_OPTIONS = GROUPS.map((group) => ({ value: group, label: group }));
const REQUEST_STATUS = { open: ["Open", "warning"], fulfilled: ["Blood arranged", "success"], cancelled: ["Cancelled", "neutral"], expired: ["Expired", "neutral"] };
const inSixHours = () => new Date(Date.now() + 6 * 3600_000);

// Become a donor, or update availability and the last donation date.
const DonorCard = ({ donor, onSaved }) => {
  const { token } = useAuth();
  const { location } = useLocation();
  const [editing, setEditing] = useState(!donor);
  const [form, setForm] = useState({ bloodGroup: donor?.bloodGroup ?? "", city: donor?.city ?? "", lastDonatedOn: donor?.lastDonatedOn ?? "", isAvailable: donor?.isAvailable ?? true });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const [locationOpen, setLocationOpen] = useState(false);
  const place = location ?? donor;

  const save = async () => {
    if (!place) return setLocationOpen(true);
    setBusy(true);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await api.put("/blood/donor", { ...form, latitude: place.latitude, longitude: place.longitude }, { token });
      setEditing(false);
      setMessage({ tone: "success", text: result.message });
      onSaved();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
    return undefined;
  };
  const leave = () => Alert.alert("Stop being a donor?", "You will not be told about blood requests near you.", [
    { text: "Cancel", style: "cancel" },
    {
      text: "Stop",
      style: "destructive",
      onPress: () => api.delete("/blood/donor", { token }).then(onSaved).catch((err) => setMessage({ tone: "error", text: err.message })),
    },
  ]);

  return (
    <Card>
      <View style={styles.row}><HeartHandshake size={20} color={palette.red[600]} /><AppText variant="h3" style={styles.flex}>{donor ? "You are a blood donor" : "Become a blood donor"}</AppText></View>
      {donor && !editing ? (
        <>
          <AppText variant="h2" color={palette.red[600]}>{donor.bloodGroup}</AppText>
          <AppText variant="small" color={palette.slate[600]}>{`${donor.city} · ${donor.donations} donation${donor.donations === 1 ? "" : "s"} through Health Saathi`}</AppText>
          <AppText variant="small">{donor.isAvailable ? (donor.canDonateNow ? "Available: you will be told about requests near you." : "Resting: you donated less than 90 days ago.") : "Not available right now."}</AppText>
          <View style={styles.actions}>
            <Button title="Edit" size="sm" variant="secondary" fullWidth={false} onPress={() => setEditing(true)} />
            <Button title="Stop being a donor" size="sm" variant="ghost" fullWidth={false} onPress={leave} />
          </View>
        </>
      ) : (
        <>
          <OptionChips label="Blood group" options={GROUP_OPTIONS} value={form.bloodGroup} onChange={(value) => setForm({ ...form, bloodGroup: value })} />
          <TextField label="City" value={form.city} onChangeText={(value) => setForm({ ...form, city: value })} autoCapitalize="words" />
          <DateField label="Last donated (if ever)" value={form.lastDonatedOn} onChange={(value) => setForm({ ...form, lastDonatedOn: value })} placeholder="Never donated" />
          <OptionChips label="Ready to donate now?" options={[{ value: true, label: "Yes" }, { value: false, label: "Not now" }]} value={form.isAvailable} onChange={(value) => setForm({ ...form, isAvailable: value })} />
          <AppText variant="caption" color={palette.slate[500]}>{`Location: ${place?.label ?? place?.city ?? "not set"}. Your number is shared only with families whose request you answer.`}</AppText>
          <Button title={place ? "Save" : "Set my location"} icon={place ? undefined : MapPin} gradient={gradients.red} loading={busy} onPress={save} />
        </>
      )}
      <Notice tone={message.tone}>{message.text}</Notice>
      <LocationSheet visible={locationOpen} onClose={() => setLocationOpen(false)} />
    </Card>
  );
};

// Ask nearby donors for blood in an emergency.
const RequestForm = ({ onPosted }) => {
  const { token } = useAuth();
  const { location } = useLocation();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patientName: "", bloodGroup: "", units: "1", neededBy: inSixHours(), hospital: "", city: "", contactPhone: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const [locationOpen, setLocationOpen] = useState(false);
  const [now] = useState(() => new Date());
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  const post = async () => {
    if (!location) return setLocationOpen(true);
    setBusy(true);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await api.post("/blood/requests", {
        ...form, units: Number(form.units), neededBy: form.neededBy.toISOString(), latitude: location.latitude, longitude: location.longitude,
      }, { token });
      setMessage({ tone: "success", text: result.message });
      setOpen(false);
      onPosted();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Card>
      <View style={styles.row}><Droplet size={20} color={palette.red[600]} /><AppText variant="h3" style={styles.flex}>Need blood?</AppText></View>
      {!open ? (
        <>
          <AppText variant="small" color={palette.slate[600]}>We tell donors of a matching blood group within 25 km. They call you if they can help.</AppText>
          <Button title="Ask donors for blood" icon={Send} gradient={gradients.red} onPress={() => setOpen(true)} />
        </>
      ) : (
        <>
          <TextField label="Patient's name" value={form.patientName} onChangeText={set("patientName")} autoCapitalize="words" />
          <OptionChips label="Blood group needed" options={GROUP_OPTIONS} value={form.bloodGroup} onChange={set("bloodGroup")} />
          <TextField label="Units" value={form.units} onChangeText={set("units")} keyboardType="number-pad" maxLength={2} />
          <DateTimeField label="Needed by" value={form.neededBy} onChange={set("neededBy")} minimumDate={now} />
          <TextField label="Hospital" value={form.hospital} onChangeText={set("hospital")} placeholder="e.g. BRD Medical College" />
          <TextField label="City" value={form.city} onChangeText={set("city")} autoCapitalize="words" />
          <TextField label="Phone donors should call" value={form.contactPhone} onChangeText={set("contactPhone")} keyboardType="phone-pad" />
          <TextField label="Note (optional)" value={form.note} onChangeText={set("note")} placeholder="Ward, bed number…" maxLength={300} />
          <AppText variant="caption" color={palette.slate[500]}>{`Hospital location: ${location?.label ?? "not set"}`}</AppText>
          <Button title={location ? "Send request" : "Set hospital location"} icon={location ? Send : MapPin} gradient={gradients.red} loading={busy} onPress={post} />
          <Button title="Cancel" variant="ghost" onPress={() => setOpen(false)} />
        </>
      )}
      <Notice tone={message.tone}>{message.text}</Notice>
      <LocationSheet visible={locationOpen} onClose={() => setLocationOpen(false)} />
    </Card>
  );
};

// Blood donor network: become a donor, answer nearby requests, or ask for blood.
const BloodScreen = () => {
  const { token, user } = useAuth();
  const { location } = useLocation();
  const params = useLocalSearchParams();
  const isPerson = Boolean(user && user.role !== "admin");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const [counts, setCounts] = useState(null);
  const donorApi = useApi(isPerson ? "/blood/donor" : null);
  const mineApi = useApi(isPerson ? "/blood/requests/mine" : null, { pollMs: 60000 });
  const nearbyApi = useApi(isPerson ? "/blood/requests/nearby" : null, { pollMs: 60000 });
  const donor = donorApi.data ? donorApi.data.donor : undefined;
  const mine = mineApi.data?.requests ?? [];
  const nearby = nearbyApi.data?.requests ?? [];
  const reloadAll = () => Promise.all([donorApi.reload(), mineApi.reload(), nearbyApi.reload()]);

  useEffect(() => {
    if (!location) return undefined;
    const controller = new AbortController();
    api.get(`/blood/donors/count?latitude=${location.latitude}&longitude=${location.longitude}`, { signal: controller.signal })
      .then(setCounts)
      .catch(() => {});
    return () => controller.abort();
  }, [location]);

  const respond = async (request) => {
    try {
      const result = await api.post(`/blood/requests/${request._id}/respond`, {}, { token });
      setMessage({ tone: "success", text: `${result.message} Phone: ${result.contactPhone}` });
      await nearbyApi.reload();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    }
  };
  const close = async (request, status) => {
    try {
      const result = await api.patch(`/blood/requests/${request._id}`, { status }, { token });
      setMessage({ tone: "success", text: result.message });
      await mineApi.reload();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    }
  };
  const share = (request) => Share.share({
    message: `URGENT: ${request.bloodGroup} blood (${request.units} unit${request.units > 1 ? "s" : ""}) needed for ${request.patientName} at ${request.hospital}, ${request.city}. Call ${request.contactPhone}. Donors can also help via Health Saathi: ${WEBSITE_URL}/blood`,
  });

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Blood donors" subtitle="Save a life near you" gradient={gradients.red} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={mineApi.refreshing} onRefresh={reloadAll} tintColor={palette.red[600]} />}
      >
        <Card>
          <AppText variant="small" color={palette.red[800]}>Emergency? Also call the hospital blood bank, or 104 / 1910 (blood helpline in many states).</AppText>
        </Card>
        {counts ? (
          <Card>
            <View style={styles.row}><Users size={18} color={palette.red[600]} /><AppText variant="bodyStrong">{`${counts.total} donor${counts.total === 1 ? "" : "s"} ready within ${counts.radiusKm} km`}</AppText></View>
            <View style={styles.groups}>
              {GROUPS.map((group) => (
                <View key={group} style={styles.group}>
                  <AppText variant="bodyStrong" color={palette.red[700]}>{group}</AppText>
                  <AppText variant="caption" color={palette.slate[600]}>{String(counts.byGroup?.[group] ?? 0)}</AppText>
                </View>
              ))}
            </View>
          </Card>
        ) : null}
        <Notice tone={message.tone}>{message.text}</Notice>
        {mineApi.error ? <Notice tone="error">{mineApi.error}</Notice> : null}

        {!isPerson ? (
          <SignInCard title="Sign in to help or ask for blood" message="Become a donor or post a blood request for a patient." />
        ) : (
          <>
            {donor !== undefined ? <DonorCard key={donor ? "donor" : "new"} donor={donor} onSaved={reloadAll} /> : null}
            <RequestForm onPosted={() => mineApi.reload()} />

            {donor ? (
              <>
                <SectionTitle>Requests you can help with</SectionTitle>
                {nearby.length ? nearby.map((request, index) => (
                  <Card key={request._id} index={index} style={params.request === request._id ? styles.highlight : undefined}>
                    <AppText variant="bodyStrong">{`${request.bloodGroup} · ${request.units} unit${request.units > 1 ? "s" : ""} for ${request.patientName}`}</AppText>
                    <AppText variant="small" color={palette.slate[600]}>{`${request.hospital}, ${request.city} · ${request.distance} km · needed by ${formatDateTime(request.neededBy)}`}</AppText>
                    {request.note ? <AppText variant="small" color={palette.slate[600]}>{request.note}</AppText> : null}
                    {request.answered ? (
                      <Button title="Call family" icon={Phone} size="sm" gradient={gradients.teal} fullWidth={false} onPress={() => Linking.openURL(`tel:${request.contactPhone}`)} />
                    ) : (
                      <Button title="I can donate" icon={HeartHandshake} size="sm" gradient={gradients.red} fullWidth={false} onPress={() => respond(request)} />
                    )}
                  </Card>
                )) : <AppText variant="small" color={palette.slate[500]}>No open requests for your blood group near you right now. Thank you for being ready.</AppText>}
              </>
            ) : null}

            {mine.length ? <SectionTitle>Your requests</SectionTitle> : null}
            {mine.map((request, index) => {
              const [label, tone] = REQUEST_STATUS[request.status] ?? [request.status, "neutral"];
              return (
                <Card key={request._id} index={index}>
                  <View style={styles.row}>
                    <AppText variant="bodyStrong" style={styles.flex}>{`${request.bloodGroup} · ${request.units} unit${request.units > 1 ? "s" : ""} for ${request.patientName}`}</AppText>
                    <Badge label={label} tone={tone} />
                  </View>
                  <AppText variant="small" color={palette.slate[600]}>{`${request.hospital} · needed by ${formatDateTime(request.neededBy)} · ${request.notifiedDonors} donor${request.notifiedDonors === 1 ? "" : "s"} told`}</AppText>
                  {request.responses.map((response) => (
                    <Button key={response.phone} title={`${response.name} (${response.bloodGroup}) · ${response.phone}`} icon={Phone} size="sm" variant="secondary" onPress={() => Linking.openURL(`tel:${response.phone}`)} />
                  ))}
                  {request.status === "open" ? (
                    <View style={styles.actions}>
                      <Button title="Blood arranged" size="sm" gradient={gradients.teal} fullWidth={false} onPress={() => close(request, "fulfilled")} />
                      <Button title="Share" icon={Share2} size="sm" variant="secondary" fullWidth={false} onPress={() => share(request)} />
                      <Button title="Cancel" size="sm" variant="ghost" fullWidth={false} onPress={() => close(request, "cancelled")} />
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 60 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  groups: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  group: { width: "22%", alignItems: "center", paddingVertical: 6, borderRadius: 12, backgroundColor: palette.red[50] },
  highlight: { borderWidth: 2, borderColor: palette.red[500] },
});

export default BloodScreen;
