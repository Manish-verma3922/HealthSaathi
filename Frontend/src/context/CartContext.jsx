import { useState } from "react";
import { CartContext } from "./cartStore.js";

const CART_STORAGE_KEY = "healthSaathiCart";

const readStoredCart = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) {
      return { items: [], error: "Saved cart data was invalid and has been cleared." };
    }
    return {
      items: parsed.filter(
        (item) =>
          item &&
          ((Number.isInteger(item.id) && item.id > 0) ||
            (typeof item.id === "string" && /^[a-f\d]{24}$/i.test(item.id))) &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0 &&
          Number.isFinite(item.price) &&
          typeof item.storeId === "string",
      ),
      error: "",
    };
  } catch {
    return {
      items: [],
      error: "Saved cart data could not be read and has been cleared.",
    };
  }
};

export const CartProvider = ({ children }) => {
  const [storedCart] = useState(readStoredCart);
  const [items, setItems] = useState(storedCart.items);
  const [storageError, setStorageError] = useState(storedCart.error);

  const updateItems = (nextItems) => {
    setItems(nextItems);
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextItems));
      setStorageError("");
    } catch {
      setStorageError(
        "Cart changes could not be saved in this browser. They will last only for this session.",
      );
    }
  };

  const addItem = (medicine) => {
    if (!medicine.inStock) return "This medicine is out of stock.";
    const activeStoreId = items[0]?.storeId;
    if (activeStoreId && activeStoreId !== medicine.storeId) {
      return `Your cart has items from ${items[0].storeName}. One order can contain medicines from one pharmacy only.`;
    }

    const existing = items.find((item) => item.id === medicine.id);
    updateItems(
      existing
        ? items.map((item) =>
            item.id === medicine.id
              ? { ...item, quantity: item.quantity + 1 }
              : item,
          )
        : [...items, { ...medicine, quantity: 1 }],
    );
    return "";
  };

  const setQuantity = (medicineId, quantity) => {
    if (!Number.isInteger(quantity)) return;
    updateItems(
      quantity <= 0
        ? items.filter((item) => item.id !== medicineId)
        : items.map((item) =>
            item.id === medicineId ? { ...item, quantity } : item,
          ),
    );
  };

  const removeItem = (medicineId) =>
    updateItems(items.filter((item) => item.id !== medicineId));

  const clearCart = () => updateItems([]);

  // Replaces the whole cart, e.g. with the medicines from a doctor's prescription.
  const replaceItems = (medicines) =>
    updateItems(medicines.filter((medicine) => medicine.inStock).map((medicine) => ({ ...medicine, quantity: medicine.quantity ?? 1 })));

  const value = {
    items,
    addItem,
    setQuantity,
    removeItem,
    clearCart,
    replaceItems,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    subtotal: items.reduce(
      (total, item) => total + item.price * item.quantity,
      0,
    ),
    storeId: items[0]?.storeId ?? null,
    storeName: items[0]?.storeName ?? null,
    storageError,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};
