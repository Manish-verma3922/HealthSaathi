import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { toProfileImage } from "../../utils/profileImage";

const CATEGORIES = [
  "Pain Relief",
  "Cold & Fever",
  "Vitamins",
  "Digestive Care",
  "Diabetes",
  "Heart Care",
  "Skin Care",
  "Antibiotics",
  "Baby Care",
  "Personal Care",
];

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const emptyForm = {
  name: "",
  brand: "",
  category: "",
  packSize: "",
  price: "",
  originalPrice: "",
  stockQuantity: "",
  prescriptionRequired: false,
  gstRate: 12,
  composition: "",
  batchNumber: "",
  expiryDate: "",
  image: "",
  description: "",
};

// Add/edit dialog for one inventory item. `medicine` is null when adding.
const MedicineForm = ({ medicine, onSave, onClose }) => {
  const isEditing = Boolean(medicine);
  const [form, setForm] = useState(() =>
    isEditing
      ? Object.fromEntries(Object.keys(emptyForm).map((key) => [key, key === "expiryDate" && medicine.expiryDate ? String(medicine.expiryDate).slice(0, 10) : medicine[key] ?? emptyForm[key]]))
      : emptyForm,
  );
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const set = (field, value) => {
    setError("");
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handlePhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      set("image", await toProfileImage(file));
    } catch (photoError) {
      setError(photoError.message);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const payload = { ...form };
      if (isEditing) delete payload.stockQuantity; // stock changes go through the +/- controls
      await onSave(payload);
    } catch (saveError) {
      setError(saveError.message);
      setIsSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/40 px-4 py-10" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="medicine-form-title"
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="medicine-form-title" className="text-lg font-bold text-slate-950">
            {isEditing ? `Edit ${medicine.name}` : "Add medicine"}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={20} />
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            Medicine name *
            <input required maxLength={160} value={form.name} onChange={(event) => set("name", event.target.value)} className={`${inputClass} mt-1`} placeholder="e.g. Paracetamol 500mg" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Brand *
            <input required maxLength={100} value={form.brand} onChange={(event) => set("brand", event.target.value)} className={`${inputClass} mt-1`} placeholder="e.g. Cipla" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Category *
            <input required maxLength={100} list="medicine-categories" value={form.category} onChange={(event) => set("category", event.target.value)} className={`${inputClass} mt-1`} placeholder="Choose or type" />
            <datalist id="medicine-categories">
              {CATEGORIES.map((category) => <option key={category} value={category} />)}
            </datalist>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Pack size
            <input maxLength={100} value={form.packSize} onChange={(event) => set("packSize", event.target.value)} className={`${inputClass} mt-1`} placeholder="e.g. 10 tablets" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Selling price (₹) *
            <input required type="number" min="0" step="0.01" value={form.price} onChange={(event) => set("price", event.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm font-medium text-slate-700">
            MRP (₹)
            <input type="number" min="0" step="0.01" value={form.originalPrice} onChange={(event) => set("originalPrice", event.target.value)} className={`${inputClass} mt-1`} placeholder="Same as selling price" />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Salt / composition
            <input maxLength={300} value={form.composition} onChange={(event) => set("composition", event.target.value)} className={`${inputClass} mt-1`} placeholder="e.g. Paracetamol (650mg)" />
            <span className="mt-1 block text-xs font-normal text-slate-500">Lets patients find cheaper medicines with the same salt. Leave empty and we try to fill it in.</span>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Batch number
            <input maxLength={40} value={form.batchNumber} onChange={(event) => set("batchNumber", event.target.value)} className={`${inputClass} mt-1`} placeholder="e.g. B2611" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Expiry date
            <input type="date" value={form.expiryDate} onChange={(event) => set("expiryDate", event.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm font-medium text-slate-700">
            GST rate (included in price)
            <select value={form.gstRate} onChange={(event) => set("gstRate", Number(event.target.value))} className={`${inputClass} mt-1`}>
              {[0, 5, 12, 18, 28].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
            </select>
          </label>
          {!isEditing && (
            <label className="text-sm font-medium text-slate-700">
              Opening stock
              <input type="number" min="0" step="1" value={form.stockQuantity} onChange={(event) => set("stockQuantity", event.target.value)} className={`${inputClass} mt-1`} placeholder="0" />
            </label>
          )}
          <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={form.prescriptionRequired} onChange={(event) => set("prescriptionRequired", event.target.checked)} className="h-4 w-4 accent-blue-600" />
            Prescription required
          </label>
          <div className="sm:col-span-2">
            <p className="text-sm font-medium text-slate-700">Photo</p>
            <div className="mt-1 flex items-center gap-4">
              {form.image && <img src={form.image} alt="" className="h-16 w-16 rounded-xl object-cover ring-1 ring-slate-200" />}
              <label htmlFor="medicine-photo" className="cursor-pointer rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                {form.image ? "Change photo" : "Upload photo"}
              </label>
              <input id="medicine-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} className="sr-only" />
              {form.image && (
                <button type="button" onClick={() => set("image", "")} className="text-sm font-semibold text-red-600">Remove</button>
              )}
            </div>
          </div>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Description
            <textarea rows={3} maxLength={2000} value={form.description} onChange={(event) => set("description", event.target.value)} className={`${inputClass} mt-1`} placeholder="Uses, composition, storage…" />
          </label>
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={isSaving} className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60">
            {isSaving ? "Saving..." : isEditing ? "Save changes" : "Add medicine"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
};

export default MedicineForm;
