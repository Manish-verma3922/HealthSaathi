import { useCallback, useEffect, useRef, useState } from "react";
import { Navigation, Package, Phone, Power, Store } from "lucide-react";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import StatusBadge from "../components/account/StatusBadge";
import TrackingMap from "../components/delivery/TrackingMap";
import RiderLocationPanel from "../components/delivery/RiderLocationPanel";
import { readManualLocation, saveManualLocation } from "../components/delivery/manualLocation";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { api } from "../api/client";
import PageHeader from "../components/PageHeader";
import { Bike as HeaderIcon } from "lucide-react";
import { confirmDialog } from "../components/ui/dialog.js";

const LOCATION_SEND_INTERVAL_MS = 15_000;
// A pinned (testing) location is re-sent so the rider does not look "away".
const PINNED_RESEND_MS = 60_000;

const directionsUrl = (place) =>
  `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}&travelmode=driving`;

// Shares the rider's position with the API while online, at most every 15 seconds.
// With a pinned location (testing), that point is sent instead of the device GPS.
const useLiveLocation = (enabled, token, pinned, onSent) => {
  const [locationError, setLocationError] = useState("");
  const lastSentAt = useRef(0);

  const isSupported = typeof navigator !== "undefined" && Boolean(navigator.geolocation);

  useEffect(() => {
    if (!enabled || !pinned) return undefined;
    const send = () => api.post("/delivery/location", pinned, { token })
      .then(() => {
        setLocationError("");
        onSent?.();
      })
      .catch((error) => setLocationError(error.message));
    send();
    const timer = setInterval(send, PINNED_RESEND_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resend only when the pin changes
  }, [enabled, token, pinned?.latitude, pinned?.longitude]);

  useEffect(() => {
    if (!enabled || pinned || !isSupported) return undefined;
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setLocationError("");
        if (Date.now() - lastSentAt.current < LOCATION_SEND_INTERVAL_MS) return;
        lastSentAt.current = Date.now();
        api.post("/delivery/location", { latitude: coords.latitude, longitude: coords.longitude }, { token })
          .catch((error) => setLocationError(error.message));
      },
      (error) => setLocationError(
        error.code === 1
          ? "Location permission is blocked. Allow location for this site so customers can track you."
          : "Could not read your location. Turn on device location services.",
      ),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [enabled, isSupported, token, pinned]);

  if (enabled && !pinned && !isSupported) {
    return "This browser cannot share location. Use a phone browser with location turned on.";
  }
  return locationError;
};

const ActiveDelivery = ({ order, token, onChange }) => {
  const load = useCallback(
    (signal) => api.get(`/delivery/orders/${order._id}/tracking`, { token, signal }),
    [order._id, token],
  );
  const { data } = usePolling(load, 10_000);
  const tracking = data?.tracking;
  const [code, setCode] = useState("");
  const [cashCollected, setCashCollected] = useState(false);
  const isCashOrder = order.paymentMethod !== "online";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nextStop = order.status === "assigned" ? tracking?.store : tracking?.destination;

  const run = async (action, body) => {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/delivery/orders/${order._id}/${action}`, body, { token });
      await onChange();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 rounded-3xl border-2 border-blue-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-950">Current delivery</h2>
        <StatusBadge status={order.status} />
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {order.status === "assigned"
          ? "This order was assigned to you automatically. Go to the pharmacy and collect the parcel."
          : "Deliver to the customer and collect the 4-digit code."}
      </p>

      <div className="mt-4"><TrackingMap tracking={tracking} className="h-80" /></div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-slate-50 p-4 text-sm">
          <p className="flex items-center gap-2 font-bold text-slate-900"><Store size={16} /> {order.pharmacy?.name}</p>
          <p className="mt-1 text-slate-600">{order.pharmacy?.address}</p>
          {order.pharmacy?.phone && (
            <a href={`tel:${order.pharmacy.phone}`} className="mt-2 inline-flex items-center gap-1 font-semibold text-blue-700"><Phone size={14} /> Call store</a>
          )}
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 text-sm">
          <p className="font-bold text-slate-900">{order.customer?.fullName}</p>
          <p className="mt-1 text-slate-600">{tracking?.destination?.label ?? order.delivery?.address}</p>
          <a href={`tel:${order.customer?.mobile}`} className="mt-2 inline-flex items-center gap-1 font-semibold text-blue-700"><Phone size={14} /> Call customer</a>
        </div>
      </div>

      <ul className="mt-3 text-sm text-slate-700">
        {order.items.map((item) => <li key={item.medicine}>• {item.name} × {item.quantity}</li>)}
      </ul>

      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-3">
        {nextStop && (
          <a href={directionsUrl(nextStop)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50">
            <Navigation size={16} /> Navigate to {order.status === "assigned" ? "store" : "customer"}
          </a>
        )}
        {order.status === "assigned" && (
          <button type="button" disabled={busy} onClick={() => run("pickup")} className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60">
            Picked up from store
          </button>
        )}
        {order.status === "assigned" && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (await confirmDialog({ title: "Decline this order?", message: "It will go to another delivery partner.", confirmLabel: "Decline" })) run("decline");
            }}
            className="rounded-xl border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            Decline
          </button>
        )}
        {order.status === "picked_up" && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              run("deliver", { code, ...(isCashOrder && { cashCollected }) });
            }}
            className="flex flex-wrap items-center gap-2"
          >
            {isCashOrder ? (
              <label className="flex w-full items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                <input type="checkbox" checked={cashCollected} onChange={(event) => setCashCollected(event.target.checked)} className="h-4 w-4 accent-green-600" />
                I collected ₹{order.total ?? order.subtotal} in cash
              </label>
            ) : (
              <p className="w-full text-sm font-medium text-green-700">Already paid online — do not collect cash.</p>
            )}
            <label htmlFor="delivery-code" className="sr-only">Delivery code</label>
            <input
              id="delivery-code"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              placeholder="4-digit code"
              required
              minLength={4}
              className="w-32 rounded-xl border border-slate-300 px-3 py-2.5 text-center font-mono tracking-widest"
            />
            <button type="submit" disabled={busy || code.length !== 4 || (isCashOrder && !cashCollected)} className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-60">
              Complete delivery
            </button>
          </form>
        )}
      </div>
    </section>
  );
};

const DeliveryDashboard = () => {
  const { token, user } = useAuth();
  const isRider = Boolean(token && user?.role === "delivery_boy");
  const [isOnline, setIsOnline] = useState(null);
  const [isApproved, setIsApproved] = useState(true);
  const [toggleError, setToggleError] = useState("");
  const [acceptError, setAcceptError] = useState("");

  useEffect(() => {
    if (!isRider) return undefined;
    const controller = new AbortController();
    api.get("/delivery/status", { token, signal: controller.signal })
      .then(({ profile }) => {
        setIsOnline(Boolean(profile?.isOnline));
        setIsApproved(profile?.isApproved === true);
      })
      .catch((error) => {
        if (error.name !== "AbortError") setToggleError(error.message);
      });
    return () => controller.abort();
  }, [isRider, token]);

  const [pinned, setPinned] = useState(readManualLocation);
  const loadStatus = useCallback((signal) => api.get("/delivery/status", { token, signal }), [token]);
  const status = usePolling(loadStatus, 30_000, isRider);
  const changePin = (point) => {
    saveManualLocation(point);
    setPinned(point);
  };
  const locationError = useLiveLocation(Boolean(isRider && isOnline), token, pinned, status.refresh);

  const loadMine = useCallback((signal) => api.get("/delivery/orders/mine", { token, signal }), [token]);
  const mine = usePolling(loadMine, 10_000, isRider);
  const active = mine.data?.orders.find((order) => ["assigned", "picked_up"].includes(order.status));
  const completed = (mine.data?.orders ?? []).filter((order) => order.status === "delivered");

  const loadAvailable = useCallback((signal) => api.get("/delivery/orders/available", { token, signal }), [token]);
  const available = usePolling(loadAvailable, 10_000, Boolean(isRider && isOnline && !active));

  const toggleOnline = async () => {
    setToggleError("");
    try {
      const { profile } = await api.patch("/delivery/availability", { isOnline: !isOnline }, { token });
      setIsOnline(profile.isOnline);
    } catch (error) {
      setToggleError(error.message);
    }
  };

  const accept = async (orderId) => {
    setAcceptError("");
    try {
      await api.patch(`/delivery/orders/${orderId}/accept`, undefined, { token });
      await mine.refresh();
    } catch (error) {
      setAcceptError(error.message);
      available.refresh();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        {!isRider ? (
          <SignInRequired title="Sign in as a delivery partner" message="The delivery dashboard is available to delivery partner accounts." />
        ) : (
          <>
            <PageHeader
              icon={HeaderIcon}
              tone="amber"
              eyebrow="Delivery partner"
              title="Dashboard"
              subtitle="Go online to receive nearby orders, pick up from the pharmacy and deliver with the customer's code."
              actions={isOnline !== null && isApproved && (
                <button
                  type="button"
                  onClick={toggleOnline}
                  className={`relative inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white shadow-lg ring-1 ring-white/20 ${isOnline ? "bg-green-600 hover:bg-green-700" : "bg-white/15 hover:bg-white/25"}`}
                >
                  {isOnline && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-green-300 animate-ping-slow" aria-hidden="true" />}
                  <Power size={18} /> {isOnline ? "Online · tap to go offline" : "Offline · tap to go online"}
                </button>
              )}
            />

            {!isApproved && (
              <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Your account is waiting for verification by Health Saathi. You can go online and take orders once your
                driving license and vehicle details are approved. Upload your driving licence from your{" "}
                <a href="/profile" className="font-semibold underline">Profile</a> page.
              </p>
            )}

            {isApproved && status.data && (
              <RiderLocationPanel status={status.data} manualLocation={pinned} onManualChange={changePin} />
            )}

            {status.data?.cashMessage && (
              <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                {status.data.cashMessage}
              </p>
            )}

            {(toggleError || locationError || acceptError) && (
              <p role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                {toggleError || acceptError || locationError}
              </p>
            )}

            {active ? (
              <ActiveDelivery order={active} token={token} onChange={mine.refresh} />
            ) : isOnline ? (
              <section className="mt-6">
                <h2 className="text-lg font-bold text-slate-950">Orders near you</h2>
                {available.data?.message && <p className="mt-2 text-sm text-slate-600">{available.data.message}</p>}
                {!available.data ? (
                  <p role="status" className="mt-4 text-sm text-slate-500">Looking for orders...</p>
                ) : available.data.orders.length === 0 ? (
                  <p className="mt-4 rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                    No orders nearby right now. Stay online — new orders are assigned to you automatically.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {available.data.orders.map((order) => (
                      <li key={order._id} className="flex flex-wrap items-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                        <Package size={22} className="text-blue-700" />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-950">{order.pharmacy?.name}</p>
                          <p className="text-sm text-slate-600">
                            {order.distanceToStore} km to store
                            {order.tripDistance !== null && ` · ${order.tripDistance} km delivery`}
                            {` · ${order.items.length} item${order.items.length === 1 ? "" : "s"}`}
                            {order.delivery?.mode === "station" && " · station handover"}
                          </p>
                        </div>
                        <span className="font-bold">₹{order.total ?? order.subtotal}</span>
                        <button type="button" onClick={() => accept(order._id)} className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800">
                          Accept
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : (
              isOnline === false && (
                <p className="mt-6 rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  You are offline. Go online to receive delivery requests near you.
                </p>
              )
            )}

            {completed.length > 0 && (
              <section className="mt-8">
                <h2 className="text-lg font-bold text-slate-950">Completed deliveries</h2>
                <ul className="mt-3 divide-y divide-slate-100 rounded-3xl border border-slate-200 bg-white">
                  {completed.slice(0, 10).map((order) => (
                    <li key={order._id} className="flex justify-between gap-3 p-4 text-sm">
                      <span>{order.pharmacy?.name} → {order.customer?.fullName}</span>
                      <span className="text-slate-500">{new Date(order.deliveredAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default DeliveryDashboard;
