import { PiggyBank } from "lucide-react";
import { toCartItem } from "../../utils/cartItem";

// One "switch and save" line under a cart item.
export const CartSwap = ({ item, swap, items, replaceItems }) => {
  if (!swap) return null;
  const switchItem = () => {
    const replacement = toCartItem(swap, { _id: item.storeId, name: item.storeName }, item.quantity);
    const existing = items.find((line) => line.id === replacement.id);
    replaceItems(existing
      ? items.filter((line) => line.id !== item.id).map((line) => (line.id === replacement.id ? { ...line, quantity: Math.min(20, line.quantity + item.quantity) } : line))
      : items.map((line) => (line.id === item.id ? replacement : line)));
  };
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 sm:col-span-3">
      <span className="flex items-center gap-2">
        <PiggyBank size={16} /> Same salt: <strong>{swap.name}</strong> at ₹{swap.price} — save ₹{Math.round(swap.saving * item.quantity * 100) / 100}
      </span>
      <button type="button" onClick={switchItem} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700">
        Switch & save
      </button>
    </div>
  );
};
