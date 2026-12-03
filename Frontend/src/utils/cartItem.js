// A medicine from the API as a cart line (the shape the medicines page, cart and checkout use).
export const toCartItem = (medicine, pharmacy = medicine.pharmacy, quantity = 1) => ({
  ...medicine,
  id: medicine._id,
  storeId: pharmacy?._id ?? pharmacy,
  storeName: pharmacy?.name ?? medicine.storeName ?? "Pharmacy",
  inStock: medicine.stockQuantity > 0,
  quantity,
});
