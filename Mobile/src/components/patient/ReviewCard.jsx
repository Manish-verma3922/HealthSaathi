import { useEffect, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { Star } from "lucide-react-native";
import { AppText, Button, Notice, PressableScale, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { palette, radius } from "@/theme";

const WORDS = ["", "Poor", "Below average", "Good", "Very good", "Excellent"];

const Stars = ({ value, onChange, size = 26 }) => (
  <View style={styles.stars} accessibilityRole={onChange ? "adjustable" : undefined} accessibilityLabel={`${value} of 5 stars`}>
    {[1, 2, 3, 4, 5].map((count) => {
      const icon = <Star size={size} color={palette.amber[500]} fill={count <= value ? palette.amber[500] : "transparent"} />;
      return onChange ? (
        <PressableScale key={count} haptic="selection" onPress={() => onChange(count)} accessibilityLabel={`${count} star${count > 1 ? "s" : ""}`}>{icon}</PressableScale>
      ) : <View key={count}>{icon}</View>;
    })}
  </View>
);

// Rate a doctor, lab or home care service after the visit, like the website's ReviewForm.
// Shows nothing until the patient is allowed to review (the server decides).
const ReviewCard = ({ targetType, target, title }) => {
  const { token } = useAuth();
  const [state, setState] = useState({ loading: true, canReview: false, review: null });
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: "info", text: "" });

  useEffect(() => {
    if (!token || !target) return undefined;
    const controller = new AbortController();
    api.get(`/reviews/mine?targetType=${targetType}&target=${target}`, { token, signal: controller.signal })
      .then(({ review, canReview }) => {
        setState({ loading: false, canReview, review });
        setRating(review?.rating ?? 0);
        setComment(review?.comment ?? "");
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ loading: false, canReview: false, review: null });
      });
    return () => controller.abort();
  }, [targetType, target, token]);

  if (state.loading || (!state.canReview && !state.review)) return null;

  const save = async () => {
    if (!rating) return setMessage({ tone: "error", text: "Choose a star rating." });
    setBusy(true);
    try {
      const result = await api.put("/reviews", { targetType, target, rating, comment: comment.trim() }, { token });
      setState((current) => ({ ...current, review: result.review }));
      setEditing(false);
      setMessage({ tone: "success", text: result.message });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const remove = () => Alert.alert("Delete your review?", "Your rating and comment will be removed.", [
    { text: "Cancel", style: "cancel" },
    {
      text: "Delete",
      style: "destructive",
      onPress: async () => {
        try {
          const result = await api.delete(`/reviews/${state.review._id}`, { token });
          setState((current) => ({ ...current, review: null }));
          setRating(0);
          setComment("");
          setMessage({ tone: "success", text: result.message ?? "Review deleted." });
        } catch (err) {
          setMessage({ tone: "error", text: err.message });
        }
      },
    },
  ]);

  if (state.review && !editing) {
    return (
      <View style={styles.box}>
        <View style={styles.row}>
          <AppText variant="small" color={palette.amber[900]}>Your rating</AppText>
          <Stars value={state.review.rating} size={16} />
        </View>
        {state.review.comment ? <AppText variant="small" color={palette.slate[600]}>{`“${state.review.comment}”`}</AppText> : null}
        <Notice tone={message.tone}>{message.text}</Notice>
        <View style={styles.row}>
          <Button title="Edit" size="sm" variant="secondary" fullWidth={false} onPress={() => setEditing(true)} />
          <Button title="Delete" size="sm" variant="ghost" fullWidth={false} onPress={remove} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <AppText variant="bodyStrong">{title}</AppText>
      <Stars value={rating} onChange={setRating} />
      {rating ? <AppText variant="caption" color={palette.amber[900]}>{WORDS[rating]}</AppText> : null}
      <TextField label="Comment (optional)" value={comment} onChangeText={setComment} maxLength={1000} multiline />
      <Notice tone={message.tone}>{message.text}</Notice>
      <Button title={state.review ? "Update review" : "Submit review"} size="sm" loading={busy} onPress={save} />
    </View>
  );
};

const styles = StyleSheet.create({
  box: { gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: palette.amber[50] },
  stars: { flexDirection: "row", gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
});

export default ReviewCard;
