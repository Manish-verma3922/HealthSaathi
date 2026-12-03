import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AlertTriangle, CheckCircle2, Send } from "lucide-react-native";
import { AppText, Button, Card, Notice, OptionChips, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { palette } from "@/theme";

const ISSUE_OPTIONS = [
  { value: "wrong_item", label: "Wrong medicine" },
  { value: "damaged", label: "Damaged pack" },
  { value: "missing_item", label: "Item missing" },
  { value: "expired", label: "Expired medicine" },
  { value: "other", label: "Other" },
];
const ISSUE_LABEL = Object.fromEntries(ISSUE_OPTIONS.map((option) => [option.value, option.label]));
const STATUS_TEXT = {
  open: "We are looking into it. You will hear from us within 24 hours.",
  refunded: "Refunded",
  resolved: "Resolved",
  rejected: "Closed",
};

// Report a problem with a delivered order (within 48 hours), and see how it was handled.
const OrderIssueCard = ({ order, token, onChange }) => {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("wrong_item");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const issue = order.issue?.status ? order.issue : null;

  if (issue) {
    const isOpen = issue.status === "open";
    return (
      <Card style={[styles.card, { backgroundColor: isOpen ? palette.amber[50] : palette.emerald[50] }]}>
        <View style={styles.row}>
          {isOpen ? <AlertTriangle size={18} color={palette.amber[900]} /> : <CheckCircle2 size={18} color={palette.emerald[700]} />}
          <AppText variant="bodyStrong" style={styles.flex}>{`Problem reported: ${ISSUE_LABEL[issue.type] ?? "Other"}`}</AppText>
        </View>
        <AppText variant="small">{STATUS_TEXT[issue.status]}</AppText>
        {issue.refundAmount > 0 ? <AppText variant="small">{`Refund: ₹${issue.refundAmount}`}</AppText> : null}
        {!isOpen && issue.resolutionNote ? <AppText variant="small">{issue.resolutionNote}</AppText> : null}
      </Card>
    );
  }

  if (order.status !== "delivered" || !order.deliveredAt) return null;
  if (openedAt - new Date(order.deliveredAt).getTime() > 48 * 60 * 60 * 1000) return null;

  if (!open) {
    return <Button title="Report a problem" icon={AlertTriangle} variant="secondary" onPress={() => setOpen(true)} />;
  }

  const submit = async () => {
    if (details.trim().length < 10) {
      setError("Tell us a little more (at least 10 characters).");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.post(`/orders/${order._id}/issue`, { type, details: details.trim() }, { token });
      onChange?.({ ...order, issue: result.issue });
      setOpen(false);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <AppText variant="h3">What went wrong?</AppText>
      <OptionChips options={ISSUE_OPTIONS} value={type} onChange={setType} />
      <TextField label="Details" multiline value={details} onChangeText={setDetails} placeholder="Which medicine, and what was wrong" maxLength={1000} />
      <Notice tone="error">{error}</Notice>
      <Button title="Send to support" icon={Send} loading={busy} onPress={submit} />
      <Button title="Cancel" variant="ghost" onPress={() => setOpen(false)} />
    </Card>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
});

export default OrderIssueCard;
