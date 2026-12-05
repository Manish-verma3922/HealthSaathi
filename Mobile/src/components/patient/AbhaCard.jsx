import { useEffect, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { BadgeCheck, ExternalLink, IdCard } from "lucide-react-native";
import { AppText, Button, Card, Notice, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { palette } from "@/theme";

const ABHA_SITE = "https://abha.abdm.gov.in/";

// The patient's ABHA (Ayushman Bharat Health Account) number and address, shown to their doctors.
const AbhaCard = () => {
  const { token } = useAuth();
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState({ abhaNumber: "", abhaAddress: "" });
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: "info", text: "" });

  useEffect(() => {
    const controller = new AbortController();
    api.get("/abha", { token, signal: controller.signal })
      .then((result) => {
        const values = { abhaNumber: result.abhaNumber ?? "", abhaAddress: result.abhaAddress ?? "" };
        setSaved(values);
        setForm(values);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSaved({ abhaNumber: "", abhaAddress: "" });
      });
    return () => controller.abort();
  }, [token]);

  if (!saved) return null;
  const linked = Boolean(saved.abhaNumber || saved.abhaAddress);

  const save = async () => {
    setBusy(true);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await api.put("/abha", form, { token });
      const values = { abhaNumber: result.abhaNumber ?? "", abhaAddress: result.abhaAddress ?? "" };
      setSaved(values);
      setForm(values);
      setEditing(false);
      setMessage({ tone: "success", text: result.message });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <View style={styles.row}>
        {linked ? <BadgeCheck size={20} color={palette.emerald[600]} /> : <IdCard size={20} color={palette.indigo[600]} />}
        <AppText variant="h3" style={styles.flex}>{linked ? "ABHA linked" : "Add your ABHA"}</AppText>
      </View>
      {linked && !editing ? (
        <>
          {saved.abhaNumber ? <AppText variant="bodyStrong">{`Number ${saved.abhaNumber}`}</AppText> : null}
          {saved.abhaAddress ? <AppText variant="small" color={palette.slate[600]}>{`Address ${saved.abhaAddress}`}</AppText> : null}
          <AppText variant="caption" color={palette.slate[500]}>Doctors you consult see it with your health details.</AppText>
          <Button title="Change" size="sm" variant="secondary" fullWidth={false} onPress={() => setEditing(true)} />
        </>
      ) : (
        <>
          <AppText variant="small" color={palette.slate[600]}>Your 14-digit Ayushman Bharat Health Account keeps your health records linked across hospitals.</AppText>
          <TextField label="ABHA number" value={form.abhaNumber} onChangeText={(value) => setForm({ ...form, abhaNumber: value })} placeholder="91-1234-5678-9012" keyboardType="number-pad" maxLength={17} />
          <TextField label="ABHA address (optional)" value={form.abhaAddress} onChangeText={(value) => setForm({ ...form, abhaAddress: value })} placeholder="yourname@abdm" autoCapitalize="none" />
          <Button title="Save ABHA" size="sm" loading={busy} onPress={save} />
          <Button title="Don't have one? Create it free" icon={ExternalLink} size="sm" variant="ghost" onPress={() => Linking.openURL(ABHA_SITE)} />
        </>
      )}
      <Notice tone={message.tone}>{message.text}</Notice>
    </Card>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
});

export default AbhaCard;
