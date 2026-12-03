import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { idOf } from "@/utils/format";

// Same rules as the website's cart: one pharmacy per order, quantity 1–20 per medicine.
const CART_KEY = "healthSaathi.cart";
const MAX_QUANTITY = 20;

const CartContext = createContext(null);

// A cart line from a medicine as the API returns it.
export const toCartItem = (medicine) => ({
  id: idOf(medicine),
  name: medicine.name,
  brand: medicine.brand,
  packSize: medicine.packSize,
  price: medicine.price,
  originalPrice: medicine.originalPrice,
  image: medicine.image,
  prescriptionRequired: Boolean(medicine.prescriptionRequired),
  stockQuantity: medicine.stockQuantity,
  inStock: (medicine.stockQuantity ?? 0) > 0,
  storeId: idOf(medicine.pharmacy),
  storeName: medicine.pharmacy?.name ?? "Pharmacy",
});

export const CartProvider = ({ children }) => {
  const [items, setItems] = useState([]);

  useEffect(() => {
    AsyncStorage.getItem(CART_KEY)
      .then((saved) => {
        const parsed = JSON.parse(saved || "[]");
        if (Array.isArray(parsed)) setItems(parsed.filter((item) => item?.id && Number.isInteger(item.quantity) && item.quantity > 0));
      })
      .catch(() => {});
  }, []);

  const save = useCallback((next) => {
    setItems(next);
    AsyncStorage.setItem(CART_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  // Returns an error message, or "" when the medicine was added.
  const addItem = useCallback((medicine) => {
    const item = medicine.storeId ? medicine : toCartItem(medicine);
    if (!item.inStock) return "This medicine is out of stock.";
    const activeStore = items[0]?.storeId;
    if (activeStore && activeStore !== item.storeId) {
      return `Your cart has medicines from ${items[0].storeName}. One order can contain medicines from one pharmacy only.`;
    }
    const existing = items.find((line) => line.id === item.id);
    if (existing && existing.quantity >= Math.min(MAX_QUANTITY, item.stockQuantity ?? MAX_QUANTITY)) {
      return "You already have the most you can order of this medicine.";
    }
    save(existing
      ? items.map((line) => (line.id === item.id ? { ...line, quantity: line.quantity + 1 } : line))
      : [...items, { ...item, quantity: 1 }]);
    return "";
  }, [items, save]);

  const setQuantity = useCallback((id, quantity) => {
    save(quantity <= 0
      ? items.filter((line) => line.id !== id)
      : items.map((line) => (line.id === id ? { ...line, quantity: Math.min(quantity, MAX_QUANTITY, line.stockQuantity ?? MAX_QUANTITY) } : line)));
  }, [items, save]);

  const removeItem = useCallback((id) => save(items.filter((line) => line.id !== id)), [items, save]);
  const clearCart = useCallback(() => save([]), [save]);
  // Replaces the whole cart, e.g. with a pharmacy's price list: lines are cart items with `quantity`.
  const replaceItems = useCallback((lines) => save(lines.filter((line) => line.inStock && line.quantity > 0)
    .map((line) => ({ ...line, quantity: Math.min(line.quantity, MAX_QUANTITY, line.stockQuantity ?? MAX_QUANTITY) }))), [save]);
  const quantityOf = useCallback((id) => items.find((line) => line.id === id)?.quantity ?? 0, [items]);

  const value = useMemo(() => ({
    items,
    addItem,
    setQuantity,
    removeItem,
    clearCart,
    replaceItems,
    quantityOf,
    itemCount: items.reduce((total, line) => total + line.quantity, 0),
    subtotal: items.reduce((total, line) => total + line.price * line.quantity, 0),
    storeId: items[0]?.storeId ?? null,
    storeName: items[0]?.storeName ?? null,
    needsPrescription: items.some((line) => line.prescriptionRequired),
  }), [items, addItem, setQuantity, removeItem, clearCart, replaceItems, quantityOf]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used within CartProvider.");
  return value;
};
