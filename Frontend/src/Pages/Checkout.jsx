import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  FileText,
  Home,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  TrainFront,
  Trash2,
  Truck,
  Wallet,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import SignInRequired from "../components/account/SignInRequired";
import PersonSelect from "../components/family/PersonSelect";
import { useFamily } from "../components/family/useFamily";
import ProductImage from "../components/medical/ProductImage";
import { useAuth } from "../context/useAuth";
import { useCart } from "../context/useCart";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";
import { payForOrder } from "../utils/razorpayCheckout";
import CheckoutSavings from "../components/checkout/CheckoutSavings";

// Pharmacy preparation + travel to the station, plus a safety buffer, in minutes.
const STATION_BUFFER_MINUTES = 15;
const stationPrepMinutes = (distanceKm) => 35 + Math.ceil((distanceKm ?? 3) * 4);

const Step = ({ number, title, icon: Icon, children }) => (
  <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
    <h2 className="flex items-center gap-3 text-lg font-extrabold text-slate-950">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-sm text-white shadow-md">{number}</span>
      <Icon size={19} className="text-emerald-600" /> {title}
    </h2>
    <div className="mt-5">{children}</div>
  </section>
);

const OptionCard = ({ checked, onChange, name, value, icon: Icon, title, hint, disabled = false }) => (
  <label className={`flex gap-3 rounded-2xl border-2 p-4 transition ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${checked ? "border-emerald-500 bg-emerald-50/70 shadow-md shadow-emerald-600/10" : "border-slate-200 hover:border-emerald-200"}`}>
    <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={onChange} className="sr-only" />
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${checked ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"}`}><Icon size={19} /></span>
    <span>
      <span className="block font-bold text-slate-900">{title}</span>
      <span className="mt-0.5 block text-sm text-slate-600">{hint}</span>
    </span>
  </label>
);

const Checkout = () => {
  const [searchParams] = useSearchParams();
  const { token, user } = useAuth();
  const { location, serviceStatus, openLocationPicker } = useLocation();
  const { items: cart, setQuantity, removeItem, clearCart, subtotal } = useCart();
  const isPatient = Boolean(token && user?.role === "patient");
  const { members } = useFamily(token, isPatient);

  const [config, setConfig] = useState({ online: false, delivery: { fee: 0, freeAbove: 0 } });
  const [pharmacy, setPharmacy] = useState(null);
  const [station, setStation] = useState(null);
  const [deliveryMode, setDeliveryMode] = useState("address");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [trainNumber, setTrainNumber] = useState("");
  const [coachNumber, setCoachNumber] = useState("");
  const [trainArrival, setTrainArrival] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [orderForId, setOrderForId] = useState("");
  const [prescriptionFile, setPrescriptionFile] = useState(null);
  const [prescriptionError, setPrescriptionError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState(null); // { order, message }
  const [now, setNow] = useState(() => Date.now());
  const prescriptionInputRef = useRef(null);
  const storeId = cart[0]?.storeId;

  // Payment options and delivery charges.
  useEffect(() => {
    const controller = new AbortController();
    api.get("/payments/config", { signal: controller.signal })
      .then(({ methods, delivery }) => setConfig({ online: Boolean(methods?.online), delivery: delivery ?? { fee: 0, freeAbove: 0 } }))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // The cart's pharmacy and its railway station (for station handover).
  useEffect(() => {
    if (!storeId) return undefined;
    const controller = new AbortController();
    Promise.all([
      api.get("/pharmacies", { signal: controller.signal }),
      api.get("/pilot-stations", { signal: controller.signal }),
    ])
      .then(([{ pharmacies }, { stations }]) => {
        const found = pharmacies.find((item) => item._id === storeId) ?? null;
        setPharmacy(found);
        setStation(found?.stationId ? stations.find((item) => item.stationId === found.stationId) ?? null : null);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [storeId]);

  // A prescription from a Health Saathi doctor arrives as ?prescription=<id>.
  const prescriptionParam = searchParams.get("prescription");
  useEffect(() => {
    if (!prescriptionParam || !token) return undefined;
    const controller = new AbortController();
    api.get("/prescriptions", { token, signal: controller.signal })
      .then(({ prescriptions }) => {
        const found = prescriptions.find((item) => item._id === prescriptionParam);
        if (found?.usable === false) setPrescriptionError("This prescription has expired or was already used for the most orders allowed. Upload a recent one.");
        else if (found) setPrescriptionFile(found);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [prescriptionParam, token]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const requiresPrescription = cart.some((item) => item.prescriptionRequired);
  const deliveryFee = config.delivery.freeAbove > 0 && subtotal >= config.delivery.freeAbove ? 0 : config.delivery.fee;
  const [savings, setSavings] = useState({ couponCode: "", discount: 0, useWallet: false, walletUsed: 0 });
  const onSavingsChange = useCallback((next) => setSavings(next), []);
  const payable = subtotal + deliveryFee;
  const total = Math.max(0, Math.round((payable - savings.discount - savings.walletUsed) * 100) / 100);
  const amountForFreeDelivery = config.delivery.freeAbove > 0 && deliveryFee > 0 ? config.delivery.freeAbove - subtotal : 0;

  const stationMinutes = stationPrepMinutes(pharmacy?.stationDistance);
  const minutesUntilArrival = useMemo(() => {
    if (!trainArrival) return null;
    const arrival = new Date(trainArrival).getTime();
    return Number.isNaN(arrival) ? null : Math.floor((arrival - now) / 60_000);
  }, [trainArrival, now]);
  const stationHasTime = minutesUntilArrival !== null && minutesUntilArrival >= stationMinutes + STATION_BUFFER_MINUTES;

  // The first thing stopping the order, in the words shown to the customer, or "" when ready.
  const orderBlocker = (() => {
    if (cart.length === 0) return "Add medicines to your cart.";
    if (requiresPrescription && !prescriptionFile?._id) {
      return isUploading ? "Uploading your prescription..." : "Upload your prescription for the medicines marked Rx.";
    }
    if (deliveryMode === "address") {
      const length = deliveryAddress.trim().length;
      if (length < 8) return `Enter your full delivery address (at least 8 characters${length ? `, ${8 - length} more needed` : ""}).`;
      if (!location) return "Set your delivery location on the map so the rider can find you.";
      if (serviceStatus === "checking") return "Checking whether we deliver to your location...";
      if (serviceStatus === "unavailable") return "We are not available at your delivery location yet.";
      if (serviceStatus !== "available") return "Could not confirm delivery to your location. Try changing the location.";
      return "";
    }
    if (!station) return "This pharmacy does not offer station handover.";
    if (!trainNumber.trim()) return "Enter your train number.";
    if (!coachNumber.trim()) return "Enter your coach number.";
    if (!trainArrival) return "Enter when your train reaches the station.";
    if (minutesUntilArrival !== null && minutesUntilArrival <= 0) return "The arrival time must be in the future.";
    if (!stationHasTime) return `Station handover needs about ${stationMinutes + STATION_BUFFER_MINUTES} minutes. Choose home delivery or a later train.`;
    return "";
  })();

  const handlePrescriptionChange = async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    setPrescriptionError("");
    setPrescriptionFile(null);
    if (!file) return;
    if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
      setPrescriptionError("Choose a PDF, JPG or PNG file.");
      input.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPrescriptionError("Prescription files must be 5 MB or smaller.");
      input.value = "";
      return;
    }
    setIsUploading(true);
    try {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("The file could not be read. Try another file."));
        reader.readAsDataURL(file);
      });
      const { prescription } = await api.post("/prescriptions", { fileName: file.name, data }, { token });
      setPrescriptionFile(prescription);
    } catch (uploadError) {
      setPrescriptionError(uploadError.message);
      input.value = "";
    } finally {
      setIsUploading(false);
    }
  };

  const placeOrder = async (event) => {
    event.preventDefault();
    if (orderBlocker || isSubmitting || !isPatient) return;
    setIsSubmitting(true);
    setError("");
    try {
      const { order, checkout } = await api.post("/orders", {
        items: cart.map((item) => ({ medicineId: String(item.id), quantity: item.quantity })),
        delivery: deliveryMode === "address"
          ? { mode: "address", address: deliveryAddress.trim(), latitude: location.latitude, longitude: location.longitude }
          : {
            mode: "station",
            stationId: station.stationId,
            trainNumber: trainNumber.trim(),
            coachNumber: coachNumber.trim(),
            trainArrival: new Date(trainArrival).toISOString(),
          },
        paymentMethod,
        ...(savings.couponCode && { couponCode: savings.couponCode }),
        ...(savings.useWallet && { useWallet: true }),
        ...(orderForId && { memberId: orderForId }),
        ...(requiresPrescription && { prescriptionId: prescriptionFile._id }),
      }, { token });
      // The order exists now (and holds its stock), so the cart is done either way.
      clearCart();
      const orderTotal = order.total ?? order.subtotal;
      if (checkout) {
        try {
          await payForOrder({ orderId: order._id, checkout, token });
          setPlaced({ order, message: `Payment of ₹${orderTotal} received. The pharmacy will confirm your order shortly.` });
        } catch (paymentError) {
          setPlaced({ order, message: paymentError.message, pending: true });
        }
      } else {
        setPlaced({ order, message: `Keep ₹${orderTotal} ready for cash on delivery. The pharmacy will confirm your order shortly.` });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const body = (() => {
    if (placed) {
      return (
        <section className="mx-auto mt-8 max-w-xl rounded-[2rem] border border-emerald-100 bg-white p-8 text-center shadow-2xl shadow-emerald-900/10 animate-fade-up">
          <span className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full ${placed.pending ? "bg-amber-100 text-amber-600" : "bg-gradient-to-br from-emerald-400 to-teal-600 text-white"} shadow-xl animate-float`}>
            <CheckCircle2 size={40} />
          </span>
          <h2 className="mt-6 text-2xl font-extrabold text-slate-950">{placed.pending ? "Order created — payment pending" : "Order placed!"}</h2>
          <p role="status" className="mt-2 text-sm leading-6 text-slate-600">{placed.message}</p>
          <p className="mt-1 text-xs text-slate-400">Order #{String(placed.order._id).slice(-6).toUpperCase()}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to={`/my-orders/${placed.order._id}/track`} className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white">Track your order</Link>
            <Link to="/medicines" className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">Continue shopping</Link>
          </div>
        </section>
      );
    }
    if (!token) return <SignInRequired title="Sign in to place your order" message="Your cart is saved. Sign in with a patient account to choose delivery and pay." />;
    if (!isPatient) return <SignInRequired title="Use a patient account to order" message="Orders can be placed from patient accounts only." />;
    if (cart.length === 0) {
      return (
        <section className="mx-auto mt-8 max-w-xl rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <ShoppingBag size={36} className="mx-auto text-emerald-600" />
          <h2 className="mt-4 text-xl font-extrabold text-slate-950">Your cart is empty</h2>
          <p className="mt-2 text-sm text-slate-600">Add medicines from a pharmacy near you to check out.</p>
          <Link to="/medicines" className="mt-6 inline-block rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white">Browse medicines</Link>
        </section>
      );
    }

    return (
      <form onSubmit={placeOrder} className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Step number="1" title="Delivery" icon={Truck}>
            <div className="grid gap-3 sm:grid-cols-2">
              <OptionCard name="deliveryMode" value="address" checked={deliveryMode === "address"} onChange={() => setDeliveryMode("address")} icon={Home} title="Home delivery" hint="To your home or any address." />
              <OptionCard
                name="deliveryMode"
                value="station"
                checked={deliveryMode === "station"}
                onChange={() => setDeliveryMode("station")}
                icon={TrainFront}
                title="Railway station handover"
                hint={station ? `At ${station.name}.` : "Not offered by this pharmacy."}
                disabled={!station}
              />
            </div>

            {deliveryMode === "address" ? (
              <div className="mt-5 space-y-3">
                <label className="block text-sm font-semibold text-slate-700">
                  Full delivery address
                  <textarea
                    required
                    minLength={8}
                    rows={3}
                    value={deliveryAddress}
                    onChange={(event) => setDeliveryAddress(event.target.value)}
                    placeholder="House/flat, street, area, city, state and PIN code"
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal"
                  />
                </label>
                <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm ${!location || serviceStatus === "unavailable" ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>
                  <span className="flex items-center gap-2">
                    <MapPin size={16} />
                    {!location
                      ? "Set your delivery location so the rider can find you."
                      : serviceStatus === "unavailable"
                        ? `We are not available at ${location.address} yet.`
                        : `Delivery pin: ${location.address}`}
                  </span>
                  <button type="button" onClick={openLocationPicker} className="font-bold underline">
                    {location ? "Change" : "Set location"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950 sm:col-span-2">
                  Handover at <strong>{station?.name}</strong> by a rider from {pharmacy?.name}. Enter your train details; the rider meets you on the platform (not inside the coach).
                </p>
                <label className="text-sm font-semibold text-slate-700">
                  Train number
                  <input required inputMode="numeric" value={trainNumber} onChange={(event) => setTrainNumber(event.target.value)} placeholder="e.g. 15017" className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  Coach number
                  <input required value={coachNumber} onChange={(event) => setCoachNumber(event.target.value)} placeholder="e.g. S1" className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                  When does your train reach the station?
                  <input required type="datetime-local" value={trainArrival} onChange={(event) => setTrainArrival(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal sm:max-w-sm" />
                </label>
                <p className={`rounded-xl p-3 text-sm sm:col-span-2 ${minutesUntilArrival === null ? "bg-slate-50 text-slate-600" : stationHasTime ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
                  Packing and reaching the station takes about {stationMinutes} minutes, plus {STATION_BUFFER_MINUTES} minutes to find you.
                  {minutesUntilArrival !== null && (stationHasTime ? " There is enough time." : " There is not enough time for this train.")}
                </p>
              </div>
            )}
          </Step>

          {requiresPrescription && (
            <Step number="2" title="Prescription" icon={FileText}>
              <p className="text-sm leading-6 text-slate-600">
                An item in your cart needs a prescription. Upload a clear photo or PDF (JPG, PNG or PDF, up to 5 MB). The pharmacist checks it before accepting your order; only you and that pharmacy can see it.
                A prescription can be used for up to 6 months and a few orders, after which you need a new one.
              </p>
              <label className="mt-4 block text-sm font-semibold text-slate-800">
                Select prescription file
                <input
                  ref={prescriptionInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={handlePrescriptionChange}
                  className="mt-2 block w-full rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-3 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-600 file:px-4 file:py-2 file:font-semibold file:text-white"
                />
              </label>
              {prescriptionFile && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 p-3 text-sm">
                  <span className="break-all font-semibold text-emerald-800">
                    {prescriptionFile.source === "doctor"
                      ? `✓ Doctor’s prescription attached: ${prescriptionFile.fileName}`
                      : `✓ Uploaded: ${prescriptionFile.fileName}`}
                    {prescriptionFile.validUntil && (
                      <span className="block text-xs font-normal text-emerald-700">
                        Valid until {new Date(prescriptionFile.validUntil).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPrescriptionFile(null);
                      if (prescriptionInputRef.current) prescriptionInputRef.current.value = "";
                    }}
                    className="font-semibold text-red-700"
                  >
                    Remove file
                  </button>
                </div>
              )}
              {prescriptionError && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{prescriptionError}</p>}
              {isUploading && <p role="status" className="mt-3 text-sm font-semibold text-emerald-800">Uploading prescription...</p>}
            </Step>
          )}

          <Step number={requiresPrescription ? "3" : "2"} title="Patient & payment" icon={Wallet}>
            <PersonSelect id="order-person" label="Ordering for" members={members} value={orderForId} onChange={setOrderForId} />
            <fieldset className="mt-5">
              <legend className="mb-3 text-sm font-semibold text-slate-700">Payment</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <OptionCard name="payment-method" value="cod" checked={paymentMethod === "cod"} onChange={() => setPaymentMethod("cod")} icon={Wallet} title="Cash on delivery" hint={`Pay ₹${total} when the medicines arrive.`} />
                <OptionCard
                  name="payment-method"
                  value="online"
                  checked={paymentMethod === "online"}
                  onChange={() => setPaymentMethod("online")}
                  icon={CreditCard}
                  title="Pay online"
                  hint={config.online ? "UPI, cards, netbanking and wallets." : "Not available right now."}
                  disabled={!config.online}
                />
              </div>
            </fieldset>
          </Step>
        </div>

        {/* Order summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
            <div className="bg-gradient-to-br from-emerald-600 to-teal-600 px-5 py-4 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/80">Order summary</p>
              <p className="mt-1 font-extrabold">{cart[0].storeName}</p>
            </div>
            <ul className="divide-y divide-slate-100 px-5">
              {cart.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <ProductImage src={item.image} alt="" className="h-12 w-12 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {item.name} {item.prescriptionRequired && <span className="ml-1 rounded bg-orange-100 px-1.5 text-[10px] font-bold text-orange-700">Rx</span>}
                    </p>
                    <p className="text-xs text-slate-500">₹{item.price} each</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <button type="button" aria-label={`Decrease ${item.name}`} onClick={() => setQuantity(item.id, item.quantity - 1)} className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-600"><Minus size={12} /></button>
                      <span aria-label={`${item.name} quantity`} className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                      <button type="button" aria-label={`Increase ${item.name}`} onClick={() => setQuantity(item.id, Math.min(20, item.quantity + 1))} className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-600"><Plus size={12} /></button>
                      <button type="button" aria-label={`Remove ${item.name}`} onClick={() => removeItem(item.id)} className="ml-1 text-slate-400 hover:text-red-600"><Trash2 size={14} /></button>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-slate-900">₹{item.price * item.quantity}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-slate-100 px-5 py-4 text-sm">
              <div className="flex justify-between text-slate-600"><dt>Medicines</dt><dd>₹{subtotal}</dd></div>
              <div className="flex justify-between text-slate-600">
                <dt>Delivery</dt>
                <dd>{deliveryFee ? `₹${deliveryFee}` : <span className="font-semibold text-emerald-700">Free</span>}</dd>
              </div>
              {amountForFreeDelivery > 0 && (
                <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">Add ₹{amountForFreeDelivery} more for free delivery.</p>
              )}
              {savings.discount > 0 && <div className="flex justify-between text-emerald-700"><dt>Coupon {savings.couponCode}</dt><dd>−₹{savings.discount}</dd></div>}
              {savings.walletUsed > 0 && <div className="flex justify-between text-indigo-700"><dt>Wallet</dt><dd>−₹{savings.walletUsed}</dd></div>}
              <div className="flex justify-between border-t border-dashed border-slate-200 pt-3 text-base font-extrabold text-slate-950"><dt>Total</dt><dd>₹{total}</dd></div>
            </dl>
            {isPatient && <CheckoutSavings token={token} subtotal={subtotal} payable={payable} onChange={onSavingsChange} />}
            <div className="border-t border-slate-100 p-5">
              {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
              <button
                type="submit"
                disabled={Boolean(orderBlocker) || isSubmitting}
                className="w-full rounded-xl bg-blue-700 px-6 py-3.5 font-bold text-white shadow-lg disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                {isSubmitting ? "Placing order..." : paymentMethod === "online" ? `Pay ₹${total} & place order` : `Place order · ₹${total}`}
              </button>
              {orderBlocker && <p role="status" className="mt-3 text-sm font-medium text-amber-800">{orderBlocker}</p>}
              <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><ShieldCheck size={14} className="text-emerald-600" /> The pharmacy confirms your order, then you can track the rider live.</p>
            </div>
          </div>
        </aside>
      </form>
    );
  })();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader icon={ShoppingBag} tone="emerald" eyebrow="Medicines" title="Checkout" subtitle="Choose delivery, add your prescription if needed, and pay securely." />
        {searchParams.get("missing") && (
          <p role="status" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Not in stock at this pharmacy right now: <strong>{searchParams.get("missing")}</strong>. Search for them on the Medicines page after this order.
          </p>
        )}
        {body}
      </main>
    </div>
  );
};

export default Checkout;
