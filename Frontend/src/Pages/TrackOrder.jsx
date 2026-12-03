import { useCallback } from "react";
import { ArrowLeft, Bike, KeyRound, Phone, Store } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import StatusBadge from "../components/account/StatusBadge";
import OrderProgress from "../components/delivery/OrderProgress";
import TrackingMap from "../components/delivery/TrackingMap";
import PaymentInfo from "../components/account/PaymentInfo";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { useRealtimeRoom } from "../realtime/useRealtime";
import { api } from "../api/client";
import PageHeader from "../components/PageHeader";
import { Bike as HeaderIcon } from "lucide-react";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const ACTIVE_STATUSES = ["requested", "accepted", "assigned", "picked_up"];

const TrackOrder = () => {
  const { orderId } = useParams();
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const load = useCallback(
    (signal) => api.get(`/orders/${orderId}/tracking`, { token, signal }),
    [orderId, token],
  );
  // Rider moves and status changes arrive live; polling remains as a fallback.
  const { data, error } = usePolling(load, 10_000, isPatient, { events: ["notification:new", "order:location"] });
  useRealtimeRoom("order", isPatient ? orderId : null);
  const order = data?.order;
  const tracking = data?.tracking;
  const isActive = order && ACTIVE_STATUSES.includes(order.status);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {!isPatient ? (
          <SignInRequired title="Sign in to track your order" message="Order tracking is available to the patient who placed the order." />
        ) : (
          <>
            <Link to="/my-orders" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-800">
              <ArrowLeft size={16} /> My orders
            </Link>
            {error && (
              <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</p>
            )}
            {!order ? (
              !error && <LoadingSkeleton label="Loading order tracking..." />
            ) : (
              <>
                <PageHeader
                  className="mt-4"
                  icon={HeaderIcon}
                  tone="emerald"
                  eyebrow={`Order ${order._id}`}
                  title="Track order"
                  subtitle="Live updates as the pharmacy packs and your rider delivers."
                  actions={<span className="rounded-xl bg-white p-1"><StatusBadge status={order.status} /></span>}
                />

                <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <OrderProgress status={order.status} />
                </section>

                {isActive && order.deliveryCode && (
                  <section className="mt-4 flex flex-wrap items-center gap-4 rounded-3xl border border-blue-200 bg-blue-50 p-5">
                    <KeyRound size={24} className="text-blue-700" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-blue-950">Delivery code</p>
                      <p className="text-xs text-blue-900">Share this code with the rider only when you receive your medicines.</p>
                    </div>
                    <span className="rounded-xl bg-white px-4 py-2 font-mono text-2xl font-black tracking-[0.3em] text-slate-950">
                      {order.deliveryCode}
                    </span>
                  </section>
                )}

                <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                  <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                    {isActive ? (
                      <TrackingMap tracking={tracking} className="h-96" />
                    ) : (
                      <p className="p-6 text-center text-sm text-slate-600">
                        {order.status === "delivered" ? "Your order has been delivered." : "Tracking is not available for this order."}
                      </p>
                    )}
                  </section>

                  <aside className="space-y-4">
                    {tracking?.rider && (
                      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="flex items-center gap-2 text-sm font-bold text-slate-950"><Bike size={18} /> Delivery partner</p>
                        <p className="mt-2 font-semibold text-slate-900">{tracking.rider.name}</p>
                        <p className="text-sm capitalize text-slate-600">{tracking.rider.vehicle}</p>
                        <a href={`tel:${tracking.rider.mobile}`} className="mt-3 inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">
                          <Phone size={15} /> Call {tracking.rider.mobile}
                        </a>
                      </section>
                    )}
                    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                      <p className="flex items-center gap-2 text-sm font-bold text-slate-950"><Store size={18} /> {order.pharmacy?.name}</p>
                      <p className="mt-1 text-sm text-slate-600">{order.pharmacy?.address}</p>
                      <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm">
                        {order.items.map((item) => (
                          <li key={item.medicine} className="flex justify-between gap-2">
                            <span className="text-slate-700">{item.name} × {item.quantity}</span>
                            <span className="font-semibold">₹{item.lineTotal}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 flex justify-between border-t border-slate-100 pt-3 text-sm text-slate-600">
                        <span>Delivery</span><span>{order.deliveryFee ? `₹${order.deliveryFee}` : "Free"}</span>
                      </p>
                      <p className="mt-1 flex justify-between text-sm font-bold">
                        <span>Total</span><span>₹{order.total ?? order.subtotal}</span>
                      </p>
                      <PaymentInfo order={order} className="mt-1 block" />
                      {order.status === "payment_pending" && (
                        <Link to="/my-orders" className="mt-2 inline-block text-sm font-semibold text-blue-700 underline">
                          Finish payment in My Orders
                        </Link>
                      )}
                    </section>
                  </aside>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default TrackOrder;
