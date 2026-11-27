import { useEffect, useState } from "react";
import { api } from "../../api/client";

// Delivery fee rules from the API: { fee, freeAbove, feeFor(subtotal) }; feeFor returns null until loaded.
export const useDeliveryCharges = () => {
  const [charges, setCharges] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api.get("/payments/config", { signal: controller.signal })
      .then(({ delivery }) => setCharges(delivery ?? { fee: 0, freeAbove: 0 }))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return {
    fee: charges?.fee ?? 0,
    freeAbove: charges?.freeAbove ?? 0,
    feeFor: (subtotal) => {
      if (!charges) return null;
      return charges.freeAbove > 0 && subtotal >= charges.freeAbove ? 0 : charges.fee;
    },
  };
};
