import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { StarInput } from "./StarRating";
import { confirmDialog } from "../ui/dialog.js";

const RATING_WORDS = ["", "Poor", "Below average", "Good", "Very good", "Excellent"];

/**
 * Lets a verified patient rate a doctor, pharmacy or medicine. Shows nothing when the
 * patient may not review it yet. `onSaved` runs after a successful save.
 */
const ReviewForm = ({ targetType, target, token, title, compact = false, onSaved }) => {
  const [state, setState] = useState({ loading: true, canReview: false, review: null });
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token || !target) return undefined;
    const controller = new AbortController();
    api.get(`/reviews/mine?targetType=${targetType}&target=${target}`, { token, signal: controller.signal })
      .then(({ review, canReview }) => {
        setState({ loading: false, canReview, review });
        setRating(review?.rating ?? 0);
        setComment(review?.comment ?? "");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setState({ loading: false, canReview: false, review: null });
      });
    return () => controller.abort();
  }, [targetType, target, token]);

  if (state.loading || (!state.canReview && !state.review)) return null;

  const save = async (event) => {
    event.preventDefault();
    if (!rating) {
      setError("Choose a star rating.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.put("/reviews", { targetType, target, rating, comment: comment.trim() }, { token });
      setState((current) => ({ ...current, review: result.review }));
      setMessage(result.message);
      setIsEditing(false);
      onSaved?.(result.review);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!(await confirmDialog({ title: "Delete your review?", message: "Your rating and comment will be removed.", confirmLabel: "Delete" }))) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.delete(`/reviews/${state.review._id}`, { token });
      setState((current) => ({ ...current, review: null }));
      setRating(0);
      setComment("");
      setMessage(result.message ?? "Review deleted.");
      onSaved?.(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  if (state.review && !isEditing) {
    return (
      <div className={`flex flex-wrap items-center gap-3 rounded-xl bg-amber-50/70 px-3 py-2 text-sm ${compact ? "" : "mt-3"}`}>
        <span className="font-semibold text-amber-900">Your rating: {"★".repeat(state.review.rating)}{"☆".repeat(5 - state.review.rating)}</span>
        {state.review.comment && <span className="text-slate-600">“{state.review.comment}”</span>}
        {message && <span role="status" className="text-green-800">{message}</span>}
        <button type="button" onClick={() => setIsEditing(true)} className="ml-auto text-xs font-semibold text-blue-700 hover:text-blue-900">Edit</button>
        <button type="button" disabled={busy} onClick={remove} className="text-xs font-semibold text-red-700 hover:text-red-900 disabled:opacity-60">Delete</button>
        {error && <span role="alert" className="w-full text-red-700">{error}</span>}
      </div>
    );
  }

  return (
    <form onSubmit={save} className={`rounded-xl border border-amber-200 bg-amber-50/50 p-3 ${compact ? "" : "mt-3"}`}>
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <StarInput value={rating} onChange={setRating} />
        <span className="text-sm text-slate-600">{RATING_WORDS[rating]}</span>
      </div>
      <label className="mt-2 block">
        <span className="sr-only">Your review (optional)</span>
        <textarea
          rows={2}
          maxLength={1000}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Share what went well or what could be better (optional)"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
      </label>
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
      <div className="mt-2 flex gap-2">
        <button type="submit" disabled={busy} className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-60">
          {busy ? "Saving..." : state.review ? "Update review" : "Submit review"}
        </button>
        {state.review && (
          <button type="button" onClick={() => setIsEditing(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Cancel</button>
        )}
      </div>
    </form>
  );
};

export default ReviewForm;
