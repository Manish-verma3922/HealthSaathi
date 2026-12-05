import { useEffect, useState } from "react";
import { ArrowRight, MapPin, Package, TrainFront } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import StatusBadge from "../components/account/StatusBadge";
import PaymentInfo from "../components/account/PaymentInfo";
import { resumePayment } from "../utils/razorpayCheckout";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import ReviewForm from "../components/reviews/ReviewForm";
import OrderIssue from "../components/orders/OrderIssue";
import MonthlyRefills, { RepeatOrderButton } from "../components/orders/MonthlyRefills";
import PageHeader, { HeaderButton } from "../components/PageHeader";
import { PackageCheck as HeaderIcon } from "lucide-react";
import { openProtectedFile } from "../utils/openProtectedFile";
import { Download } from "lucide-react";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const formatDateTime = (value) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

const MyOrders = () => {
  const { token, user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState("");
  const [refillVersion, setRefillVersion] = useState(0);
  const isPatient = Boolean(token && user?.role === "patient");

  useEffect(() => {
    if (!isPatient) return undefined;
    const controller = new AbortController();
    api.get("/orders", { token, signal: controller.signal })
      .then(({ orders: results }) => {
        setOrders(results);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [isPatient, token]);

  const payNow = async (orderId) => {
    setCancellingId(orderId);
    setError("");
    try {
      const order = await resumePayment({ orderId, token });
      setOrders((current) => current.map((item) => (item._id === orderId ? { ...item, ...order } : item)));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setCancellingId("");
    }
  };

  const cancelOrder = async (orderId) => {
    setCancellingId(orderId);
    setError("");
    try {
      const { order } = await api.patch(`/orders/${orderId}/cancel`, undefined, { token });
      setOrders((current) => current.map((item) => (item._id === orderId ? order : item)));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setCancellingId("");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        {!isPatient ? (
          <SignInRequired
            title="Sign in to see your orders"
            message="Order requests are saved to your patient account. Sign in with a patient account to review them."
          />
        ) : (
          <>
            <PageHeader
              icon={HeaderIcon}
              tone="emerald"
              eyebrow="My account"
              title="My orders"
              subtitle="Your medicine orders, payments and live delivery status."
              actions={<HeaderButton as={Link} to="/medicines">Order medicines</HeaderButton>}
            />

            {error && (
              <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                {error}
              </p>
            )}

            <MonthlyRefills token={token} version={refillVersion} />

            {isLoading ? (
              <LoadingSkeleton label="Loading your orders..." />
            ) : orders.length === 0 ? (
              <section className="mt-8 rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                  <Package size={26} />
                </span>
                <h2 className="mt-5 text-xl font-bold text-slate-950">No orders yet</h2>
                <p className="mt-2 text-sm text-slate-600">Add medicines from one pharmacy and submit an order request.</p>
                <Link
                  to="/medicines"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800"
                >
                  Browse medicines <ArrowRight size={17} />
                </Link>
              </section>
            ) : (
              <ul className="mt-8 space-y-4">
                {orders.map((order) => (
                  <li key={order._id}>
                    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h2 className="font-bold text-slate-950">
                            {order.pharmacy?.name ?? "Pharmacy unavailable"}
                          </h2>
                          <p className="mt-1 text-xs text-slate-500">
                            Order {order._id} · {formatDateTime(order.createdAt)}
                          </p>
                          {order.member && order.patientName && (
                            <p className="mt-1 text-sm font-semibold text-blue-800">For {order.patientName}</p>
                          )}
                        </div>
                        <StatusBadge status={order.status} />
                      </div>

                      <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-100 px-4">
                        {order.items.map((item) => (
                          <li key={item.medicine} className="flex justify-between gap-3 py-3 text-sm">
                            <span className="text-slate-700">
                              {item.name} <span className="text-slate-500">× {item.quantity}</span>
                            </span>
                            <span className="font-semibold text-slate-900">₹{item.lineTotal}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <p className="flex items-center gap-2 text-sm text-slate-600">
                          {order.delivery.mode === "station" ? (
                            <>
                              <TrainFront size={16} className="shrink-0 text-blue-700" />
                              Station handover · Train {order.delivery.trainNumber}, coach {order.delivery.coachNumber} ·
                              arrives {formatDateTime(order.delivery.trainArrival)}
                            </>
                          ) : (
                            <>
                              <MapPin size={16} className="shrink-0 text-blue-700" />
                              {order.delivery.address}
                            </>
                          )}
                        </p>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-sm font-bold text-slate-950">Total ₹{order.total ?? order.subtotal}</p>
                            {order.deliveryFee > 0 && <p className="text-xs text-slate-500">incl. ₹{order.deliveryFee} delivery</p>}
                            <PaymentInfo order={order} className="text-xs" />
                          </div>
                          {order.status === "payment_pending" && (
                            <button
                              type="button"
                              onClick={() => payNow(order._id)}
                              disabled={cancellingId === order._id}
                              className="rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
                            >
                              Pay now
                            </button>
                          )}
                          {["requested", "accepted", "assigned", "picked_up"].includes(order.status) && (
                            <Link
                              to={`/my-orders/${order._id}/track`}
                              className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                            >
                              Track order
                            </Link>
                          )}
                          {["payment_pending", "requested"].includes(order.status) && (
                            <button
                              type="button"
                              onClick={() => cancelOrder(order._id)}
                              disabled={cancellingId === order._id}
                              className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                            >
                              {cancellingId === order._id ? "Cancelling..." : "Cancel order"}
                            </button>
                          )}
                        </div>
                      </div>
                      {!["payment_pending", "cancelled"].includes(order.status) && (
                        <button
                          type="button"
                          onClick={() => openProtectedFile(`/orders/${order._id}/receipt`, token).catch((receiptError) => setError(receiptError.message))}
                          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
                        >
                          <Download size={15} /> Download receipt
                        </button>
                      )}
                      <OrderIssue
                        order={order}
                        token={token}
                        onChange={(updated) => setOrders((current) => current.map((item) => (item._id === updated._id ? updated : item)))}
                      />
                      {order.status === "delivered" && (
                        <RepeatOrderButton order={order} token={token} onCreated={() => setRefillVersion((value) => value + 1)} />
                      )}
                      {order.status === "delivered" && order.pharmacy?._id && (
                        <ReviewForm
                          targetType="pharmacy"
                          target={order.pharmacy._id}
                          token={token}
                          title={`Rate ${order.pharmacy.name}`}
                        />
                      )}
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default MyOrders;
