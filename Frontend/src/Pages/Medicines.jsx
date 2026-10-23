// import Navbar from "../components/Navbar";

// const Medicines = () => {
//   return (
//     <div className="min-h-screen bg-slate-50">
//       <Navbar />
//       <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
//         <div className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
//           <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-600">
//             Medicines
//           </p>
//           <h1 className="mt-4 text-3xl font-bold text-slate-900">
//             Order trusted medicines
//           </h1>
//           <p className="mt-4 text-slate-600">
//             This page can be expanded with medicine categories, search, cart,
//             and checkout flow.
//           </p>
//         </div>
//       </main>
//     </div>
//   );
// };

// export default Medicines;




















import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import { useCart } from "../context/useCart.js";
import { useAuth } from "../context/useAuth";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";
import { distanceInKm } from "../utils/geo";

import MedicineCard from "../components/medical/MedicineCard";
import ServiceUnavailable from "../components/ServiceUnavailable";
import { payForOrder } from "../utils/razorpayCheckout";
import MedicalStoreCard from "../components/medical/MedicalStoreCard";
import MedicineSearch from "../components/medical/MedicineSearch";
import MedicalFilter from "../components/medical/MedicalFilter";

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
  const { token, user } = useAuth();
  const { location, detectLocation, serviceStatus, openLocationPicker } = useLocation();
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
    setQuantity,
    clearCart,
    subtotal: cartTotal,
  } = useCart();
  const [showCheckout, setShowCheckout] = useState(
    () => searchParams.get("checkout") === "1",
  );
  const [deliveryMode, setDeliveryMode] = useState("address");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [isOnlinePaymentAvailable, setIsOnlinePaymentAvailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/payments/config", { signal: controller.signal })
      .then(({ methods }) => setIsOnlinePaymentAvailable(Boolean(methods?.online)))
      .catch(() => setIsOnlinePaymentAvailable(false));
    return () => controller.abort();
  }, []);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [selectedStationId, setSelectedStationId] = useState("");
  const [trainNumber, setTrainNumber] = useState("");
  const [coachNumber, setCoachNumber] = useState("");
  const [trainArrival, setTrainArrival] = useState("");
  const [locationStatus, setLocationStatus] = useState("");
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [demoOrderPlaced, setDemoOrderPlaced] = useState(false);
  const [stationTraffic, setStationTraffic] = useState("normal");
  const [stationPartnerAvailability, setStationPartnerAvailability] =
    useState("available");
  const [cartError, setCartError] = useState("");
  const [orderMessage, setOrderMessage] = useState("");
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [prescriptionFile, setPrescriptionFile] = useState(null);
  const [isUploadingPrescription, setIsUploadingPrescription] = useState(false);
  const [prescriptionError, setPrescriptionError] = useState("");
  const prescriptionInputRef = useRef(null);
  const [now, setNow] = useState(null);
  const [catalogueMedicines, setCatalogueMedicines] = useState([]);
  const [catalogueCategories, setCatalogueCategories] = useState([]);
  const [stores, setStores] = useState([]);
  const [stations, setStations] = useState([]);
  const [catalogueError, setCatalogueError] = useState("");
  const [isLoadingCatalogue, setIsLoadingCatalogue] = useState(true);
  const [catalogueAvailable, setCatalogueAvailable] = useState(true);
  const [lastOrderId, setLastOrderId] = useState("");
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
      api.get("/pilot-stations", { signal: controller.signal }),
    ])
      .then(([{ categories }, { pharmacies }, { stations: stationResults }]) => {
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
        const stationList = stationResults.map((station) => ({
          ...station,
          id: station.stationId,
          stores: pharmacyResults
            .filter((store) => store.stationId === station.stationId)
            .map((store) => ({
              id: store.id,
              name: store.storeName,
              distance: store.stationDistance,
            })),
        }));
        setStations(stationList);
        setSelectedStationId((current) => current || stationList[0]?.id || "");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setCatalogueError(error.message);
      });
    return () => controller.abort();
  }, [location]);

  useEffect(() => {
    const updateCurrentTime = () => setNow(Date.now());
    updateCurrentTime();
    const timer = window.setInterval(updateCurrentTime, 60_000);
    return () => window.clearInterval(timer);
  }, []);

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
    if (error) return;
    setDemoOrderPlaced(false);
  };

  const updateCartQuantity = (medicineId, quantity) => {
    setQuantity(medicineId, quantity);
    const updatedItems =
      quantity <= 0
        ? cart.filter((item) => item.id !== medicineId)
        : cart;
    if (!updatedItems.some((item) => item.prescriptionRequired)) {
      setPrescriptionFile(null);
      setPrescriptionError("");
      if (prescriptionInputRef.current) {
        prescriptionInputRef.current.value = "";
      }
    }
    setCartError("");
    setDemoOrderPlaced(false);
    setOrderMessage("");
  };

  const detectDeliveryLocation = async () => {
    setIsDetectingLocation(true);
    setLocationStatus("");
    try {
      const currentPosition = await detectLocation();
      const nearestStation = stations
        .map((station) => ({
          station,
          distance: distanceInKm(currentPosition, station),
        }))
        .sort((first, second) => first.distance - second.distance)[0];
      if (!nearestStation) {
        setLocationStatus("Location mil gayi, lekin API se pilot station list nahi mili. Address delivery chunein.");
        return;
      }
      const nearestPharmacy = stores
        .filter((store) => store.latitude !== undefined && store.longitude !== undefined)
        .map((store) => ({ store, distance: distanceInKm(currentPosition, store) }))
        .sort((first, second) => first.distance - second.distance)[0];
      if (nearestPharmacy) {
        if (
          nearestPharmacy.distance <= 5 &&
          nearestPharmacy.store.id === cart[0]?.storeId
        ) {
          setDeliveryMode("address");
          setLocationStatus(
            `Aap ${nearestPharmacy.store.storeName} ke paas hain (lagbhag ${nearestPharmacy.distance.toFixed(1)} km). Address delivery chuni hai.`,
          );
        } else {
          setDeliveryMode("address");
          setLocationStatus(
            `Aapki nearest listed pharmacy ${nearestPharmacy.store.storeName} hai (${nearestPharmacy.distance.toFixed(1)} km), lekin cart usi store se nahi hai. Address manually confirm karein.`,
          );
        }
      } else if (nearestStation.distance <= 1.5 &&
        cartStore?.stationId === nearestStation.station.id) {
        setDeliveryMode("station");
        setSelectedStationId(nearestStation.station.id);
        setLocationStatus(
          `Aap ${nearestStation.station.name} ke paas hain. Station handover suggest hai—order se pehle station details confirm karein.`,
        );
      } else {
        setDeliveryMode("address");
        setLocationStatus(
          "Location mil gayi. Pharmacy ki verified GPS location available nahi hai; exact delivery address manually enter karein.",
        );
      }
    } catch (error) {
      setLocationStatus(error.message);
    } finally {
      setIsDetectingLocation(false);
    }
  };

  const selectedStation = stations.find(
    (station) => station.id === selectedStationId,
  );
  const cartStore = stations
    .flatMap((station) =>
      station.stores.map((store) => ({
        ...store,
        stationId: station.id,
        stationName: station.name,
      })),
    )
    .find((store) => store.id === cart[0]?.storeId);
  const selectedStationStore = selectedStation?.stores.find(
    (store) => store.id === cart[0]?.storeId,
  );
  const requiresPrescription = cart.some(
    (item) => item.prescriptionRequired,
  );
  const stationTrafficDelay = { light: 0, normal: 10, heavy: 25 }[
    stationTraffic
  ];
  const stationPartnerDelay = {
    available: 0,
    limited: 15,
    busy: 30,
  }[stationPartnerAvailability];
  const stationEstimatedMinutes = selectedStationStore
    ? 25 +
      Math.ceil(selectedStationStore.distance * 4) +
      stationTrafficDelay +
      stationPartnerDelay
    : null;
  const minutesUntilTrainArrival = (() => {
    if (!trainArrival || now === null) return null;
    const arrival = new Date(trainArrival);
    if (Number.isNaN(arrival.getTime())) return null;
    return Math.floor((arrival.getTime() - now) / 60_000);
  })();
  const stationHasEnoughTime =
    stationEstimatedMinutes !== null &&
    minutesUntilTrainArrival !== null &&
    minutesUntilTrainArrival >= stationEstimatedMinutes + 15;
  // The first thing stopping the order, in the words shown to the customer, or "" when ready.
  const orderBlocker = (() => {
    if (cart.length === 0) return "Add medicines to your cart.";
    if (requiresPrescription && !prescriptionFile?._id) {
      return isUploadingPrescription ? "Uploading your prescription..." : "Upload your prescription for the medicines marked Rx.";
    }
    if (token && user?.role !== "patient") return "Only patient accounts can place orders.";
    if (deliveryMode === "address") {
      const addressLength = deliveryAddress.trim().length;
      if (addressLength < 8) {
        return `Enter your full delivery address (at least 8 characters${addressLength ? `, ${8 - addressLength} more needed` : ""}).`;
      }
      if (!location) return "Set your delivery location using the Set location button.";
      if (serviceStatus === "checking") return "Checking whether we deliver to your location...";
      if (serviceStatus === "unavailable") return "We are not available at your delivery location yet.";
      if (serviceStatus !== "available") return "Could not confirm delivery to your location. Try changing the location.";
      return "";
    }
    if (!selectedStation || !selectedStationStore) return "Choose a station served by the pharmacy in your cart.";
    if (!trainNumber.trim()) return "Enter your train number.";
    if (!coachNumber.trim()) return "Enter your coach number.";
    if (!trainArrival) return "Enter the train arrival time.";
    if (!stationHasEnoughTime) return "The train arrives too soon for station handover. Choose address delivery instead.";
    return "";
  })();
  const canPlaceDemoOrder = Boolean(token) && !orderBlocker;

  const handleDemoOrder = async (event) => {
    event.preventDefault();
    if (!canPlaceDemoOrder || isSubmittingOrder) return;
    setIsSubmittingOrder(true);
    setCartError("");
    setOrderMessage("");
    try {
      const { order, checkout } = await api.post("/orders", {
        items: cart.map((item) => ({
          medicineId: String(item.id),
          quantity: item.quantity,
        })),
        delivery: deliveryMode === "address"
          ? {
              mode: "address",
              address: deliveryAddress.trim(),
              latitude: location.latitude,
              longitude: location.longitude,
            }
          : {
              mode: "station",
              stationId: selectedStationId,
              trainNumber: trainNumber.trim(),
              coachNumber: coachNumber.trim(),
              trainArrival: new Date(trainArrival).toISOString(),
            },
        paymentMethod,
        ...(requiresPrescription && { prescriptionId: prescriptionFile._id }),
      }, { token });
      // The order now exists (and holds its stock), so the cart is done either way.
      setDemoOrderPlaced(true);
      setLastOrderId(order._id);
      clearCart();
      setShowCheckout(false);
      setPrescriptionFile(null);
      if (checkout) {
        try {
          await payForOrder({ orderId: order._id, checkout, token });
          setOrderMessage("Payment received! The pharmacy will confirm your order shortly.");
        } catch (paymentError) {
          setOrderMessage(paymentError.message);
        }
      } else {
        setOrderMessage(
          `Order placed! Keep ₹${order.subtotal} ready for cash on delivery. The pharmacy will confirm it shortly.`,
        );
      }
    } catch (error) {
      setCartError(error.message);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handlePrescriptionChange = async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    setPrescriptionError("");
    setPrescriptionFile(null);
    setDemoOrderPlaced(false);

    if (!file) return;

    const supportedTypes = ["application/pdf", "image/jpeg", "image/png"];
    if (!supportedTypes.includes(file.type)) {
      setPrescriptionError("Choose a PDF, JPG or PNG file.");
      input.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPrescriptionError("Prescription files must be 5 MB or smaller.");
      input.value = "";
      return;
    }

    setIsUploadingPrescription(true);
    try {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("The file could not be read. Try another file."));
        reader.readAsDataURL(file);
      });
      const { prescription } = await api.post("/prescriptions", { fileName: file.name, data }, { token });
      setPrescriptionFile(prescription);
    } catch (error) {
      setPrescriptionError(error.message);
      input.value = "";
    } finally {
      setIsUploadingPrescription(false);
    }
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
                setDemoOrderPlaced(false);
                setPrescriptionFile(null);
                setPrescriptionError("");
                if (prescriptionInputRef.current) {
                  prescriptionInputRef.current.value = "";
                }
              }}
              className="shrink-0 font-semibold underline"
            >
              Clear cart
            </button>
          </div>
        )}

        {orderMessage && cart.length === 0 && (
          <p role="status" className="mb-6 rounded-xl border border-green-300 bg-green-50 p-4 text-sm text-green-900">
            {orderMessage}{" "}
            <Link className="font-semibold underline" to={lastOrderId ? `/my-orders/${lastOrderId}/track` : "/my-orders"}>
              Track your order
            </Link>
          </p>
        )}

        {catalogueError && (
          <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            Catalogue API error: {catalogueError}
          </p>
        )}

        {cart.length > 0 && (
          <section
            id="delivery"
            className="mb-8 scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
                  Your basket · {cart.reduce((count, item) => count + item.quantity, 0)} items
                </p>
                <h2 className="mt-1 text-2xl font-bold text-slate-900">
                  Choose how you want your order delivered
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Fulfilled by {cartStore?.name ?? cart[0].storeName} · listed pharmacy
                </p>
                {!token && (
                  <p className="mt-2 text-sm text-amber-800">
                    <Link className="font-semibold underline" to="/login">Sign in</Link>
                    {" "}with a patient account to submit an order request.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (showCheckout) {
                    setShowCheckout(false);
                    setDemoOrderPlaced(false);
                  } else {
                    navigate("/cart");
                  }
                }}
                className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
              >
                {showCheckout ? "Hide checkout" : "View cart"}
              </button>
            </div>

            {showCheckout && (
              <form onSubmit={handleDemoOrder} className="mt-6 space-y-6">
                {orderMessage && (
                  <p role="status" className="rounded-xl border border-green-300 bg-green-50 p-4 text-sm text-green-900">
                    {orderMessage}
                  </p>
                )}
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{item.name}</p>
                        <p className="text-sm text-slate-600">
                          ₹{item.price} each · {item.storeName}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="text-sm text-slate-600">
                          Qty
                          <input
                            aria-label={`${item.name} quantity`}
                            type="number"
                            min="0"
                            max="20"
                            value={item.quantity}
                            onChange={(event) =>
                              updateCartQuantity(
                                item.id,
                                Number(event.target.value),
                              )
                            }
                            className="ml-2 w-20 rounded-lg border border-slate-300 px-2 py-2"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.id, 0)}
                          className="text-sm font-semibold text-red-700 hover:text-red-800"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <p className="py-4 text-right font-bold text-slate-900">
                    Sample total: ₹{cartTotal}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">
                        Delivery destination
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        Location may suggest an option; you can always change it.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={detectDeliveryLocation}
                      disabled={isDetectingLocation}
                      className="rounded-xl border border-blue-300 bg-white px-4 py-2.5 text-sm font-semibold text-blue-800 disabled:opacity-60"
                    >
                      {isDetectingLocation
                        ? "Detecting location..."
                        : "Use my current location"}
                    </button>
                  </div>
                  {locationStatus && (
                    <p role="status" className="mt-3 text-sm text-slate-700">
                      {locationStatus}
                    </p>
                  )}
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    GPS sirf approximate location/station proximity batata hai;
                    yeh confirm nahi kar sakta ki aap train mein hain. Location
                    permission optional hai.
                  </p>
                </div>

                <fieldset>
                  <legend className="font-bold text-slate-900">
                    Delivery option
                  </legend>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className={`cursor-pointer rounded-2xl border p-4 ${deliveryMode === "address" ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white"}`}>
                      <input
                        type="radio"
                        name="deliveryMode"
                        value="address"
                        checked={deliveryMode === "address"}
                        onChange={() => {
                          setDeliveryMode("address");
                          setDemoOrderPlaced(false);
                        }}
                        className="mr-2 accent-blue-700"
                      />
                      <span className="font-semibold text-slate-900">
                        Home / any address
                      </span>
                      <span className="mt-1 block pl-6 text-sm text-slate-600">
                        Enter where you want the order delivered.
                      </span>
                    </label>
                    <label className={`cursor-pointer rounded-2xl border p-4 ${deliveryMode === "station" ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white"}`}>
                      <input
                        type="radio"
                        name="deliveryMode"
                        value="station"
                        checked={deliveryMode === "station"}
                        onChange={() => {
                          setDeliveryMode("station");
                          if (cart[0]?.stationId) {
                            setSelectedStationId(cart[0].stationId);
                          }
                          setDemoOrderPlaced(false);
                        }}
                        className="mr-2 accent-blue-700"
                      />
                      <span className="font-semibold text-slate-900">
                        Railway station handover
                      </span>
                      <span className="mt-1 block pl-6 text-sm text-slate-600">
                        {stations.length
                          ? `Pilot option · ${stations.map((station) => station.name).join(" or ")}.`
                          : "Station handover is unavailable until pilot locations load."}
                      </span>
                    </label>
                  </div>
                </fieldset>

                {deliveryMode === "address" ? (
                  <label className="block text-sm font-semibold text-slate-700">
                    Full delivery address
                    <textarea
                      required
                      minLength={8}
                      value={deliveryAddress}
                      onChange={(event) => {
                        setDeliveryAddress(event.target.value);
                        setDemoOrderPlaced(false);
                      }}
                      placeholder="House/flat, street, area, city, state and PIN code"
                      rows={3}
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal"
                    />
                    <span
                      className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-normal ${
                        serviceStatus === "unavailable" || !location ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700"
                      }`}
                    >
                      <span>
                        {!location
                          ? "Set your delivery location so the rider can find you."
                          : serviceStatus === "unavailable"
                            ? `We are not available at ${location.address} yet.`
                            : `Delivery pin: ${location.address}`}
                      </span>
                      <button type="button" onClick={openLocationPicker} className="font-semibold text-blue-700 underline">
                        {location ? "Change" : "Set location"}
                      </button>
                    </span>
                  </label>
                ) : (
                  <div className="grid gap-4 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
                    <div className="rounded-xl bg-blue-50 p-4 sm:col-span-2">
                      <p className="text-sm font-semibold text-blue-950">
                        Handover: {cartStore?.stationName ?? "Station unavailable"}
                      </p>
                      <p className="mt-1 text-sm text-blue-900">
                        Fulfilling pharmacy: {cartStore?.name ?? "Unknown pharmacy"} ·{" "}
                        {cartStore?.distance ?? "Distance unavailable"} km from station
                      </p>
                      <p className="mt-1 text-xs text-blue-800">
                        Cart items stay with their selected pharmacy. Clear the
                        cart to choose products from another pharmacy.
                      </p>
                    </div>
                    <label className="text-sm font-semibold text-slate-700">
                      Train number
                      <input
                        required
                        inputMode="numeric"
                        value={trainNumber}
                        onChange={(event) => {
                          setTrainNumber(event.target.value);
                          setDemoOrderPlaced(false);
                        }}
                        placeholder="Train number"
                        className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3"
                      />
                    </label>
                    <label className="text-sm font-semibold text-slate-700">
                      Coach number
                      <input
                        required
                        value={coachNumber}
                        onChange={(event) => {
                          setCoachNumber(event.target.value);
                          setDemoOrderPlaced(false);
                        }}
                        placeholder="e.g. S1"
                        className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3"
                      />
                    </label>
                    <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                      Expected arrival date and time
                      <input
                        required
                        type="datetime-local"
                        value={trainArrival}
                        onChange={(event) => {
                          setTrainArrival(event.target.value);
                          setDemoOrderPlaced(false);
                        }}
                        className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 sm:max-w-md"
                      />
                    </label>
                    <label className="text-sm font-semibold text-slate-700">
                      Sample traffic
                      <select
                        value={stationTraffic}
                        onChange={(event) => {
                          setStationTraffic(event.target.value);
                          setDemoOrderPlaced(false);
                        }}
                        className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3"
                      >
                        <option value="light">Light · demo</option>
                        <option value="normal">Normal · demo</option>
                        <option value="heavy">Heavy · demo</option>
                      </select>
                    </label>
                    <label className="text-sm font-semibold text-slate-700">
                      Sample delivery-partner availability
                      <select
                        value={stationPartnerAvailability}
                        onChange={(event) => {
                          setStationPartnerAvailability(event.target.value);
                          setDemoOrderPlaced(false);
                        }}
                        className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3"
                      >
                        <option value="available">Available · demo</option>
                        <option value="limited">Limited · add 15 min</option>
                        <option value="busy">Busy · add 30 min</option>
                      </select>
                    </label>
                    <div
                      role="status"
                      className="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-950 sm:col-span-2"
                    >
                      {stationEstimatedMinutes === null ? (
                        "Choose a sample pharmacy to estimate preparation and handover time."
                      ) : (
                        <>
                          Estimated preparation/travel: about{" "}
                          <strong>{stationEstimatedMinutes} minutes</strong>,
                          plus a 15-minute handover buffer. This is a demo
                          estimate, not live traffic or a delivery promise.
                        </>
                      )}
                      {minutesUntilTrainArrival !== null &&
                        (minutesUntilTrainArrival <= 0 ? (
                          <p className="mt-2 font-semibold text-red-700">
                            Arrival must be in the future.
                          </p>
                        ) : stationHasEnoughTime ? (
                          <p className="mt-2 font-semibold text-green-800">
                            Demo check: there appears to be enough time.
                          </p>
                        ) : (
                          <p className="mt-2 font-semibold text-red-700">
                            Demo check: there may not be enough time for this
                            station handover.
                          </p>
                        ))}
                    </div>
                    <p className="text-sm leading-6 text-slate-600 sm:col-span-2">
                      Train number aur arrival time live railway data se verify
                      nahi hote.
                      Station handover abhi sirf prototype hai; train ke coach
                      tak delivery available nahi hai. Order se pehle station
                      handover aur required railway permissions operationally
                      confirm karne honge.
                    </p>
                  </div>
                )}

                <fieldset>
                  <legend className="font-semibold text-slate-900">Payment</legend>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {[
                      ["cod", "Cash on delivery", `Pay ₹${cartTotal} in cash when the medicines arrive.`, true],
                      ["online", "Pay online", isOnlinePaymentAvailable ? "UPI, cards, netbanking and wallets via Razorpay." : "Not available right now.", isOnlinePaymentAvailable],
                    ].map(([method, title, hint, enabled]) => (
                      <label
                        key={method}
                        className={`rounded-2xl border p-4 ${!enabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${paymentMethod === method ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white"}`}
                      >
                        <input
                          type="radio"
                          name="payment-method"
                          value={method}
                          checked={paymentMethod === method}
                          disabled={!enabled}
                          onChange={() => setPaymentMethod(method)}
                          className="sr-only"
                        />
                        <span className="block font-semibold text-slate-900">{title}</span>
                        <span className="mt-1 block text-sm text-slate-600">{hint}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-950">
                  The pharmacy confirms your order, then a nearby delivery
                  partner picks it up and you can track it live. Prescription
                  upload is not available yet.
                </div>

                {requiresPrescription && (
                  <section className="rounded-2xl border border-orange-300 bg-orange-50 p-4 sm:p-5">
                    <h3 className="font-bold text-orange-950">
                      Prescription required for an item in your cart
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-orange-900">
                      Upload a clear photo or PDF of a valid prescription (JPG,
                      PNG or PDF, up to 5 MB). The pharmacist checks it before
                      accepting your order. Only you and that pharmacy can see it.
                    </p>
                    <label className="mt-4 block text-sm font-semibold text-slate-800">
                      Select prescription file
                      <input
                        ref={prescriptionInputRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        onChange={handlePrescriptionChange}
                        className="mt-2 block w-full rounded-xl border border-orange-200 bg-white p-3 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-orange-100 file:px-4 file:py-2 file:font-semibold file:text-orange-900"
                      />
                    </label>
                    {prescriptionFile && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 text-sm">
                        <span className="break-all text-green-800">
                          ✓ Uploaded: {prescriptionFile.fileName}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPrescriptionFile(null);
                            setPrescriptionError("");
                            setDemoOrderPlaced(false);
                            setOrderMessage("");
                          }}
                          className="font-semibold text-red-700 hover:text-red-800"
                        >
                          Remove file
                        </button>
                      </div>
                    )}
                    {prescriptionError && (
                      <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
                        {prescriptionError}
                      </p>
                    )}
                    {isUploadingPrescription && (
                      <p role="status" className="mt-3 text-sm font-semibold text-orange-900">Uploading prescription...</p>
                    )}
                  </section>
                )}

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="submit"
                    disabled={!canPlaceDemoOrder || isSubmittingOrder}
                    className="rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {isSubmittingOrder
                      ? "Placing order..."
                      : demoOrderPlaced
                        ? "Order placed"
                        : paymentMethod === "online"
                          ? `Pay ₹${cartTotal} & place order`
                          : `Place order · ₹${cartTotal}`}
                  </button>
                  {!token && (
                    <p className="text-sm text-slate-600">
                      <Link className="font-semibold text-blue-800 underline" to="/login">Sign in</Link>
                      {" "}with a patient account before submitting an order request.
                    </p>
                  )}
                  {!canPlaceDemoOrder && token && !demoOrderPlaced && (
                    <p role="status" className="text-sm font-medium text-amber-800">
                      {orderBlocker}
                    </p>
                  )}
                </div>

                {demoOrderPlaced && (
                  <p
                    role="status"
                    className="rounded-xl border border-green-300 bg-green-50 p-4 font-semibold text-green-900"
                  >
                    Order request saved. Payment, pharmacy acceptance and fulfillment are not connected.
                    {deliveryMode === "station" &&
                      selectedStationStore &&
                      ` Handover requested at ${selectedStation?.name} from ${selectedStationStore.name}.`}
                  </p>
                )}
              </form>
            )}
          </section>
        )}

        {/* ==================================
            HERO SECTION
        ================================== */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-blue-700 to-cyan-600 px-6 py-12 md:px-12">

          {/* Decorative circles */}
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10" />

          <div className="absolute -bottom-24 left-20 h-72 w-72 rounded-full bg-white/5" />

          <div className="relative z-10 max-w-3xl">

            <span className="inline-flex rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur">
              💊 Sample healthcare marketplace
            </span>

            <h1 className="mt-5 text-3xl font-bold leading-tight text-white md:text-5xl">
              Compare medicine listings from sample stores
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-7 text-blue-100 md:text-lg">
              Browse illustrative medicine listings and demo prices from
              sample pharmacy profiles.
            </p>

            {/* Search */}
            <div className="mt-8">
              <MedicineSearch
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                onSearch={handleSearch}
              />
            </div>

          </div>
        </section>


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
                    ? "border-blue-600 bg-blue-600 text-white shadow-md"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"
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

            <span className="text-sm font-semibold text-slate-500">
              Demo directory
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
        <section className="mt-16 rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200 md:p-10">

          <div className="text-center">

            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
              Why Health Saathi?
            </p>

            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Prototype preview
            </h2>

          </div>


          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">

            <div className="rounded-2xl bg-blue-50 p-6 text-center">

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl">
                🏪
              </div>

              <h3 className="mt-4 font-bold text-slate-900">
                Sample Listings
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Store names and inventory shown here are illustrative only.
              </p>

            </div>


            <div className="rounded-2xl bg-green-50 p-6 text-center">

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-600 text-2xl">
                🔒
              </div>

              <h3 className="mt-4 font-bold text-slate-900">
                Prescription Awareness
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                This prototype does not verify prescriptions or place real orders.
              </p>

            </div>


            <div className="rounded-2xl bg-purple-50 p-6 text-center">

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-600 text-2xl">
                🚚
              </div>

              <h3 className="mt-4 font-bold text-slate-900">
                Delivery Options
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Explore delivery choices without sending a real order.
              </p>

            </div>

          </div>

        </section>

      </main>

    </div>
  );
};

export default Medicines;