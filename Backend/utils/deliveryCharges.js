// What the customer pays for delivery: DELIVERY_FEE per order, free from
// FREE_DELIVERY_ABOVE (the medicines' subtotal) upwards. Set DELIVERY_FEE=0 to make delivery free.
const amount = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};

export const deliveryCharges = () => ({
  fee: amount("DELIVERY_FEE", 30),
  freeAbove: amount("FREE_DELIVERY_ABOVE", 499),
});

export const deliveryFeeFor = (subtotal) => {
  const { fee, freeAbove } = deliveryCharges();
  return freeAbove > 0 && subtotal >= freeAbove ? 0 : fee;
};

// What the customer pays in total (older orders were created before delivery fees).
export const orderTotal = (order) => order.total ?? order.subtotal;
