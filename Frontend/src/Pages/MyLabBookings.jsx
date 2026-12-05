import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, FlaskConical, Phone } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import SignInRequired from "../components/account/SignInRequired";
import { LAB_STATUS_LABELS, formatSlot, rupees } from "../components/lab/labLabels";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { openProtectedFile } from "../utils/openProtectedFile";
import { resumeLabPayment } from "../utils/razorpayCheckout";
import { api } from "../api/client";
import { confirmDialog } from "../components/ui/dialog.js";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";
import ShareFileButton from "../components/share/ShareFileButton";
import ReviewForm from "../components/reviews/ReviewForm";
import ReceiptButton from "../components/receipts/ReceiptButton";
import { labHasReceipt } from "../utils/receipts";

const STEPS = ["pending", "confirmed", "sample_collected", "report_ready", "completed"];
const CANCELLABLE = ["payment_pending", "pending", "confirmed", "rescheduled", "collector_assigned", "sample_rejected"];
const tone = (status) => (["rejected", "cancelled", "sample_rejected"].includes(status) ? "bg-red-50 text-red-800" : ["report_ready", "completed"].includes(status) ? "bg-emerald-50 text-emerald-800" : "bg-violet-50 text-violet-800");

const BookingDetails = ({ bookingId, token }) => {
  const load = useCallback((signal) => api.get(`/lab-bookings/${bookingId}`, { token, signal }), [bookingId, token]);
  const { data, error, refresh } = usePolling(load, 20_000);
  const [notice, setNotice] = useState("");
  const booking = data?.booking;
  const run = async (action) => {
    try {
      const result = await action();
      setNotice(result?.message ?? "");
      refresh();
    } catch (requestError) {
      setNotice(requestError.message);
    }
  };

  if (error && !booking) return <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!booking) return <LoadingSkeleton label="Loading booking…" />;
  const reached = STEPS.indexOf(booking.status === "rescheduled" || booking.status === "collector_assigned" ? "confirmed" : booking.status === "processing" ? "sample_collected" : booking.status);

  return (
    <div className="mt-6 space-y-4">
      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${tone(booking.status)}`}>{LAB_STATUS_LABELS[booking.status]}</span>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-950">{booking.items.map((item) => item.name).join(", ")}</h1>
        <p className="mt-1 text-sm text-slate-600">{booking.lab?.labName} · {booking.lab?.labAddress}, {booking.lab?.city}</p>
        <p className="mt-1 text-sm text-slate-700">
          {booking.patientName} · {formatSlot(booking.scheduledAt)} · {booking.collectionType === "home" ? "Home collection" : "Lab visit"}
        </p>
        {booking.collectionType === "home" && booking.address && <p className="text-sm text-slate-600">{booking.address}</p>}
        <p className="mt-2 text-sm text-slate-700">
          Tests {rupees(booking.testsTotal)}{booking.collectionCharge > 0 && <> + collection {rupees(booking.collectionCharge)}</>} = <strong>{rupees(booking.total)}</strong>
          {" · "}{booking.paymentMethod === "online" ? `Online (${booking.paymentStatus.replace("_", " ")})` : "Pay at collection"}
        </p>
        {booking.reason && ["rejected", "sample_rejected", "cancelled"].includes(booking.status) && <p className="mt-2 text-sm text-red-700">{booking.reason}</p>}
        {labHasReceipt(booking) && (
          <ReceiptButton path={`/lab-bookings/${booking._id}/receipt`} token={token} onError={setNotice} className="mt-3" />
        )}
      </section>

      {reached >= 0 && (
        <ol className="grid grid-cols-5 gap-1 text-center text-xs" aria-label="Booking progress">
          {STEPS.map((step, index) => (
            <li key={step} className={`rounded-xl px-1 py-2 font-semibold ${index <= reached ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>{LAB_STATUS_LABELS[step]}</li>
          ))}
        </ol>
      )}

      {booking.collector?.name && ["collector_assigned", "rescheduled", "confirmed"].includes(booking.status) && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white p-4 text-sm">
          <p>Sample collector <strong>{booking.collector.name}</strong> will come at the booked time.</p>
          <a href={`tel:${booking.collector.mobile}`} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white"><Phone size={14} /> Call</a>
        </section>
      )}

      {booking.hasReport && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="font-bold text-emerald-950">Your report is ready</p>
          <p className="text-sm text-emerald-900">Verified by {booking.report.verifiedBy}. Show it to your doctor.</p>
          <button type="button" onClick={() => openProtectedFile(`/lab-bookings/${booking._id}/report`, token).catch((openError) => setNotice(openError.message))} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white">
            <Download size={16} /> Download report (PDF)
          </button>
          <ShareFileButton
            path={`/lab-bookings/${booking._id}/report`}
            token={token}
            fileName={`lab-report-${booking._id.slice(-6)}`}
            title="Lab report"
            text={`Lab report of ${booking.patientName} from ${booking.lab?.labName ?? "the lab"} (Health Saathi)`}
            className="ml-2 mt-3"
          />
          {booking.lab?._id && (
            <ReviewForm targetType="lab" target={booking.lab._id} token={token} title={`How was ${booking.lab.labName}?`} />
          )}
        </section>
      )}

      <label className="flex items-start gap-3 rounded-2xl bg-white p-4 text-sm text-slate-700 ring-1 ring-slate-200">
        <input type="checkbox" checked={booking.sharedWithDoctors} onChange={(event) => run(() => api.patch(`/lab-bookings/${booking._id}/sharing`, { sharedWithDoctors: event.target.checked }, { token }))} className="mt-1" />
        <span>Doctors I consult on Health Saathi can see this report.</span>
      </label>

      <div className="flex flex-wrap gap-2">
        {booking.status === "payment_pending" && (
          <button type="button" onClick={() => run(() => resumeLabPayment({ bookingId: booking._id, token }))} className="rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white">Pay now</button>
        )}
        {CANCELLABLE.includes(booking.status) && (
          <button type="button" onClick={async () => (await confirmDialog({ title: "Cancel this lab booking?", message: "Any online payment is refunded as per the refund policy.", confirmLabel: "Cancel booking", cancelLabel: "Keep it" })) && run(() => api.post(`/lab-bookings/${booking._id}/cancel`, {}, { token }))} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">Cancel booking</button>
        )}
      </div>
      {notice && <p role="status" className="text-sm text-slate-700">{notice}</p>}
    </div>
  );
};

const BookingList = ({ token }) => {
  const load = useCallback((signal) => api.get("/lab-bookings", { token, signal }), [token]);
  const { data, error } = usePolling(load, 30_000);
  if (error && !data) return <p role="alert" className="mt-6 text-sm text-red-700">{error}</p>;
  if (!data) return <LoadingSkeleton label="Loading bookings…" />;
  if (!data.bookings.length) {
    return (
      <section className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="font-semibold text-slate-900">No lab bookings yet.</p>
        <Link to="/lab-tests" className="mt-3 inline-block rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-bold text-white">Browse lab tests</Link>
      </section>
    );
  }
  return (
    <ul className="mt-6 space-y-3">
      {data.bookings.map((booking) => (
        <li key={booking._id}>
          <Link to={`/lab-bookings/${booking._id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 hover:ring-violet-300">
            <span>
              <span className="block font-bold text-slate-950">{booking.items.map((item) => item.name).join(", ")}</span>
              <span className="text-sm text-slate-600">{booking.lab?.labName} · {formatSlot(booking.scheduledAt)} · {booking.patientName}</span>
            </span>
            <span className="flex items-center gap-2">
              {booking.hasReport && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">Report</span>}
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${tone(booking.status)}`}>{LAB_STATUS_LABELS[booking.status]}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

const MyLabBookings = () => {
  const { bookingId } = useParams();
  const { token, user } = useAuth();
  if (!token || user?.role !== "patient") {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <SignInRequired title="Sign in to see your lab bookings" message="Track sample collection and download reports." />
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {bookingId ? (
          <>
            <Link to="/lab-bookings" className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700"><ArrowLeft size={16} /> My lab bookings</Link>
            <BookingDetails bookingId={bookingId} token={token} />
          </>
        ) : (
          <>
            <PageHeader compact tone="violet" icon={FlaskConical} eyebrow="Lab tests" title="My lab bookings" subtitle="Sample collection, test progress and reports." />
            <BookingList token={token} />
          </>
        )}
      </main>
    </div>
  );
};

export default MyLabBookings;
