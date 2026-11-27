const styles = {
  payment_pending: "bg-amber-50 text-amber-800 ring-amber-200",
  requested: "bg-amber-50 text-amber-800 ring-amber-200",
  confirmed: "bg-blue-50 text-blue-800 ring-blue-200",
  accepted: "bg-blue-50 text-blue-800 ring-blue-200",
  assigned: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  picked_up: "bg-orange-50 text-orange-800 ring-orange-200",
  completed: "bg-green-50 text-green-800 ring-green-200",
  delivered: "bg-green-50 text-green-800 ring-green-200",
  rejected: "bg-red-50 text-red-800 ring-red-200",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
};

const appointmentLabels = {
  payment_pending: "Payment pending",
  requested: "Awaiting confirmation",
  rejected: "Declined",
};

const orderLabels = {
  payment_pending: "Payment pending",
  requested: "Waiting for pharmacy",
  accepted: "Finding delivery partner",
  assigned: "Rider on the way to store",
  picked_up: "Out for delivery",
  delivered: "Delivered",
};

// kind: "order" (default) or "appointment"; statuses without a label show as-is.
const StatusBadge = ({ status, kind = "order" }) => (
  <span
    className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ring-1 ${
      styles[status] ?? styles.cancelled
    }`}
  >
    {(kind === "appointment" ? appointmentLabels : orderLabels)[status] ?? status}
  </span>
);

export default StatusBadge;
