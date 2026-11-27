import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, MapPin, ShoppingCart, Store, XCircle } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import { describeItem } from "../components/prescription/prescriptionText";
import { useAuth } from "../context/useAuth";
import { useCart } from "../context/useCart";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";
import PageHeader from "../components/PageHeader";
import { FileText as HeaderIcon } from "lucide-react";

// Turns a pharmacy's matches into cart lines (the same shape the medicines page uses).
const toCartItems = ({ pharmacy, matches }) => matches.map(({ medicine }) => ({
  ...medicine,
  id: medicine._id,
  storeId: pharmacy._id,
  storeName: pharmacy.name,
  inStock: medicine.stockQuantity > 0,
  quantity: 1,
}));

const PharmacyOption = ({ option, items, onChoose }) => {
  const { pharmacy, matches, missing, total } = option;
  const complete = missing.length === 0;
  return (
    <li className={`rounded-2xl border bg-white p-5 shadow-sm ${complete ? "border-green-200" : "border-slate-200"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-slate-950"><Store size={18} className="text-blue-700" /> {pharmacy.name}</h3>
          <p className="mt-1 text-sm text-slate-600">
            {pharmacy.address}
            {pharmacy.distance !== null && pharmacy.distance !== undefined && ` · ${pharmacy.distance} km away`}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${complete ? "bg-green-50 text-green-800 ring-green-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>
          {complete ? "All medicines available" : `${matches.length} of ${items.length} available`}
        </span>
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {matches.map(({ itemIndex, medicine, exact }) => (
          <li key={medicine._id} className="flex items-start gap-2">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-green-600" />
            <span className="flex-1">
              <span className="font-medium text-slate-900">{medicine.name}</span>
              <span className="text-slate-500"> · {medicine.brand}{medicine.packSize ? ` · ${medicine.packSize}` : ""}</span>
              {!exact && <span className="block text-xs text-amber-700">Closest match for “{items[itemIndex].name}”. Check with the pharmacist if unsure.</span>}
            </span>
            <span className="font-semibold text-slate-900">₹{medicine.price}</span>
          </li>
        ))}
        {missing.map((itemIndex) => (
          <li key={`missing-${itemIndex}`} className="flex items-start gap-2 text-slate-500">
            <XCircle size={17} className="mt-0.5 shrink-0 text-slate-400" />
            <span className="flex-1">{items[itemIndex].name} — not available here</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-sm text-slate-600">One pack each · <strong className="text-slate-950">₹{total}</strong></p>
        <button type="button" onClick={() => onChoose(option)} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800">
          <ShoppingCart size={16} /> Add to cart & checkout
        </button>
      </div>
    </li>
  );
};

const PrescriptionOrder = () => {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const { items: cartItems, replaceItems } = useCart();
  const { location, openLocationPicker } = useLocation();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const isPatient = Boolean(token && user?.role === "patient");

  useEffect(() => {
    if (!isPatient) return undefined;
    const controller = new AbortController();
    const query = location ? `?latitude=${location.latitude}&longitude=${location.longitude}` : "";
    api.get(`/appointments/${appointmentId}/prescription/pharmacies${query}`, { token, signal: controller.signal })
      .then((data) => {
        setResult(data);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      });
    return () => controller.abort();
  }, [appointmentId, isPatient, location, token]);

  const choose = (option) => {
    replaceItems(toCartItems(option));
    const file = result.appointment.ePrescription.file;
    navigate(`/checkout${file ? `?prescription=${file}` : ""}`);
  };

  const items = result?.appointment.ePrescription.items ?? [];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        {!isPatient ? (
          <SignInRequired title="Sign in to order your medicines" message="Sign in with the patient account the prescription was written for." />
        ) : (
          <>
            <Link to="/my-appointments" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
              <ArrowLeft size={16} /> My appointments
            </Link>
            <PageHeader
              className="mt-3"
              icon={HeaderIcon}
              tone="emerald"
              eyebrow="e-Prescription"
              title="Order your prescribed medicines"
              subtitle={result ? `Prescribed by ${result.appointment.doctor?.name}. Your prescription is attached to the order automatically.` : "Finding pharmacies that stock your medicines…"}
            />

            {error && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</p>}

            {result && (
              <>
                <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="font-bold text-slate-950">Prescription</h2>
                  <ol className="mt-3 space-y-1.5 text-sm">
                    {items.map((item, index) => (
                      <li key={`${item.name}-${index}`}>
                        <span className="font-medium text-slate-900">{index + 1}. {item.name}</span>
                        {describeItem(item) && <span className="text-slate-500"> — {describeItem(item)}</span>}
                      </li>
                    ))}
                  </ol>
                </section>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-sm text-slate-700">
                    <MapPin size={16} className="text-blue-700" />
                    {location ? `Pharmacies near ${location.address || "your location"}` : "Set your location to see pharmacies that deliver to you."}
                  </p>
                  <button type="button" onClick={openLocationPicker} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">
                    {location ? "Change location" : "Set location"}
                  </button>
                </div>
                {cartItems.length > 0 && (
                  <p className="mt-3 text-xs text-slate-500">Choosing a pharmacy replaces the items now in your cart.</p>
                )}

                {result.available === false ? (
                  <p className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                    We do not deliver to this location yet. Try another location.
                  </p>
                ) : result.pharmacies.length === 0 ? (
                  <p className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                    No nearby pharmacy has these medicines in stock right now. You can download the prescription from My Appointments and buy them at any chemist.
                  </p>
                ) : (
                  <ul className="mt-6 space-y-4">
                    {result.pharmacies.map((option) => (
                      <PharmacyOption key={option.pharmacy._id} option={option} items={items} onChoose={choose} />
                    ))}
                  </ul>
                )}
              </>
            )}
            {!result && !error && <p role="status" className="mt-10 text-center text-slate-600">Finding pharmacies...</p>}
          </>
        )}
      </main>
    </div>
  );
};

export default PrescriptionOrder;
