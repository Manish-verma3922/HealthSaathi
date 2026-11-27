// One-line payment summary for an order, shared by patient, store, rider and admin screens.
const describe = (order) => {
  if (order.paymentMethod === "online") {
    switch (order.paymentStatus) {
      case "paid": return ["Paid online", "text-green-700"];
      case "refunded": return ["Refunded", "text-slate-600"];
      case "refund_pending": return ["Refund in progress (5–7 working days)", "text-amber-700"];
      case "refund_failed": return ["Refund delayed — our team will contact you", "text-red-700"];
      default: return [order.status === "payment_pending" ? "Waiting for online payment" : "Online payment not completed", "text-amber-700"];
    }
  }
  return order.paymentStatus === "paid"
    ? ["Cash collected", "text-green-700"]
    : [`Cash on delivery · ₹${order.total ?? order.subtotal}`, "text-slate-700"];
};

const PaymentInfo = ({ order, className = "" }) => {
  const [label, tone] = describe(order);
  return <span className={`text-sm font-medium ${tone} ${className}`}>{label}</span>;
};

export default PaymentInfo;
