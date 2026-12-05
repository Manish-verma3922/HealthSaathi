import { useState } from "react";
import { api } from "../../api/client";
import StarRating from "../reviews/StarRating";
import { formatDate, useAdminData } from "./adminData";
import { confirmDialog } from "../ui/dialog.js";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";
import { EmptyState, Intro, Notice } from "./shared";

const TARGET_NAMES = { doctor: "Doctor", pharmacy: "Pharmacy", medicine: "Medicine" };

// Newest reviews across the site; hide abusive ones (they stop counting) or delete them.
const ReviewsTab = ({ token }) => {
  const { data, error, refresh } = useAdminData("/admin/reviews", token);
  const [actionError, setActionError] = useState("");

  const act = async (request) => {
    setActionError("");
    try {
      await request();
      await refresh();
    } catch (requestError) {
      setActionError(requestError.message);
    }
  };

  return (
    <div>
      <Intro>Only patients with a completed consultation or delivered order can review. Hidden reviews do not count towards ratings.</Intro>
      <Notice error={error || actionError} />
      {!data ? (
        <LoadingSkeleton label="Loading reviews…" />
      ) : data.reviews.length === 0 ? (
        <EmptyState>No reviews yet.</EmptyState>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.reviews.map((review) => (
            <li key={review._id} className={`rounded-2xl border bg-white p-4 shadow-sm transition hover:shadow-md ${review.isHidden ? "border-amber-200 opacity-70" : "border-slate-200"}`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">{TARGET_NAMES[review.targetType]}</span>
                <span className="font-semibold text-slate-900">{review.targetName}</span>
                <StarRating value={review.rating} size={12} />
                <span className="ml-auto text-xs text-slate-400">{formatDate(review.createdAt)}</span>
              </div>
              {review.comment && <p className="mt-2 text-sm text-slate-700">{review.comment}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>By {review.author?.fullName ?? "deleted user"} ({review.author?.email ?? "—"})</span>
                <button type="button" onClick={() => act(() => api.patch(`/admin/reviews/${review._id}/hidden`, { isHidden: !review.isHidden }, { token }))} className="ml-auto rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50">
                  {review.isHidden ? "Show" : "Hide"}
                </button>
                <button type="button" onClick={async () => (await confirmDialog({ title: "Delete this review?", message: "It will be removed permanently.", confirmLabel: "Delete" })) && act(() => api.delete(`/admin/reviews/${review._id}`, { token }))} className="rounded-lg border border-red-200 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50">
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ReviewsTab;
