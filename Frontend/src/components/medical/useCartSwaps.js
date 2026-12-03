import { useEffect, useState } from "react";
import { api } from "../../api/client";

// For the cart: cheaper medicines with the same salt from the same pharmacy, keyed by medicine id.
export const useCartSwaps = (items) => {
  const [swaps, setSwaps] = useState({});
  const ids = items.map((item) => String(item.id)).sort().join(",");
  useEffect(() => {
    if (!ids) return undefined;
    let cancelled = false;
    Promise.resolve()
      .then(() => api.post("/medicines/alternatives", { medicineIds: ids.split(",") }))
      .then((result) => !cancelled && setSwaps(result?.swaps ?? {}))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ids]);
  return swaps;
};

