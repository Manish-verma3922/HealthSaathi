import { useEffect, useMemo, useState } from "react";
import { Minus, Package, Pencil, Plus, Search } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import MedicineForm from "../components/store/MedicineForm";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import PageHeader, { HeaderButton } from "../components/PageHeader";
import { Pill as HeaderIcon } from "lucide-react";
import ProductImage from "../components/medical/ProductImage";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const LOW_STOCK = 5;

const filters = [
  { id: "all", label: "All", test: () => true },
  { id: "low", label: "Low stock", test: (item) => item.isActive && item.stockQuantity > 0 && item.stockQuantity <= LOW_STOCK },
  { id: "out", label: "Out of stock", test: (item) => item.isActive && item.stockQuantity === 0 },
  { id: "hidden", label: "Hidden", test: (item) => !item.isActive },
  // Expired, or expiring within 30 days.
  { id: "expiring", label: "Expiring", test: (item, now) => Boolean(item.expiryDate) && new Date(item.expiryDate).getTime() < now + 30 * 86_400_000 },
];

const ExpiryBadge = ({ date, now }) => {
  if (!date) return null;
  const days = Math.ceil((new Date(date).getTime() - now) / 86_400_000);
  const text = new Date(date).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  if (days <= 0) return <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">Expired {text}</span>;
  if (days <= 30) return <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">Expires in {days} days</span>;
  return <span className="ml-2 text-xs text-slate-400">Exp {text}</span>;
};

const StoreDetails = ({ pharmacy, token, onSaved }) => {
  const [phone, setPhone] = useState(pharmacy.phone || "");
  const [address, setAddress] = useState(pharmacy.address || "");
  const [message, setMessage] = useState("");

  const save = async (event) => {
    event.preventDefault();
    setMessage("");
    try {
      const result = await api.patch("/store/pharmacy", { phone, address }, { token });
      onSaved(result.pharmacy);
      setMessage("Store details saved.");
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <form onSubmit={save} className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-slate-950">Store details</h2>
      <p className="mt-1 text-sm text-slate-600">
        Customers and delivery partners use these to reach you. Your map location is set when your store is verified.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
        <label className="text-sm font-medium text-slate-700">
          Phone
          <input value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Address
          <input value={address} onChange={(event) => setAddress(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
        </label>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">Save details</button>
        {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
      </div>
    </form>
  );
};

const StoreInventory = () => {
  const { token, user } = useAuth();
  const isStore = Boolean(token && user?.role === "medical_store");
  const [pharmacy, setPharmacy] = useState(null);
  const [medicines, setMedicines] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [now] = useState(() => Date.now());
  const [editing, setEditing] = useState(undefined); // undefined: closed, null: adding, object: editing
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!isStore) return undefined;
    const controller = new AbortController();
    Promise.all([
      api.get("/store/pharmacy", { token, signal: controller.signal }),
      api.get("/store/medicines", { token, signal: controller.signal }),
    ])
      .then(([{ pharmacy: store }, { medicines: items }]) => {
        setPharmacy(store);
        setMedicines(items);
        setLoadError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setLoadError(error.message);
      });
    return () => controller.abort();
  }, [isStore, token]);

  const replaceItem = (item) =>
    setMedicines((current) => current.map((existing) => (existing._id === item._id ? item : existing)));

  const run = async (id, request) => {
    setBusyId(id);
    setActionError("");
    try {
      const { medicine } = await request();
      replaceItem(medicine);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setBusyId("");
    }
  };

  const changeStock = (item, change) =>
    run(item._id, () => api.patch(`/store/medicines/${item._id}/stock`, { change }, { token }));

  const toggleVisible = (item) =>
    run(item._id, () => api.patch(`/store/medicines/${item._id}`, { isActive: !item.isActive }, { token }));

  const saveForm = async (payload) => {
    if (editing) {
      const { medicine } = await api.patch(`/store/medicines/${editing._id}`, payload, { token });
      replaceItem(medicine);
    } else {
      const { medicine } = await api.post("/store/medicines", payload, { token });
      setMedicines((current) => [medicine, ...current]);
    }
    setEditing(undefined);
  };

  const shown = useMemo(() => {
    const text = search.trim().toLowerCase();
    const test = filters.find((item) => item.id === filter).test;
    return (medicines ?? []).filter((item) =>
      test(item, now) && (!text || `${item.name} ${item.brand} ${item.category}`.toLowerCase().includes(text)));
  }, [medicines, search, filter, now]);

  const lowCount = (medicines ?? []).filter(filters[1].test).length + (medicines ?? []).filter(filters[2].test).length;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {!isStore ? (
          <SignInRequired title="Sign in with a store account" message="Inventory is available to medical store accounts." />
        ) : loadError ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{loadError}</p>
        ) : !medicines ? (
          <LoadingSkeleton label="Loading inventory..." />
        ) : (
          <>
            <PageHeader
              icon={HeaderIcon}
              tone="emerald"
              eyebrow={pharmacy?.name}
              title="Inventory"
              subtitle={<>{medicines.length} medicines · {lowCount} need restocking · <Link to="/store/orders" className="font-semibold text-white underline">View orders</Link></>}
              actions={<HeaderButton onClick={() => setEditing(null)}><Plus size={18} /> Add medicine</HeaderButton>}
            />

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 sm:max-w-xs">
                <Search size={16} className="text-slate-400" />
                <span className="sr-only">Search inventory</span>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, brand, category" className="min-w-0 flex-1 text-sm outline-none" />
              </label>
              {filters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={filter === item.id}
                  className={`rounded-xl px-3 py-2 text-sm font-semibold ${filter === item.id ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {actionError && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{actionError}</p>}

            {shown.length === 0 ? (
              <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <Package size={28} className="mx-auto text-slate-400" />
                <p className="mt-3 text-sm text-slate-600">
                  {medicines.length ? "No medicines match this filter." : "Your inventory is empty. Add your first medicine."}
                </p>
              </div>
            ) : (
              <ul className="mt-6 divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-200 bg-white">
                {shown.map((item) => {
                  const isLow = item.stockQuantity <= LOW_STOCK;
                  return (
                    <li key={item._id} className={`flex flex-wrap items-center gap-4 p-4 ${item.isActive ? "" : "bg-slate-50 opacity-70"}`}>
                      <ProductImage src={item.image} className="h-14 w-14 shrink-0 rounded-xl ring-1 ring-slate-200" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-950">
                          {item.name}
                          {item.prescriptionRequired && <span className="ml-2 rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-800">Rx</span>}
                          {!item.isActive && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">Hidden</span>}
                        </p>
                        <p className="text-sm text-slate-500">{[item.brand, item.packSize, item.category].filter(Boolean).join(" · ")}<ExpiryBadge date={item.expiryDate} now={now} /></p>
                      </div>
                      <div className="w-24 text-right">
                        <p className="font-bold text-slate-950">₹{item.price}</p>
                        {item.originalPrice > item.price && <p className="text-xs text-slate-400 line-through">₹{item.originalPrice}</p>}
                      </div>
                      <div className="flex items-center gap-1" aria-label={`${item.name} stock`}>
                        <button type="button" aria-label={`Decrease ${item.name} stock`} disabled={busyId === item._id || item.stockQuantity === 0} onClick={() => changeStock(item, -1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-40">
                          <Minus size={14} />
                        </button>
                        <span className={`w-12 text-center text-sm font-bold ${item.stockQuantity === 0 ? "text-red-700" : isLow ? "text-amber-700" : "text-slate-900"}`}>
                          {item.stockQuantity}
                        </span>
                        <button type="button" aria-label={`Increase ${item.name} stock`} disabled={busyId === item._id} onClick={() => changeStock(item, 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-40">
                          <Plus size={14} />
                        </button>
                        <button type="button" aria-label={`Add 10 ${item.name}`} disabled={busyId === item._id} onClick={() => changeStock(item, 10)} className="ml-1 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40">
                          +10
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setEditing(item)} aria-label={`Edit ${item.name}`} className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50">
                          <Pencil size={15} />
                        </button>
                        <button type="button" disabled={busyId === item._id} onClick={() => toggleVisible(item)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                          {item.isActive ? "Hide" : "Show"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {pharmacy && <StoreDetails pharmacy={pharmacy} token={token} onSaved={setPharmacy} />}

            {editing !== undefined && (
              <MedicineForm medicine={editing} onSave={saveForm} onClose={() => setEditing(undefined)} />
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default StoreInventory;
