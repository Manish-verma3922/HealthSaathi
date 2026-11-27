import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { useCart } from "../context/useCart.js";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";

import MedicineCard from "../components/medical/MedicineCard";
import ServiceUnavailable from "../components/ServiceUnavailable";
import MedicalStoreCard from "../components/medical/MedicalStoreCard";
import MedicineSearch from "../components/medical/MedicineSearch";
import MedicalFilter from "../components/medical/MedicalFilter";
import MedicinesHero from "../components/medical/MedicinesHero";

const categoryIcons = {
  "Pain Relief": "🩹",
  "Cold & Fever": "🤧",
  Vitamins: "💚",
  Diabetes: "🩺",
  "Heart Care": "❤️",
  "Skin Care": "✨",
  "Digestive Care": "🍃",
  Antibiotics: "💊",
};

const Medicines = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { location } = useLocation();
  // =========================
  // Search & Filter States
  // =========================
  const [searchTerm, setSearchTerm] = useState(
    () => searchParams.get("search") ?? "",
  );
  const selectedStoreId = searchParams.get("store") ?? "";
  const [selectedCategory, setSelectedCategory] = useState(() => {
    const category = searchParams.get("category");
    return category || "All";
  });
  const [maxPrice, setMaxPrice] = useState(1000);
  const [maxDistance, setMaxDistance] = useState("any");
  const [inStockOnly, setInStockOnly] = useState(false);
  const resultsRef = useRef(null);
  const {
    items: cart,
    addItem,
    clearCart,
    subtotal: cartTotal,
  } = useCart();
  const [catalogueMedicines, setCatalogueMedicines] = useState([]);
  const [catalogueCategories, setCatalogueCategories] = useState([]);
  const [stores, setStores] = useState([]);
  const [cartError, setCartError] = useState("");
  const [catalogueError, setCatalogueError] = useState("");
  const [isLoadingCatalogue, setIsLoadingCatalogue] = useState(true);
  const [catalogueAvailable, setCatalogueAvailable] = useState(true);
  const quickCategories = useMemo(() => [
    { name: "All", icon: "💊" },
    ...catalogueCategories.map((name) => ({
      name,
      icon: categoryIcons[name] ?? "💊",
    })),
  ], [catalogueCategories]);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (searchTerm.trim()) query.set("search", searchTerm.trim());
    if (selectedCategory !== "All") query.set("category", selectedCategory);
    query.set("maxPrice", String(maxPrice));
    if (location) query.set("maxDistance", maxDistance);
    if (inStockOnly) query.set("inStock", "true");
    if (selectedStoreId) query.set("storeId", selectedStoreId);
    if (location) {
      query.set("latitude", String(location.latitude));
      query.set("longitude", String(location.longitude));
    }

    api.get(`/medicines?${query.toString()}`, { signal: controller.signal })
      .then(({ medicines: results, available }) => {
        setCatalogueAvailable(available !== false);
        setCatalogueMedicines(results.map((medicine) => ({
          ...medicine,
          id: medicine._id,
          storeId: medicine.pharmacy?._id,
          storeName: medicine.pharmacy?.name ?? "Pharmacy unavailable",
          inStock: medicine.stockQuantity > 0,
          distance: medicine.distance,
        })));
        setCatalogueError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setCatalogueError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingCatalogue(false);
      });

    return () => controller.abort();
  }, [
    searchTerm,
    selectedCategory,
    maxPrice,
    maxDistance,
    inStockOnly,
    selectedStoreId,
    location,
  ]);

  useEffect(() => {
    const controller = new AbortController();
    const locationQuery = new URLSearchParams();
    if (location) {
      locationQuery.set("latitude", String(location.latitude));
      locationQuery.set("longitude", String(location.longitude));
    }
    Promise.all([
      api.get("/medicines/categories", { signal: controller.signal }),
      api.get(`/pharmacies?${locationQuery.toString()}`, { signal: controller.signal }),
    ])
      .then(([{ categories }, { pharmacies }]) => {
        setCatalogueCategories(categories);
        const pharmacyResults = pharmacies.map((pharmacy) => ({
          id: pharmacy._id,
          storeName: pharmacy.name,
          ownerName: pharmacy.ownerName || "Pharmacy profile",
          image: pharmacy.image || "https://images.unsplash.com/photo-1576602976047-174e57a47881?auto=format&fit=crop&w=800&q=80",
          rating: pharmacy.rating ? String(pharmacy.rating) : "—",
          reviews: pharmacy.reviews || 0,
          distance: location &&
            pharmacy.latitude !== undefined &&
            pharmacy.longitude !== undefined
            ? pharmacy.distance
            : null,
          address: pharmacy.address,
          totalMedicines: null,
          openingTime: null,
          closingTime: null,
          isOpen: null,
          stationId: pharmacy.stationId,
          stationName: pharmacy.stationName,
          stationDistance: pharmacy.stationDistance ?? null,
          latitude: pharmacy.latitude,
          longitude: pharmacy.longitude,
        }));
        setStores(pharmacyResults);
      })
      .catch((error) => {
        if (error.name !== "AbortError") setCatalogueError(error.message);
      });
    return () => controller.abort();
  }, [location]);

  const filteredMedicines = catalogueMedicines;

  const handleSearch = () => {
    resultsRef.current?.scrollIntoView?.({
      behavior: "smooth",
      block: "start",
    });
  };

  // =========================
  // Add To Cart
  // =========================
  const handleAddToCart = (medicine) => {
    const error = addItem(medicine);
    setCartError(error);
  };

  // =========================
  // Visit Store
  // =========================
  const handleVisitStore = (store) => {
    setSearchTerm("");
    setSelectedCategory("All");
    setMaxPrice(1000);
    setMaxDistance("any");
    setInStockOnly(false);
    navigate(`/medicines?store=${encodeURIComponent(store.id)}`);
  };

  if (searchParams.get("checkout") === "1") {
    const prescription = searchParams.get("prescription");
    return <Navigate replace to={`/checkout${prescription ? `?prescription=${encodeURIComponent(prescription)}` : ""}`} />;
  }

  return (
    <div className="min-h-screen bg-slate-50">

      {/* Navbar */}
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">

        {cartError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
          >
            <p>{cartError}</p>
            <button
              type="button"
              onClick={() => {
                clearCart();
                setCartError("");
              }}
              className="shrink-0 font-semibold underline"
            >
              Clear cart
            </button>
          </div>
        )}

        {catalogueError && (
          <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            Catalogue API error: {catalogueError}
          </p>
        )}

        {cart.length > 0 && (
          <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-100 bg-white p-5 shadow-xl shadow-emerald-900/5 animate-fade-up">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg">
                <ShoppingBag size={22} />
              </span>
              <div>
                <p className="font-extrabold text-slate-950">
                  {cart.reduce((count, item) => count + item.quantity, 0)} items · ₹{cartTotal}
                </p>
                <p className="text-sm text-slate-500">From {cart[0].storeName}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/cart" className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">View cart</Link>
              <Link to="/checkout" className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white">
                Checkout <ArrowRight size={16} />
              </Link>
            </div>
          </section>
        )}

        {/* ==================================
            HERO SECTION
        ================================== */}
        <MedicinesHero>
          <MedicineSearch
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            onSearch={handleSearch}
          />
        </MedicinesHero>


        {/* ==================================
            QUICK CATEGORIES
        ================================== */}
        <section className="mt-10">

          <div className="flex items-center justify-between">

            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
                Browse
              </p>

              <h2 className="mt-1 text-2xl font-bold text-slate-900">
                Shop by Category
              </h2>
            </div>

          </div>

          <div className="mt-5 flex gap-3 overflow-x-auto pb-2">

            {quickCategories.map((category) => (
              <button
                key={category.name}
                onClick={() =>
                  setSelectedCategory(category.name)
                }
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition ${
                  selectedCategory === category.name
                    ? "border-transparent bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-600/25"
                    : "border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50 hover:shadow-md"
                }`}
              >
                <span>{category.icon}</span>
                {category.name}
              </button>
            ))}

          </div>

        </section>


        {/* ==================================
            MEDICINES SECTION
        ================================== */}
        <section className="mt-10">

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">

            {/* FILTER */}
            <aside className="lg:col-span-1">

              <div className="lg:sticky lg:top-24">
                <MedicalFilter
                  categories={["All", ...catalogueCategories]}
                  selectedCategory={selectedCategory}
                  setSelectedCategory={setSelectedCategory}
                  maxPrice={maxPrice}
                  setMaxPrice={setMaxPrice}
                  maxDistance={maxDistance}
                  setMaxDistance={setMaxDistance}
                  locationAvailable={Boolean(location)}
                  inStockOnly={inStockOnly}
                  setInStockOnly={setInStockOnly}
                />
              </div>

            </aside>


            {/* RESULTS */}
            <div ref={resultsRef} id="medicine-results" className="scroll-mt-24 lg:col-span-3">

              {/* Result Header */}
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">

                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    {selectedStoreId
                      ? `Medicines from ${
                          stores.find((store) => store.id === selectedStoreId)
                            ?.storeName ?? "selected store"
                        }`
                      : "Medicines"}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {filteredMedicines.length} medicines available
                  </p>
                  {selectedStoreId && (
                    <button
                      type="button"
                      onClick={() => navigate("/medicines")}
                      className="mt-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
                    >
                      Browse all medicines
                    </button>
                  )}
                </div>

              </div>


              {/* Medicine Cards */}
              {location && !catalogueAvailable ? (
                <ServiceUnavailable />
              ) : isLoadingCatalogue ? (
                <div role="status" className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                  Loading medicine catalogue...
                </div>
              ) : filteredMedicines.length > 0 ? (

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">

                  {filteredMedicines.map((medicine) => (
                    <MedicineCard
                      key={medicine.id}
                      medicine={medicine}
                      onAddToCart={handleAddToCart}
                    />
                  ))}

                </div>

              ) : (

                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">

                  <div className="text-5xl">
                    🔍
                  </div>

                  <h3 className="mt-4 text-xl font-bold text-slate-900">
                    No medicines found
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    Try another medicine name or change your filters.
                  </p>

                </div>

              )}

            </div>

          </div>

        </section>


        {/* ==================================
            MEDICAL STORES
        ================================== */}
        <section className="mt-16">

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">

            <div>

              <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
                Nearby
              </p>

              <h2 className="mt-1 text-2xl font-bold text-slate-900">
                Nearby Pharmacies
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                  Store details come from the API. Distance is shown only for pharmacies with verified coordinates.
              </p>

            </div>

            <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
              {stores.length} pharmacies
            </span>

          </div>


          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">

            {stores.map((store) => (
              <MedicalStoreCard
                key={store.id}
                store={store}
                onVisitStore={handleVisitStore}
              />
            ))}

          </div>

        </section>


        {/* ==================================
            TRUST SECTION
        ================================== */}
        <section className="mt-16 overflow-hidden rounded-[2rem] bg-slate-950 p-8 text-white shadow-2xl shadow-slate-900/10 md:p-12">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-cyan-300">Why Health Saathi?</p>
            <h2 className="mt-2 text-2xl font-extrabold md:text-3xl">Medicines you can trust, delivered with care</h2>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              ["🏪", "Licensed pharmacies", "Every store's drug licence is checked by our team before it can sell on Health Saathi.", "from-indigo-500 to-blue-600"],
              ["🔒", "Pharmacist-checked prescriptions", "Rx medicines are sent only after the pharmacist reviews your prescription.", "from-emerald-500 to-teal-600"],
              ["🚚", "Tracked delivery", "Follow your rider live, pay on delivery or online, or collect at your railway station.", "from-pink-500 to-fuchsia-600"],
            ].map(([icon, title, text, color]) => (
              <div key={title} className="rounded-3xl border border-white/10 bg-white/5 p-6 text-center transition hover:-translate-y-1 hover:bg-white/10">
                <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${color} text-2xl shadow-lg`}>{icon}</div>
                <h3 className="mt-4 font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-300">{text}</p>
              </div>
            ))}
          </div>
        </section>

      </main>

    </div>
  );
};

export default Medicines;