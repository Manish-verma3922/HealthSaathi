import { useEffect, useState } from "react";
import { ArrowLeft, Check, MapPin, ShieldAlert, ShoppingBag, Star } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { useCart } from "../context/useCart.js";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";
import NearbyAvailability from "../components/medical/NearbyAvailability";
import CheaperOptions from "../components/medical/CheaperOptions";
import ReviewsList from "../components/reviews/ReviewsList";
import ReviewForm from "../components/reviews/ReviewForm";
import { useAuth } from "../context/useAuth";
import ProductImage from "../components/medical/ProductImage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const MedicineDetails = () => {
  const { medicineId } = useParams();
  const navigate = useNavigate();
  const [medicine, setMedicine] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const { addItem, itemCount } = useCart();
  const { location } = useLocation();
  const [cartMessage, setCartMessage] = useState("");
  const { token, user } = useAuth();
  const [reviewsVersion, setReviewsVersion] = useState(0);
  useDocumentTitle(medicine?.name ?? (loadError ? "Product not found" : "Medicine"));

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (location) {
      query.set("latitude", String(location.latitude));
      query.set("longitude", String(location.longitude));
    }
    api.get(`/medicines/${medicineId}?${query.toString()}`, { signal: controller.signal })
      .then(({ medicine: result }) => {
        setMedicine({
          ...result,
          id: result._id,
          storeId: result.pharmacy?._id,
          storeName: result.pharmacy?.name ?? "Pharmacy unavailable",
          inStock: result.stockQuantity > 0,
          distance: result.distance,
        });
        setLoadError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setMedicine(null);
          setLoadError(error.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [medicineId, location]);

  if (isLoading || (medicine && medicine.id !== medicineId)) {
    return (
      <>
        <Navbar />
        <main role="status" className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center px-4 text-slate-700">
          Loading medicine details...
        </main>
      </>
    );
  }

  if (!medicine) {
    return (
      <>
        <Navbar />
        <main className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-4 text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-blue-700">
            Catalogue
          </p>
          <h1 className="mt-3 text-3xl font-bold text-slate-950">
            Product not found
          </h1>
          <p className="mt-2 text-slate-600">
            {loadError || "This product may no longer be in the catalogue."}
          </p>
          <Link
            to="/medicines"
            className="mt-5 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
          >
            Browse medicines
          </Link>
        </main>
      </>
    );
  }

  const handleAddToCart = () => {
    const error = addItem(medicine);
    setCartMessage(error || `${medicine.name} added to your cart.`);
  };

  return (
    <>
      <Navbar />
      <main className="min-h-[65vh] bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
            <Link to="/" className="hover:text-blue-800">
              Home
            </Link>
            <span className="px-2">/</span>
            <Link to="/medicines" className="hover:text-blue-800">
              Medicines
            </Link>
            <span className="px-2">/</span>
            <span className="text-slate-800">{medicine.name}</span>
          </nav>

          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <section className="relative flex min-h-80 items-center justify-center overflow-hidden rounded-3xl border border-slate-200 bg-white p-8">
              {medicine.prescriptionRequired && (
                <span className="absolute left-5 top-5 rounded-full bg-orange-100 px-3 py-1.5 text-xs font-bold text-orange-800">
                  Prescription required
                </span>
              )}
              <ProductImage src={medicine.image} alt={medicine.name} className="h-80 w-full rounded-2xl" iconSize={64} />
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">
                {medicine.category} · pharmacy listing
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
                {medicine.name}
              </h1>
              <p className="mt-2 text-slate-600">Brand: {medicine.brand}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm font-semibold text-amber-900">
                  <Star size={15} className="fill-amber-400 text-amber-500" />
                  {medicine.rating} ({medicine.reviews} ratings)
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-sm text-slate-700">
                  {medicine.packSize}
                </span>
              </div>

              <div className="mt-6 flex items-baseline gap-3">
                <span className="text-3xl font-black text-slate-950">
                  ₹{medicine.price}
                </span>
                {medicine.originalPrice > medicine.price && (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      ₹{medicine.originalPrice}
                    </span>
                    <span className="text-sm font-semibold text-emerald-700">
                      {Math.round((1 - medicine.price / medicine.originalPrice) * 100)}% off
                    </span>
                  </>
                )}
              </div>

              <div className="mt-5 rounded-xl bg-slate-50 p-4">
                <p className="text-sm font-bold text-slate-900">
                  Product description
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {medicine.description}
                </p>
              </div>

              <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-blue-950">
                  <MapPin size={16} />
                  Pharmacy
                </p>
                <p className="mt-1 text-sm text-blue-900">
                  {medicine.storeName} · {medicine.distance === null
                    ? "distance not available"
                    : `approximately ${medicine.distance} km`}
                </p>
                <p className="mt-1 text-xs text-blue-800">
                  Availability and prices come from the current API listing.
                </p>
              </div>

              {medicine.prescriptionRequired && (
                <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm leading-6 text-orange-950">
                  <p className="flex items-center gap-2 font-bold">
                    <ShieldAlert size={17} />
                    Prescription required
                  </p>
                  <p className="mt-1">
                    Upload a photo or PDF of your prescription at checkout.
                    The pharmacist reviews it before accepting your order.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!medicine.inStock}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3.5 font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {medicine.inStock ? (
                  <>
                    <ShoppingBag size={18} /> Add to cart
                  </>
                ) : (
                  "Out of stock"
                )}
              </button>
              {cartMessage && (
                <p
                  role={cartMessage.startsWith(`${medicine.name} added`) ? "status" : "alert"}
                  className={`mt-3 text-sm ${
                    cartMessage.startsWith(`${medicine.name} added`)
                      ? "text-emerald-800"
                      : "text-red-700"
                  }`}
                >
                  {cartMessage}
                </p>
              )}
              {itemCount > 0 && (
                <button
                  type="button"
                  onClick={() => navigate("/cart")}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Check size={17} /> View cart ({itemCount})
                </button>
              )}
              <p className="mt-4 text-xs leading-5 text-slate-500">
                {medicine.disclaimer}
              </p>
              <Link
                to="/medicines"
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-800 hover:text-blue-950"
              >
                <ArrowLeft size={16} /> Back to medicines
              </Link>
            </section>
          </div>
          <NearbyAvailability medicine={medicine} />
          <CheaperOptions medicine={medicine} />
          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="text-xl font-bold text-slate-950">Ratings & reviews</h2>
            {token && user?.role === "patient" && (
              <ReviewForm
                targetType="medicine"
                target={medicine.id}
                token={token}
                title="Rate this medicine"
                onSaved={() => setReviewsVersion((version) => version + 1)}
              />
            )}
            <div className="mt-5">
              <ReviewsList targetType="medicine" target={medicine.id} refreshKey={reviewsVersion} />
            </div>
          </section>
        </div>
      </main>
    </>
  );
};

export default MedicineDetails;
