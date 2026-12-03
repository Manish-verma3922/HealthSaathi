import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/client";
import StarRating from "./StarRating";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const formatDate = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

// Rating summary with a 5→1 star breakdown and the newest reviews (with "show more").
const ReviewsList = ({ targetType, target, refreshKey = 0 }) => {
  const [data, setData] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  const load = useCallback((pageNumber, signal) =>
    api.get(`/reviews?targetType=${targetType}&target=${target}&page=${pageNumber}`, { signal })
      .then((result) => {
        setData(result);
        setReviews((current) => (pageNumber === 1 ? result.reviews : [...current, ...result.reviews]));
        setPage(pageNumber);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      }), [targetType, target]);

  useEffect(() => {
    const controller = new AbortController();
    load(1, controller.signal);
    return () => controller.abort();
  }, [load, refreshKey]);

  if (error) return <p role="alert" className="text-sm text-red-700">{error}</p>;
  if (!data) return <LoadingSkeleton label="Loading reviews…" />;
  const { summary } = data;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-6">
        <div>
          <p className="text-4xl font-black text-slate-950">{summary.count ? summary.average.toFixed(1) : "—"}</p>
          <StarRating value={summary.average} />
          <p className="mt-1 text-xs text-slate-500">{summary.count} verified review{summary.count === 1 ? "" : "s"}</p>
        </div>
        {summary.count > 0 && (
          <ul className="min-w-48 flex-1 space-y-1">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = summary.breakdown[stars] ?? 0;
              return (
                <li key={stars} className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="w-6">{stars}★</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(count / summary.count) * 100}%` }} />
                  </span>
                  <span className="w-6 text-right">{count}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {reviews.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No reviews yet. Reviews come only from patients who completed a consultation or received an order.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {reviews.map((review) => (
            <li key={review._id} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-slate-900">{review.author}</span>
                <span className="text-xs text-slate-400">{formatDate(review.createdAt)}</span>
              </div>
              <StarRating value={review.rating} size={12} className="mt-0.5" />
              {review.comment && <p className="mt-1 text-sm leading-6 text-slate-700">{review.comment}</p>}
            </li>
          ))}
        </ul>
      )}
      {data.hasMore && (
        <button type="button" onClick={() => load(page + 1)} className="mt-2 text-sm font-semibold text-blue-700 hover:text-blue-900">
          Show more reviews
        </button>
      )}
    </div>
  );
};

export default ReviewsList;
