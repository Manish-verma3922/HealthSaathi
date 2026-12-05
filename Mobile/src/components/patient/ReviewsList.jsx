import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Star } from "lucide-react-native";
import { AppText, Button } from "@/components/ui";
import { api } from "@/api/client";
import { palette } from "@/theme";
import { formatDate } from "@/utils/format";

// What other patients wrote about a doctor, lab or home care service (public, like the website).
const ReviewsList = ({ targetType, target }) => {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ reviews: [], summary: null, hasMore: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/reviews?targetType=${targetType}&target=${target}&page=${page}`, { signal: controller.signal })
      .then((data) => setResult((current) => ({
        summary: data.summary,
        hasMore: data.hasMore,
        reviews: page === 1 ? data.reviews : [...current.reviews, ...data.reviews],
      })))
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [targetType, target, page]);

  if (!result.summary?.count) return <AppText variant="small" color={palette.slate[500]}>No reviews yet.</AppText>;
  return (
    <View style={styles.list}>
      <View style={styles.row}>
        <Star size={18} color={palette.amber[500]} fill={palette.amber[400]} />
        <AppText variant="bodyStrong">{`${result.summary.average.toFixed(1)} out of 5 · ${result.summary.count} review${result.summary.count === 1 ? "" : "s"}`}</AppText>
      </View>
      {result.reviews.map((review) => (
        <View key={review._id} style={styles.review}>
          <View style={styles.row}>
            <AppText variant="label" style={styles.flex}>{review.author}</AppText>
            <AppText variant="caption" color={palette.amber[900]}>{`${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}`}</AppText>
          </View>
          {review.comment ? <AppText variant="small" color={palette.slate[700]}>{review.comment}</AppText> : null}
          <AppText variant="caption" color={palette.slate[400]}>{formatDate(review.createdAt)}</AppText>
        </View>
      ))}
      {result.hasMore ? <Button title="More reviews" size="sm" variant="secondary" loading={busy} onPress={() => { setBusy(true); setPage((current) => current + 1); }} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  review: { gap: 2, paddingTop: 10, borderTopWidth: 1, borderTopColor: palette.slate[100] },
});

export default ReviewsList;
