import { useCallback, useState } from "react";
import { Check, MapPin, Phone, TrainFront, X } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import StatusBadge from "../components/account/StatusBadge";
import TrackingMap from "../components/delivery/TrackingMap";
import PaymentInfo from "../components/account/PaymentInfo";
import { openProtectedFile } from "../utils/openProtectedFile";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { api } from "../api/client";
import PageHeader, { HeaderButton } from "../components/PageHeader";
import RxRequestsPanel from "../components/store/RxRequestsPanel";
import { Store as HeaderIcon } from "lucide-react";
import { promptDialog } from "../components/ui/dialog.js";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const tabs = [
  { id: "new", label: "New", statuses: ["requested"] },
  { id: "active", label: "In progress", statuses: ["accepted", "assigned", "picked_up"] },
  { id: "done", label: "Completed", statuses: ["delivered", "rejected", "cancelled"] },
];

const formatTime = (value) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

const OrderTracking = ({ orderId, token }) => {
  const load = useCallback(
    (signal) => api.get(`/store/orders/${orderId}/tracking`, { token, signal }),
    [orderId, token],
  );
  const { data, error } = usePolling(load, 15_000);
  if (error) return <p className="text-sm text-red-700">{error}</p>;
  return data ? <TrackingMap tracking={data.tracking} className="h-72" /> : <LoadingSkeleton label="Loading map..." variant="block" />;
};

const StoreOrders = () => {
  const { token, user } = useAuth();
  const isStore = Boolean(token && user?.role === "medical_store");
  const [tab, setTab] = useState("new");
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [openMapId, setOpenMapId] = useState("");

  const load = useCallback((signal) => api.get("/store/orders", { token, signal }), [token]);
  const { data, error, refresh } = usePolling(load, 15_000, isStore);
  const orders = data?.orders ?? [];
  const current = tabs.find((item) => item.id === tab);
  const shown = orders.filter((order) => current.statuses.includes(order.status));

  const act = async (orderId, action, body) => {
    setBusyId(orderId);
    setActionError("");
    try {
      await api.patch(`/store/orders/${orderId}/${action}`, body, { token });
      await refresh();
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setBusyId("");
    }
  };

  const reject = async (orderId) => {
    const reason = await promptDialog({ title: "Reject this order", message: "Reason (shown to the customer):", defaultValue: "Medicine not available", confirmLabel: "Reject order" });
    if (reason !== null) act(orderId, "reject", { reason });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        {!isStore ? (
          <SignInRequired title="Sign in with a store account" message="Store orders are available to medical store accounts." />
        ) : (
          <>
            <PageHeader
              icon={HeaderIcon}
              tone="emerald"
              eyebrow="Store dashboard"
              title="Orders"
              subtitle="New orders appear here instantly. Accept to send them to nearby delivery partners."
              actions={<HeaderButton as={Link} to="/store/inventory">Manage inventory</HeaderButton>}
            />
            <RxRequestsPanel token={token} />

            <div className="mt-6 flex gap-2" role="tablist">
              {tabs.map((item) => {
                const count = orders.filter((order) => item.statuses.includes(order.status)).length;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    onClick={() => setTab(item.id)}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === item.id ? "bg-blue-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
                  >
                    {item.label} ({count})
                  </button>
                );
              })}
            </div>

            {(error || actionError) && (
              <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{actionError || error}</p>
            )}

            {!data ? (
              !error && <LoadingSkeleton label="Loading orders..." />
            ) : shown.length === 0 ? (
              <p className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">No orders here.</p>
            ) : (
              <ul className="mt-6 space-y-4">
                {shown.map((order) => (
                  <li key={order._id}>
                    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-slate-950">{order.customer?.fullName}</p>
                          <p className="text-xs text-slate-500">Order {order._id} · {formatTime(order.createdAt)}</p>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>
                      <ul className="mt-3 text-sm text-slate-700">
                        {order.items.map((item) => (
                          <li key={item.medicine}>{item.name} × {item.quantity}</li>
                        ))}
                      </ul>
                      <p className="mt-3 flex items-start gap-2 text-sm text-slate-600">
                        {order.delivery.mode === "station" ? <TrainFront size={16} className="mt-0.5 shrink-0" /> : <MapPin size={16} className="mt-0.5 shrink-0" />}
                        {order.delivery.mode === "station"
                          ? `Station handover · Train ${order.delivery.trainNumber}, coach ${order.delivery.coachNumber}`
                          : order.delivery.address}
                      </p>
                      {order.deliveryPartner && (
                        <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                          Rider: <strong>{order.deliveryPartner.fullName}</strong>
                          <a href={`tel:${order.deliveryPartner.mobile}`} className="inline-flex items-center gap-1 text-blue-700"><Phone size={14} /> {order.deliveryPartner.mobile}</a>
                        </p>
                      )}
                      {order.rejectionReason && <p className="mt-2 text-sm text-red-700">Reason: {order.rejectionReason}</p>}
                      {order.prescription && (
                        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-950">
                          <span className="font-semibold">
                            Prescription {order.prescriptionReview?.status === "approved" ? "approved" : order.prescriptionReview?.status === "rejected" ? "rejected" : "needs your review"}
                          </span>
                          <button
                            type="button"
                            onClick={() => openProtectedFile(`/prescriptions/${order.prescription}/file`, token).catch((error) => setActionError(error.message))}
                            className="rounded-lg border border-orange-300 bg-white px-3 py-1.5 font-semibold hover:bg-orange-100"
                          >
                            View prescription
                          </button>
                          {order.status === "requested" && <span className="text-xs">Check it is valid and matches the medicines before accepting.</span>}
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <span className="mr-auto">
                          <span className="font-bold text-slate-950">₹{order.subtotal}</span>{" "}
                          <PaymentInfo order={order} />
                        </span>
                        {order.status === "requested" && (
                          <>
                            <button type="button" disabled={busyId === order._id} onClick={() => reject(order._id)} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
                              <X size={16} /> Reject
                            </button>
                            <button type="button" disabled={busyId === order._id} onClick={() => act(order._id, "accept")} className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60">
                              <Check size={16} /> {order.prescription ? "Approve Rx & accept" : "Accept"}
                            </button>
                          </>
                        )}
                        {["accepted", "assigned", "picked_up"].includes(order.status) && (
                          <button type="button" onClick={() => setOpenMapId(openMapId === order._id ? "" : order._id)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                            {openMapId === order._id ? "Hide map" : "Track on map"}
                          </button>
                        )}
                      </div>
                      {openMapId === order._id && (
                        <div className="mt-4"><OrderTracking orderId={order._id} token={token} /></div>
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

export default StoreOrders;
